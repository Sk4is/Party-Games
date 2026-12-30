import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ACP_DEFAULT_CONFIG,
  ACP_GAME_TYPE,
  ACP_MAX_TEAMS,
  ACP_MIN_TEAMS,
  ACP_TEAM_COLORS,
  AcpActiveClueMode,
  AcpClientMessage,
  AcpConfig,
  AcpCurrentTurnPublic,
  AcpPlayer,
  AcpPlayerPayload,
  AcpRoomState,
  AcpServerMessage,
  AcpTeam,
  AcpTurnSummary,
  AcpTurnWordOutcome,
  AcpWordEntry,
} from '../src/types/adivinaComoPuedas';
import {
  balancePlayersAcrossTeams,
  canTransitionPhase,
  computeWinners,
  computeWordPointsDelta,
  countRemainingEligibleWords,
  createDefaultTeams,
  createShuffledWordBag,
  getCategoryLabel,
  getEligiblePoolForConfig,
  getNextTurnPointer,
  isTurnExpired,
  normalizeAcpConfig,
  pickNextWordAndMode,
  selectNextClueGiver,
  validateCanStartMatch,
} from '../src/data/adivinaComoPuedas/engine';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY } from './roomSessionStore';

const MAX_PLAYERS_PER_ROOM = 40;
const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 400;

const MANUAL_AVATARS = ['😄', '🎭', '🦊', '🐼', '🦁', '🐸', '🐙', '🦄', '🐧', '🐯', '🐨', '🦉', '🎲', '🎯', '🚀', '⭐'];

interface ActiveTurnInternal {
  turnId: string;
  roundNumber: number;
  turnNumberInMatch: number;
  totalTurnsInMatch: number;
  teamId: string;
  clueGiverId: string;
  durationSeconds: number;
  startedAt: number | null;
  endsAt: number | null;
  correctCount: number;
  skippedCount: number;
  turnScore: number;
  currentWord: AcpWordEntry | null;
  currentClueMode: AcpActiveClueMode | null;
  wordsHistory: AcpTurnWordOutcome[];
  lastActionFeedback: AcpCurrentTurnPublic['lastActionFeedback'];
  clueGiverDisconnected: boolean;
  endedEmitted: boolean;
}

interface ServerRoom {
  code: string;
  hostId: string;
  phase: AcpRoomState['phase'];
  stateVersion: number;
  config: AcpConfig;
  players: Map<string, AcpPlayer>;
  teams: AcpTeam[];
  currentRound: number;
  currentTurnTeamIndex: number;
  currentTurn: ActiveTurnInternal | null;
  lastTurnSummary: AcpTurnSummary | null;
  usedWordIds: Set<string>;
  usedAnswerKeys: Set<string>;
  shuffledWordBag: string[];
  poolResetsCount: number;
  poolExhausted: boolean;
  poolExhaustedMessage: string | null;
  winningTeamIds: string[];
  winnerTeamName: string | null;
  processedRequestIds: string[];
  processedRequestSet: Set<string>;
  turnTimer: NodeJS.Timeout | null;
  hostTransferTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  notificationSeq: number;
}

interface ClientConnection {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
}

export class AdivinaComoPuedasServer {
  public readonly wss: WebSocketServer;
  private rooms = new Map<string, ServerRoom>();
  private connections = new Map<WebSocket, ClientConnection>();
  private seqCounter = 0;

  private secureRandom(): number {
    return crypto.randomInt(0, 0x1_0000_0000) / 0x1_0000_0000;
  }

  constructor() {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
  }

  private nextId(prefix: string): string {
    this.seqCounter += 1;
    return `${prefix}_${Date.now()}_${this.seqCounter}`;
  }

  public getRoomInfo(code: string) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) return null;

    const playerIds = Array.from(room.players.keys());
    return {
      code: room.code,
      gameType: ACP_GAME_TYPE,
      phase: room.phase,
      playerCount: room.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      isFull: room.players.size >= MAX_PLAYERS_PER_ROOM,
      playerIds,
      hasActiveMatch: room.phase !== 'LOBBY',
    };
  }

  public createRoomDirect(hostPlayer: AcpPlayerPayload, initialConfig?: Partial<AcpConfig>): ServerRoom {
    const code = roomRegistry.generateCode();
    roomRegistry.register(code, ACP_GAME_TYPE, ACP_GAME_TYPE);

    const normalized = initialConfig
      ? normalizeAcpConfig(ACP_DEFAULT_CONFIG, initialConfig).config
      : { ...ACP_DEFAULT_CONFIG, selectedCategories: [...ACP_DEFAULT_CONFIG.selectedCategories] };

    const teams = createDefaultTeams(normalized.teamCount);
    const cleanHostId = String(hostPlayer.id || this.nextId('p'));
    const cleanHostName = this.sanitizeName(hostPlayer.name, 'Anfitrión');

    const host: AcpPlayer = {
      id: cleanHostId,
      name: cleanHostName,
      avatar: hostPlayer.avatar || '🎭',
      color: hostPlayer.color || teams[0].color,
      teamId: teams[0].id,
      isHost: true,
      isConnected: false, // Becomes true upon WebSocket JOIN_ROOM/RECONNECT
      isManual: false,
    };

    const room: ServerRoom = {
      code,
      hostId: host.id,
      phase: 'LOBBY',
      stateVersion: 1,
      config: normalized,
      players: new Map([[host.id, host]]),
      teams,
      currentRound: 1,
      currentTurnTeamIndex: 0,
      currentTurn: null,
      lastTurnSummary: null,
      usedWordIds: new Set(),
      usedAnswerKeys: new Set(),
      shuffledWordBag: [],
      poolResetsCount: 0,
      poolExhausted: false,
      poolExhaustedMessage: null,
      winningTeamIds: [],
      winnerTeamName: null,
      processedRequestIds: [],
      processedRequestSet: new Set(),
      turnTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      notificationSeq: 0,
    };

    this.rooms.set(code, room);
    this.scheduleCleanupIfEmpty(room);
    return room;
  }

  public handleConnection(ws: WebSocket): void {
    const conn: ClientConnection = { ws, playerId: null, roomCode: null };
    this.connections.set(ws, conn);

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const msg = JSON.parse(text) as AcpClientMessage;
        this.handleMessage(conn, msg);
      } catch {
        this.send(ws, { type: 'ERROR', message: 'Mensaje inválido recibido por el servidor.', code: 'BAD_JSON' });
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(conn);
      this.connections.delete(ws);
    });

    ws.on('error', () => {
      this.handleDisconnect(conn);
      this.connections.delete(ws);
    });
  }

  private sanitizeName(name: string | undefined, fallback: string): string {
    const cleaned = String(name ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 28);
    return cleaned || fallback;
  }

  private send(ws: WebSocket, payload: AcpServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private sendError(ws: WebSocket, message: string, code?: string, requestId?: string): void {
    this.send(ws, { type: 'ERROR', message, code, requestId });
  }

  private broadcastNotification(room: ServerRoom, text: string, variant: 'info' | 'warning' | 'success'): void {
    room.notificationSeq += 1;
    const payload: AcpServerMessage = {
      type: 'NOTIFICATION',
      id: `notif_${room.code}_${room.notificationSeq}`,
      text,
      variant,
    };
    this.forEachRoomConnection(room.code, (conn) => {
      this.send(conn.ws, payload);
    });
  }

  private forEachRoomConnection(roomCode: string, fn: (conn: ClientConnection) => void): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === roomCode && conn.ws.readyState === WebSocket.OPEN) {
        fn(conn);
      }
    }
  }

  private isDuplicateRequest(room: ServerRoom, requestId?: string): boolean {
    if (!requestId || typeof requestId !== 'string') return false;
    if (room.processedRequestSet.has(requestId)) return true;
    room.processedRequestSet.add(requestId);
    room.processedRequestIds.push(requestId);
    if (room.processedRequestIds.length > MAX_PROCESSED_REQUEST_IDS) {
      const oldest = room.processedRequestIds.shift();
      if (oldest) room.processedRequestSet.delete(oldest);
    }
    return false;
  }

  private getSmallestTeamId(room: ServerRoom): string | null {
    if (room.teams.length === 0) return null;
    const counts = new Map<string, number>();
    room.teams.forEach((t) => counts.set(t.id, 0));
    room.players.forEach((p) => {
      if (p.teamId && counts.has(p.teamId)) {
        counts.set(p.teamId, (counts.get(p.teamId) ?? 0) + 1);
      }
    });
    let bestTeam = room.teams[0].id;
    let bestCount = counts.get(bestTeam) ?? 0;
    for (const t of room.teams) {
      const c = counts.get(t.id) ?? 0;
      if (c < bestCount) {
        bestCount = c;
        bestTeam = t.id;
      }
    }
    return bestTeam;
  }

  private clearTurnTimer(room: ServerRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
  }

  private clearHostTransferTimer(room: ServerRoom): void {
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
  }

  private clearCleanupTimer(room: ServerRoom): void {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private countConnectedPlayers(room: ServerRoom): number {
    let count = 0;
    for (const p of room.players.values()) {
      if (p.isConnected) count += 1;
    }
    return count;
  }

  private scheduleCleanupIfEmpty(room: ServerRoom): void {
    this.clearCleanupTimer(room);
    if (this.countConnectedPlayers(room) > 0) return;
    room.cleanupTimer = setTimeout(() => {
      if (this.countConnectedPlayers(room) === 0) {
        this.clearTurnTimer(room);
        this.clearHostTransferTimer(room);
        this.rooms.delete(room.code);
        roomRegistry.unregister(room.code);
      }
    }, EMPTY_ROOM_CLEANUP_MS);
  }

  private scheduleHostTransferIfNeeded(room: ServerRoom): void {
    this.clearHostTransferTimer(room);
    const host = room.players.get(room.hostId);
    if (host && host.isConnected) return;

    const hasOtherConnected = Array.from(room.players.values()).some(
      (p) => !p.isManual && p.isConnected && p.id !== room.hostId
    );
    if (!hasOtherConnected) return;

    room.hostTransferTimer = setTimeout(() => {
      const currentHost = room.players.get(room.hostId);
      if (currentHost && currentHost.isConnected) return;

      const candidate = Array.from(room.players.values()).find(
        (p) => !p.isManual && p.isConnected && p.id !== room.hostId
      );
      if (!candidate) return;

      this.assignNewHost(room, candidate.id, true);
    }, HOST_TRANSFER_GRACE_MS);
  }

  private assignNewHost(room: ServerRoom, targetPlayerId: string, automatic: boolean): void {
    const target = room.players.get(targetPlayerId);
    if (!target || target.isManual) return;

    for (const p of room.players.values()) {
      p.isHost = p.id === target.id;
    }
    room.hostId = target.id;
    this.clearHostTransferTimer(room);
    this.broadcastRoomState(room);
    this.broadcastNotification(
      room,
      automatic
        ? `${target.name} es ahora el anfitrión por desconexión del anterior.`
        : `${target.name} es ahora el anfitrión de la sala.`,
      'info'
    );
  }

  private isViewerAuthorizedForTurn(room: ServerRoom, viewerPlayerId: string | null): boolean {
    if (!room.currentTurn || !viewerPlayerId) return false;
    if (room.config.deviceMode === 'SHARED') {
      return viewerPlayerId === room.hostId;
    }
    return viewerPlayerId === room.currentTurn.clueGiverId;
  }

  private sanitizeRoomForViewer(room: ServerRoom, viewerPlayerId: string | null): AcpRoomState {
    const serverNow = Date.now();
    const playersArray = Array.from(room.players.values()).map((p) => ({ ...p }));
    const teamsArray = room.teams.map((t) => ({ ...t, usedClueGiverIds: [...t.usedClueGiverIds] }));
    const totalPoolWordsCount = getEligiblePoolForConfig(
      room.config.selectedCategories,
      room.config.clueMode
    ).length;
    const remainingPoolWordsCount = countRemainingEligibleWords(
      room.config.selectedCategories,
      room.config.clueMode,
      room.usedWordIds,
      room.usedAnswerKeys
    );

    let currentTurnPublic: AcpCurrentTurnPublic | null = null;
    if (room.currentTurn) {
      const turn = room.currentTurn;
      const clueGiver = room.players.get(turn.clueGiverId);
      const isAuthorized = this.isViewerAuthorizedForTurn(room, viewerPlayerId);
      const pointer = getNextTurnPointer(
        room.currentTurnTeamIndex,
        turn.roundNumber,
        room.teams.length,
        room.config.totalRounds
      );
      const nextTeam = pointer.isMatchComplete ? null : room.teams[pointer.nextTeamIndex] ?? null;

      currentTurnPublic = {
        turnId: turn.turnId,
        roundNumber: turn.roundNumber,
        turnNumberInMatch: turn.turnNumberInMatch,
        totalTurnsInMatch: turn.totalTurnsInMatch,
        teamId: turn.teamId,
        clueGiverId: turn.clueGiverId,
        clueGiverName: clueGiver?.name ?? 'Jugador',
        clueGiverAvatar: clueGiver?.avatar ?? '🎭',
        nextTeamId: nextTeam?.id ?? null,
        nextTeamName: nextTeam?.name ?? null,
        durationSeconds: turn.durationSeconds,
        startedAt: turn.startedAt,
        endsAt: turn.endsAt,
        correctCount: turn.correctCount,
        skippedCount: turn.skippedCount,
        turnScore: turn.turnScore,
        lastActionFeedback: turn.lastActionFeedback ?? null,
        isAuthorizedClueGiver: isAuthorized,
        clueGiverDisconnected: turn.clueGiverDisconnected,
        // Never leak clue mode or category during preparation to keep reveal crisp
        activeClueMode: room.phase === 'TURN_ACTIVE' ? turn.currentClueMode : null,
        activeCategoryLabel:
          room.phase === 'TURN_ACTIVE' && turn.currentWord
            ? getCategoryLabel(turn.currentWord.category)
            : null,
      };

      // STRICT SECRET WORD SANITIZATION:
      // Only include secretWord when TURN_ACTIVE AND viewer is the authorized clue giver.
      // In TURN_PREPARATION or for non-clue-givers in MULTI mode, secretWord is completely omitted.
      if (room.phase === 'TURN_ACTIVE' && isAuthorized && turn.currentWord && turn.currentClueMode) {
        currentTurnPublic.secretWord = {
          id: turn.currentWord.id,
          text: turn.currentWord.text,
          category: turn.currentWord.category,
          categoryLabel: getCategoryLabel(turn.currentWord.category),
          clueMode: turn.currentClueMode,
        };
      }
    }

    return {
      code: room.code,
      gameType: ACP_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      stateVersion: room.stateVersion,
      serverNow,
      config: {
        ...room.config,
        selectedCategories: [...room.config.selectedCategories],
      },
      players: playersArray,
      teams: teamsArray,
      currentRound: room.currentRound,
      currentTurnTeamIndex: room.currentTurnTeamIndex,
      currentTurn: currentTurnPublic,
      lastTurnSummary: room.lastTurnSummary
        ? {
            ...room.lastTurnSummary,
            words: room.lastTurnSummary.words.map((w) => ({ ...w })),
          }
        : null,
      usedWordsCount: room.usedWordIds.size,
      totalPoolWordsCount,
      remainingPoolWordsCount,
      poolResetsCount: room.poolResetsCount,
      poolExhausted: room.poolExhausted,
      poolExhaustedMessage: room.poolExhaustedMessage,
      winningTeamIds: [...room.winningTeamIds],
      winnerTeamName: room.winnerTeamName,
    };
  }

  private broadcastRoomState(room: ServerRoom): void {
    room.stateVersion += 1;
    const serverNow = Date.now();
    this.forEachRoomConnection(room.code, (conn) => {
      const sanitized = this.sanitizeRoomForViewer(room, conn.playerId);
      this.send(conn.ws, {
        type: 'ROOM_STATE',
        state: sanitized,
        serverNow,
      });
    });
  }

  private sendRoomStateToConn(room: ServerRoom, conn: ClientConnection): void {
    const serverNow = Date.now();
    const sanitized = this.sanitizeRoomForViewer(room, conn.playerId);
    this.send(conn.ws, {
      type: 'ROOM_STATE',
      state: sanitized,
      serverNow,
    });
  }

  private handleMessage(conn: ClientConnection, msg: AcpClientMessage): void {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'PING') {
      this.send(conn.ws, {
        type: 'PONG',
        clientSentAt: msg.clientSentAt,
        serverNow: Date.now(),
      });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      this.handleJoinRoom(conn, msg.code, msg.player);
      return;
    }

    if (msg.type === 'RECONNECT') {
      this.handleReconnect(conn, msg.code, msg.playerId);
      return;
    }

    // All remaining messages require an active room & player association
    if (!conn.roomCode || !conn.playerId) {
      this.sendError(conn.ws, 'No estás conectado a ninguna sala.', 'NOT_IN_ROOM');
      return;
    }
    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.sendError(conn.ws, 'La sala ya no existe.', 'ROOM_NOT_FOUND');
      return;
    }

    if (msg.type === 'LEAVE_ROOM') {
      this.handleExplicitLeave(conn, room);
      return;
    }

    if ('requestId' in msg && this.isDuplicateRequest(room, msg.requestId)) {
      // Idempotent duplicate: ignore silently and re-sync caller state
      this.sendRoomStateToConn(room, conn);
      return;
    }

    const isHost = conn.playerId === room.hostId;
    const reqId = 'requestId' in msg ? msg.requestId : undefined;

    switch (msg.type) {
      case 'UPDATE_CONFIG': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede cambiar los ajustes.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'Los ajustes solo se editan en la sala de espera.', 'INVALID_PHASE', reqId);
        this.applyConfigUpdate(room, msg.config, conn, reqId);
        break;
      }
      case 'ADD_MANUAL_PLAYER': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede añadir jugadores.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'Solo puedes añadir jugadores antes de empezar.', 'INVALID_PHASE', reqId);
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) return this.sendError(conn.ws, 'La sala está llena.', 'ROOM_FULL', reqId);
        const name = this.sanitizeName(msg.name, `Jugador ${room.players.size + 1}`);
        const teamId =
          msg.teamId && room.teams.some((t) => t.id === msg.teamId)
            ? msg.teamId
            : this.getSmallestTeamId(room);
        const teamColor = room.teams.find((t) => t.id === teamId)?.color ?? ACP_TEAM_COLORS[0].hex;
        const avatar = msg.avatar || MANUAL_AVATARS[room.players.size % MANUAL_AVATARS.length];
        const player: AcpPlayer = {
          id: this.nextId('manual'),
          name,
          avatar,
          color: teamColor,
          teamId,
          isHost: false,
          isConnected: true,
          isManual: true,
        };
        room.players.set(player.id, player);
        this.broadcastRoomState(room);
        break;
      }
      case 'REMOVE_PLAYER': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede eliminar jugadores.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'No se pueden eliminar jugadores durante la partida.', 'INVALID_PHASE', reqId);
        if (msg.playerId === room.hostId) return this.sendError(conn.ws, 'No puedes eliminar al anfitrión.', 'CANNOT_REMOVE_HOST', reqId);
        if (!room.players.has(msg.playerId)) return;
        room.players.delete(msg.playerId);
        // Clean from team rotation lists
        room.teams.forEach((t) => {
          t.usedClueGiverIds = t.usedClueGiverIds.filter((id) => id !== msg.playerId);
        });
        this.broadcastRoomState(room);
        break;
      }
      case 'RENAME_PLAYER': {
        const target = room.players.get(msg.playerId);
        if (!target) return;
        if (!isHost && conn.playerId !== target.id) {
          return this.sendError(conn.ws, 'No tienes permiso para cambiar ese nombre.', 'FORBIDDEN', reqId);
        }
        target.name = this.sanitizeName(msg.name, target.name);
        this.broadcastRoomState(room);
        break;
      }
      case 'ASSIGN_PLAYER_TEAM': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede asignar equipos.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'No se pueden cambiar equipos durante la partida.', 'INVALID_PHASE', reqId);
        const target = room.players.get(msg.playerId);
        if (!target) return;
        if (msg.teamId !== null && !room.teams.some((t) => t.id === msg.teamId)) {
          return this.sendError(conn.ws, 'Equipo no encontrado.', 'TEAM_NOT_FOUND', reqId);
        }
        target.teamId = msg.teamId;
        this.broadcastRoomState(room);
        break;
      }
      case 'CREATE_TEAM': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede crear equipos.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'No se pueden crear equipos durante la partida.', 'INVALID_PHASE', reqId);
        if (room.teams.length >= ACP_MAX_TEAMS) {
          return this.sendError(conn.ws, `El máximo es de ${ACP_MAX_TEAMS} equipos.`, 'MAX_TEAMS', reqId);
        }
        const usedColors = new Set(room.teams.map((t) => t.color));
        const defaultColor = ACP_TEAM_COLORS.find((c) => !usedColors.has(c.hex)) ?? ACP_TEAM_COLORS[room.teams.length % ACP_TEAM_COLORS.length];
        const newTeam: AcpTeam = {
          id: this.nextId('team'),
          name: this.sanitizeName(msg.name, `Equipo ${defaultColor.name}`),
          color: msg.color || defaultColor.hex,
          score: 0,
          correctTotal: 0,
          skippedTotal: 0,
          usedClueGiverIds: [],
          turnsCompleted: 0,
        };
        room.teams.push(newTeam);
        room.config.teamCount = room.teams.length;
        this.broadcastRoomState(room);
        break;
      }
      case 'DELETE_TEAM': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede eliminar equipos.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'No se pueden eliminar equipos durante la partida.', 'INVALID_PHASE', reqId);
        if (room.teams.length <= ACP_MIN_TEAMS) {
          return this.sendError(conn.ws, `Debes mantener al menos ${ACP_MIN_TEAMS} equipos.`, 'MIN_TEAMS', reqId);
        }
        const idx = room.teams.findIndex((t) => t.id === msg.teamId);
        if (idx === -1) return;
        room.teams.splice(idx, 1);
        room.config.teamCount = room.teams.length;
        // Reassign orphaned players evenly
        for (const p of room.players.values()) {
          if (p.teamId === msg.teamId) {
            p.teamId = this.getSmallestTeamId(room);
          }
        }
        this.broadcastRoomState(room);
        break;
      }
      case 'UPDATE_TEAM': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede editar equipos.', 'HOST_ONLY', reqId);
        const team = room.teams.find((t) => t.id === msg.teamId);
        if (!team) return;
        if (msg.name !== undefined) team.name = this.sanitizeName(msg.name, team.name);
        if (msg.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(msg.color)) team.color = msg.color;
        this.broadcastRoomState(room);
        break;
      }
      case 'BALANCE_TEAMS': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede equilibrar equipos.', 'HOST_ONLY', reqId);
        if (room.phase !== 'LOBBY') return this.sendError(conn.ws, 'Solo puedes equilibrar equipos en la sala de espera.', 'INVALID_PHASE', reqId);
        const balanced = balancePlayersAcrossTeams(Array.from(room.players.values()), room.teams);
        balanced.forEach((bp) => {
          const existing = room.players.get(bp.id);
          if (existing) existing.teamId = bp.teamId;
        });
        this.broadcastRoomState(room);
        this.broadcastNotification(room, 'Equipos equilibrados aleatoriamente.', 'success');
        break;
      }
      case 'TRANSFER_HOST': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión actual puede transferir el mando.', 'HOST_ONLY', reqId);
        const target = room.players.get(msg.targetPlayerId);
        if (!target || target.isManual || !target.isConnected) {
          return this.sendError(conn.ws, 'El jugador seleccionado no está disponible.', 'INVALID_HOST_TARGET', reqId);
        }
        this.assignNewHost(room, target.id, false);
        break;
      }
      case 'START_GAME': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede iniciar la partida.', 'HOST_ONLY', reqId);
        if (!canTransitionPhase(room.phase, 'TURN_PREPARATION')) {
          return this.sendError(conn.ws, 'No se puede iniciar la partida en este estado.', 'INVALID_PHASE', reqId);
        }
        this.startNewMatch(room, conn, reqId);
        break;
      }
      case 'START_TURN': {
        if (room.phase !== 'TURN_PREPARATION' || !room.currentTurn) {
          return this.sendError(conn.ws, 'No hay ningún turno listo para iniciar.', 'INVALID_PHASE', reqId);
        }
        if (room.currentTurn.turnId !== msg.turnId) {
          return this.sendError(conn.ws, 'Este turno ya cambió.', 'STALE_TURN', reqId);
        }
        if (!this.isViewerAuthorizedForTurn(room, conn.playerId)) {
          return this.sendError(conn.ws, 'Solo quien da las pistas puede iniciar el turno.', 'NOT_CLUE_GIVER', reqId);
        }
        this.startActiveTurn(room);
        break;
      }
      case 'MARK_CORRECT': {
        this.handleWordOutcome(room, conn, msg.turnId, msg.wordId, 'CORRECT', reqId);
        break;
      }
      case 'SKIP_WORD': {
        this.handleWordOutcome(room, conn, msg.turnId, msg.wordId, 'SKIPPED', reqId);
        break;
      }
      case 'REPLACE_CLUE_GIVER': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede cambiar al narrador.', 'HOST_ONLY', reqId);
        if (!room.currentTurn || room.currentTurn.turnId !== msg.turnId) {
          return this.sendError(conn.ws, 'Turno no válido.', 'STALE_TURN', reqId);
        }
        if (room.phase !== 'TURN_PREPARATION' && room.phase !== 'TURN_ACTIVE') {
          return this.sendError(conn.ws, 'No se puede cambiar el narrador en esta fase.', 'INVALID_PHASE', reqId);
        }
        this.replaceClueGiver(room, msg.targetPlayerId);
        break;
      }
      case 'FORCE_END_TURN': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede terminar el turno.', 'HOST_ONLY', reqId);
        if (room.phase !== 'TURN_ACTIVE' || !room.currentTurn || room.currentTurn.turnId !== msg.turnId) {
          return this.sendError(conn.ws, 'No hay un turno activo que terminar.', 'INVALID_PHASE', reqId);
        }
        this.endActiveTurn(room, 'HOST_ENDED');
        break;
      }
      case 'NEXT_TURN': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede pasar al siguiente turno.', 'HOST_ONLY', reqId);
        if (room.phase !== 'TURN_RESULTS' || !room.currentTurn || room.currentTurn.turnId !== msg.turnId) {
          return this.sendError(conn.ws, 'No se puede avanzar de turno ahora.', 'INVALID_PHASE', reqId);
        }
        this.advanceAfterTurnResults(room);
        break;
      }
      case 'END_MATCH': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede finalizar la partida.', 'HOST_ONLY', reqId);
        if (room.phase === 'LOBBY' || room.phase === 'FINAL_RESULTS') {
          return this.sendError(conn.ws, 'No hay una partida activa para finalizar.', 'INVALID_PHASE', reqId);
        }
        this.finalizeMatch(room);
        break;
      }
      case 'PLAY_AGAIN': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede iniciar otra partida.', 'HOST_ONLY', reqId);
        if (room.phase !== 'FINAL_RESULTS') {
          return this.sendError(conn.ws, 'Solo disponible al finalizar la partida.', 'INVALID_PHASE', reqId);
        }
        this.startNewMatch(room, conn, reqId, true);
        break;
      }
      case 'RETURN_TO_LOBBY': {
        if (!isHost) return this.sendError(conn.ws, 'Solo el anfitrión puede volver a la sala de espera.', 'HOST_ONLY', reqId);
        this.returnRoomToLobby(room);
        break;
      }
      default:
        break;
    }
  }

  private handleJoinRoom(conn: ClientConnection, rawCode: string, payload: AcpPlayerPayload): void {
    const code = String(rawCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(conn.ws, 'No se encontró ninguna sala con ese código.', 'ROOM_NOT_FOUND');
      return;
    }

    const playerId = String(payload?.id || '').trim();
    if (!playerId) {
      this.sendError(conn.ws, 'Identificador de jugador no válido.', 'INVALID_PLAYER');
      return;
    }

    const existing = room.players.get(playerId);
    if (existing) {
      // Seamless rejoin preserving identity, host status, team membership, and rotation
      existing.isConnected = true;
      if (payload.name) existing.name = this.sanitizeName(payload.name, existing.name);
      if (payload.avatar) existing.avatar = payload.avatar;
      conn.roomCode = room.code;
      conn.playerId = existing.id;
      this.clearCleanupTimer(room);
      if (existing.id === room.hostId) {
        this.clearHostTransferTimer(room);
      }
      if (room.currentTurn && room.currentTurn.clueGiverId === existing.id) {
        room.currentTurn.clueGiverDisconnected = false;
      }
      this.broadcastRoomState(room);
      return;
    }

    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
      this.sendError(conn.ws, 'La sala ha alcanzado el límite de jugadores.', 'ROOM_FULL');
      return;
    }

    const teamId = this.getSmallestTeamId(room);
    const newPlayer: AcpPlayer = {
      id: playerId,
      name: this.sanitizeName(payload.name, `Jugador ${room.players.size + 1}`),
      avatar: payload.avatar || MANUAL_AVATARS[room.players.size % MANUAL_AVATARS.length],
      color: payload.color || room.teams.find((t) => t.id === teamId)?.color || ACP_TEAM_COLORS[0].hex,
      teamId,
      isHost: false,
      isConnected: true,
      isManual: false,
    };

    room.players.set(newPlayer.id, newPlayer);
    conn.roomCode = room.code;
    conn.playerId = newPlayer.id;
    this.clearCleanupTimer(room);
    this.broadcastRoomState(room);
    this.broadcastNotification(room, `${newPlayer.name} se ha unido a la sala.`, 'info');
  }

  private handleReconnect(conn: ClientConnection, rawCode: string, rawPlayerId: string): void {
    const code = String(rawCode || '').trim().toUpperCase();
    const playerId = String(rawPlayerId || '').trim();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(conn.ws, 'La sala ya no existe.', 'ROOM_NOT_FOUND');
      return;
    }

    const existing = room.players.get(playerId);
    if (!existing) {
      this.sendError(conn.ws, 'Tu sesión anterior no está en esta sala.', 'PLAYER_NOT_FOUND');
      return;
    }

    existing.isConnected = true;
    conn.roomCode = room.code;
    conn.playerId = existing.id;
    this.clearCleanupTimer(room);
    if (existing.id === room.hostId) {
      this.clearHostTransferTimer(room);
    }
    if (room.currentTurn && room.currentTurn.clueGiverId === existing.id) {
      room.currentTurn.clueGiverDisconnected = false;
    }
    this.broadcastRoomState(room);
  }

  private handleExplicitLeave(conn: ClientConnection, room: ServerRoom): void {
    const playerId = conn.playerId;
    conn.roomCode = null;
    conn.playerId = null;
    if (!playerId) return;

    const player = room.players.get(playerId);
    if (!player) return;

    // Never drop players mid-match so scores, team rosters, and rotation stay intact
    if (room.phase === 'LOBBY' && !player.isManual && room.players.size > 1) {
      room.players.delete(playerId);
      room.teams.forEach((t) => {
        t.usedClueGiverIds = t.usedClueGiverIds.filter((id) => id !== playerId);
      });
      if (playerId === room.hostId) {
        const nextHost = Array.from(room.players.values()).find((p) => !p.isManual && p.isConnected)
          ?? Array.from(room.players.values()).find((p) => !p.isManual);
        if (nextHost) {
          this.assignNewHost(room, nextHost.id, true);
          return;
        }
      }
      this.broadcastRoomState(room);
      this.broadcastNotification(room, `${player.name} ha salido de la sala.`, 'info');
    } else {
      player.isConnected = false;
      if (room.currentTurn && room.currentTurn.clueGiverId === playerId && room.config.deviceMode === 'MULTI') {
        room.currentTurn.clueGiverDisconnected = true;
      }
      this.scheduleHostTransferIfNeeded(room);
      this.broadcastRoomState(room);
    }

    this.scheduleCleanupIfEmpty(room);
  }

  private handleDisconnect(conn: ClientConnection): void {
    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;

    const playerId = conn.playerId;
    // Check if the same player still has another live socket (e.g. fast page refresh)
    const hasAnotherLiveConn = Array.from(this.connections.values()).some(
      (c) => c !== conn && c.roomCode === room.code && c.playerId === playerId && c.ws.readyState === WebSocket.OPEN
    );
    if (hasAnotherLiveConn) return;

    const player = room.players.get(playerId);
    if (!player) return;

    player.isConnected = false;
    if (
      room.config.deviceMode === 'MULTI' &&
      room.currentTurn &&
      room.currentTurn.clueGiverId === playerId &&
      (room.phase === 'TURN_PREPARATION' || room.phase === 'TURN_ACTIVE')
    ) {
      room.currentTurn.clueGiverDisconnected = true;
      this.broadcastNotification(
        room,
        `${player.name} se ha desconectado. El anfitrión puede elegir otro narrador si no regresa.`,
        'warning'
      );
    }

    this.scheduleHostTransferIfNeeded(room);
    this.scheduleCleanupIfEmpty(room);
    this.broadcastRoomState(room);
  }

  private applyConfigUpdate(
    room: ServerRoom,
    patch: Partial<AcpConfig>,
    conn: ClientConnection,
    requestId?: string
  ): void {
    const result = normalizeAcpConfig(room.config, patch);
    room.config = result.config;

    // Sync team count cleanly if host changed teamCount setting
    if (patch.teamCount !== undefined) {
      const desired = result.config.teamCount;
      while (room.teams.length < desired) {
        const usedColors = new Set(room.teams.map((t) => t.color));
        const colorOpt =
          ACP_TEAM_COLORS.find((c) => !usedColors.has(c.hex)) ??
          ACP_TEAM_COLORS[room.teams.length % ACP_TEAM_COLORS.length];
        room.teams.push({
          id: this.nextId('team'),
          name: `Equipo ${colorOpt.name}`,
          color: colorOpt.hex,
          score: 0,
          correctTotal: 0,
          skippedTotal: 0,
          usedClueGiverIds: [],
          turnsCompleted: 0,
        });
      }
      while (room.teams.length > desired && room.teams.length > ACP_MIN_TEAMS) {
        const removed = room.teams.pop();
        if (removed) {
          for (const p of room.players.values()) {
            if (p.teamId === removed.id) {
              p.teamId = this.getSmallestTeamId(room);
            }
          }
        }
      }
      room.config.teamCount = room.teams.length;
    }

    if (!result.valid && result.errors.length > 0) {
      this.sendError(conn.ws, result.errors[0], 'CONFIG_CLAMPED', requestId);
    }

    this.broadcastRoomState(room);
  }

  private resetMatchProgress(room: ServerRoom): void {
    this.clearTurnTimer(room);
    room.currentRound = 1;
    room.currentTurnTeamIndex = 0;
    room.currentTurn = null;
    room.lastTurnSummary = null;
    room.usedWordIds.clear();
    room.usedAnswerKeys.clear();
    room.shuffledWordBag = createShuffledWordBag(
      room.config.selectedCategories,
      room.config.clueMode,
      () => this.secureRandom()
    );
    room.poolResetsCount = 0;
    room.poolExhausted = false;
    room.poolExhaustedMessage = null;
    room.winningTeamIds = [];
    room.winnerTeamName = null;
    room.teams.forEach((team) => {
      team.score = 0;
      team.correctTotal = 0;
      team.skippedTotal = 0;
      team.usedClueGiverIds = [];
      team.turnsCompleted = 0;
    });
  }

  private startNewMatch(
    room: ServerRoom,
    conn: ClientConnection,
    requestId?: string,
    fallbackToLobbyIfInvalid: boolean = false
  ): void {
    const check = validateCanStartMatch(Array.from(room.players.values()), room.teams, room.config);
    if (!check.ok) {
      if (fallbackToLobbyIfInvalid) {
        this.returnRoomToLobby(room);
        this.broadcastNotification(room, check.reason ?? 'Revisa los equipos antes de empezar.', 'warning');
        return;
      }
      this.sendError(conn.ws, check.reason ?? 'No se puede iniciar la partida.', 'CANNOT_START', requestId);
      return;
    }

    this.resetMatchProgress(room);
    this.prepareTurn(room, 0, 1);
  }

  private prepareTurn(room: ServerRoom, teamIndex: number, roundNumber: number): void {
    this.clearTurnTimer(room);
    const team = room.teams[teamIndex];
    if (!team) {
      this.finalizeMatch(room);
      return;
    }

    const selection = selectNextClueGiver(
      team,
      Array.from(room.players.values()),
      room.config.deviceMode
    );
    team.usedClueGiverIds = selection.updatedUsedIds;

    const totalTurnsInMatch = room.config.totalRounds * room.teams.length;
    const turnNumberInMatch = (roundNumber - 1) * room.teams.length + teamIndex + 1;

    room.currentRound = roundNumber;
    room.currentTurnTeamIndex = teamIndex;
    room.phase = 'TURN_PREPARATION';
    room.currentTurn = {
      turnId: this.nextId('turn'),
      roundNumber,
      turnNumberInMatch,
      totalTurnsInMatch,
      teamId: team.id,
      clueGiverId: selection.player?.id ?? room.hostId,
      durationSeconds: room.config.turnDurationSeconds,
      startedAt: null,
      endsAt: null,
      correctCount: 0,
      skippedCount: 0,
      turnScore: 0,
      currentWord: null,
      currentClueMode: null,
      wordsHistory: [],
      lastActionFeedback: null,
      clueGiverDisconnected:
        room.config.deviceMode === 'MULTI' && selection.player ? !selection.player.isConnected : false,
      endedEmitted: false,
    };

    this.broadcastRoomState(room);
  }

  private readonly exhaustedDefaultMessage =
    'No quedan más palabras nuevas compatibles con las categorías y el modo seleccionados. El anfitrión puede finalizar la partida o volver a la sala para cambiar la configuración.';

  private markPoolExhausted(room: ServerRoom): void {
    if (!room.poolExhausted) {
      room.poolExhausted = true;
      room.poolExhaustedMessage = this.exhaustedDefaultMessage;
      this.broadcastNotification(
        room,
        'Se agotaron las palabras nuevas compatibles. No se repetirán respuestas.',
        'warning'
      );
    }
  }

  private pickWordForTurn(
    room: ServerRoom,
    excludeWordId?: string | null
  ): { word: AcpWordEntry; clueMode: AcpActiveClueMode } | null {
    const result = pickNextWordAndMode(
      room.config.selectedCategories,
      room.config.clueMode,
      room.usedWordIds,
      excludeWordId,
      () => this.secureRandom(),
      {
        usedAnswerKeys: room.usedAnswerKeys,
        shuffledBag: room.shuffledWordBag,
      }
    );
    if (result.exhausted || !result.word || !result.clueMode || !result.canonicalKey) {
      this.markPoolExhausted(room);
      return null;
    }
    // Immediately mark answer used upon reveal — covers guessed, skipped, and timed-out words.
    room.usedWordIds.add(result.word.id);
    room.usedAnswerKeys.add(result.canonicalKey);
    return { word: result.word, clueMode: result.clueMode };
  }

  private startActiveTurn(room: ServerRoom): void {
    const turn = room.currentTurn;
    if (!turn) return;

    const picked = this.pickWordForTurn(room, null);
    if (!picked) {
      // Do not start a broken empty timer or recycle used answers.
      this.broadcastRoomState(room);
      return;
    }

    const now = Date.now();
    const durationMs = turn.durationSeconds * 1000;

    turn.startedAt = now;
    turn.endsAt = now + durationMs;
    turn.currentWord = picked.word;
    turn.currentClueMode = picked.clueMode;
    turn.lastActionFeedback = null;
    room.phase = 'TURN_ACTIVE';

    this.clearTurnTimer(room);
    room.turnTimer = setTimeout(() => {
      this.endActiveTurn(room, 'TIMEOUT');
    }, durationMs);

    this.broadcastRoomState(room);
  }

  private handleWordOutcome(
    room: ServerRoom,
    conn: ClientConnection,
    turnId: string,
    wordId: string,
    outcome: 'CORRECT' | 'SKIPPED',
    requestId?: string
  ): void {
    const turn = room.currentTurn;
    if (room.phase !== 'TURN_ACTIVE' || !turn) {
      return this.sendError(conn.ws, 'No hay ningún turno activo.', 'INVALID_PHASE', requestId);
    }
    if (turn.turnId !== turnId) {
      return this.sendError(conn.ws, 'Este turno ya finalizó.', 'STALE_TURN', requestId);
    }
    if (!this.isViewerAuthorizedForTurn(room, conn.playerId)) {
      return this.sendError(conn.ws, 'Solo quien da las pistas puede marcar palabras.', 'NOT_CLUE_GIVER', requestId);
    }

    const now = Date.now();
    if (isTurnExpired(turn.endsAt, now)) {
      this.endActiveTurn(room, 'TIMEOUT');
      return this.sendError(conn.ws, '¡Tiempo agotado! Esta palabra ya no cuenta.', 'TURN_EXPIRED', requestId);
    }

    if (!turn.currentWord || turn.currentWord.id !== wordId) {
      // Stale double-tap for an already processed word — ignore cleanly
      this.sendRoomStateToConn(room, conn);
      return;
    }

    const team = room.teams.find((t) => t.id === turn.teamId);
    if (!team) return;

    const pointsDelta = computeWordPointsDelta(outcome, room.config);
    const activeMode = turn.currentClueMode ?? 'DESCRIBIR';

    turn.wordsHistory.push({
      wordId: turn.currentWord.id,
      word: turn.currentWord.text,
      category: turn.currentWord.category,
      clueMode: activeMode,
      outcome,
      pointsDelta,
      timestamp: now,
    });

    if (outcome === 'CORRECT') {
      turn.correctCount += 1;
      team.correctTotal += 1;
    } else {
      turn.skippedCount += 1;
      team.skippedTotal += 1;
    }

    turn.turnScore += pointsDelta;
    team.score += pointsDelta;

    turn.lastActionFeedback = {
      id: this.nextId('fb'),
      outcome,
      pointsDelta,
      clueMode: activeMode,
      timestamp: now,
    };

    // Immediately serve next word without EVER modifying turn.endsAt
    const nextPick = this.pickWordForTurn(room, turn.currentWord.id);
    if (!nextPick) {
      // No unused compatible words remain — end turn cleanly so scores for this word are preserved.
      this.endActiveTurn(room, 'HOST_ENDED');
      return;
    }
    turn.currentWord = nextPick.word;
    turn.currentClueMode = nextPick.clueMode;

    this.broadcastRoomState(room);
  }

  private replaceClueGiver(room: ServerRoom, targetPlayerId?: string): void {
    const turn = room.currentTurn;
    if (!turn) return;
    const team = room.teams.find((t) => t.id === turn.teamId);
    if (!team) return;

    let chosen: AcpPlayer | null = null;
    if (targetPlayerId) {
      const candidate = room.players.get(targetPlayerId);
      if (candidate && candidate.teamId === team.id) {
        chosen = candidate;
        if (!team.usedClueGiverIds.includes(candidate.id)) {
          team.usedClueGiverIds.push(candidate.id);
        }
      }
    }

    if (!chosen) {
      const selection = selectNextClueGiver(
        team,
        Array.from(room.players.values()),
        room.config.deviceMode,
        { excludePlayerId: turn.clueGiverId }
      );
      chosen = selection.player;
      team.usedClueGiverIds = selection.updatedUsedIds;
    }

    if (!chosen) return;
    turn.clueGiverId = chosen.id;
    turn.clueGiverDisconnected = room.config.deviceMode === 'MULTI' && !chosen.isConnected;
    this.broadcastNotification(room, `${chosen.name} ahora es quien da las pistas.`, 'info');
    this.broadcastRoomState(room);
  }

  private endActiveTurn(room: ServerRoom, reason: 'TIMEOUT' | 'HOST_ENDED'): void {
    const turn = room.currentTurn;
    if (!turn || room.phase !== 'TURN_ACTIVE') return;

    this.clearTurnTimer(room);
    const endedAt = Date.now();
    const team = room.teams.find((t) => t.id === turn.teamId);
    const clueGiver = room.players.get(turn.clueGiverId);

    if (team) {
      team.turnsCompleted += 1;
    }

    const pointer = getNextTurnPointer(
      room.currentTurnTeamIndex,
      turn.roundNumber,
      room.teams.length,
      room.config.totalRounds
    );
    const nextTeam = pointer.isMatchComplete ? null : room.teams[pointer.nextTeamIndex] ?? null;

    const summary: AcpTurnSummary = {
      turnId: turn.turnId,
      roundNumber: turn.roundNumber,
      teamId: turn.teamId,
      teamName: team?.name ?? 'Equipo',
      teamColor: team?.color ?? '#3b82f6',
      clueGiverId: turn.clueGiverId,
      clueGiverName: clueGiver?.name ?? 'Jugador',
      pointsEarned: turn.turnScore,
      correctCount: turn.correctCount,
      skippedCount: turn.skippedCount,
      words: turn.wordsHistory.map((w) => ({ ...w })),
      endedReason: reason,
      endedAt,
      nextTeamId: nextTeam?.id ?? null,
      nextTeamName: nextTeam?.name ?? null,
      isLastTurnOfMatch: pointer.isMatchComplete,
    };

    // Hide secret word immediately
    turn.currentWord = null;
    turn.currentClueMode = null;
    room.lastTurnSummary = summary;
    room.phase = 'TURN_RESULTS';

    // Emit TURN_ENDED buzzer event exactly once per completed turn
    if (!turn.endedEmitted) {
      turn.endedEmitted = true;
      const buzzerMsg: AcpServerMessage = {
        type: 'TURN_ENDED',
        turnId: turn.turnId,
        teamId: turn.teamId,
        clueGiverId: turn.clueGiverId,
        endedAt,
        buzzerTarget: room.config.buzzerTarget,
        soundEnabled: room.config.soundEnabled,
        buzzerVolume: room.config.buzzerVolume,
        deviceMode: room.config.deviceMode,
      };
      this.forEachRoomConnection(room.code, (conn) => {
        this.send(conn.ws, buzzerMsg);
      });
    }

    this.broadcastRoomState(room);
  }

  private advanceAfterTurnResults(room: ServerRoom): void {
    const pointer = getNextTurnPointer(
      room.currentTurnTeamIndex,
      room.currentRound,
      room.teams.length,
      room.config.totalRounds
    );
    if (pointer.isMatchComplete) {
      this.finalizeMatch(room);
      return;
    }
    if (
      countRemainingEligibleWords(
        room.config.selectedCategories,
        room.config.clueMode,
        room.usedWordIds,
        room.usedAnswerKeys
      ) === 0
    ) {
      this.markPoolExhausted(room);
    }
    this.prepareTurn(room, pointer.nextTeamIndex, pointer.nextRound);
  }

  private finalizeMatch(room: ServerRoom): void {
    this.clearTurnTimer(room);
    const { winningTeamIds, winnerTeamName } = computeWinners(room.teams);
    room.winningTeamIds = winningTeamIds;
    room.winnerTeamName = winnerTeamName;
    room.currentTurn = null;
    room.phase = 'FINAL_RESULTS';
    this.broadcastRoomState(room);
  }

  private returnRoomToLobby(room: ServerRoom): void {
    this.resetMatchProgress(room);
    room.phase = 'LOBBY';
    this.broadcastRoomState(room);
  }
}
