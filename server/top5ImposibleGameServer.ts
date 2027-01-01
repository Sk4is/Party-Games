import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  T5I_DEFAULT_CONFIG,
  T5I_GAME_TYPE,
  T5I_MAX_PLAYERS,
  T5I_MAX_TEAMS,
  T5I_MIN_TEAMS,
  T5I_TEAM_COLORS,
  T5iClientMessage,
  T5iConfig,
  T5iCurrentRoundPublic,
  T5iFinalStandings,
  T5iPlayer,
  T5iPlayerPayload,
  T5iQuestion,
  T5iRoomState,
  T5iRoundReveal,
  T5iServerMessage,
  T5iTeam,
} from '../src/types/top5Imposible';
import {
  applyRoundRevealToScores,
  balanceT5iPlayersAcrossTeams,
  canTransitionT5iPhase,
  computeT5iWinners,
  createDefaultT5iTeams,
  createShuffledQuestionBag,
  drawNextQuestion,
  getEligibleT5iQuestions,
  getT5iCategoryMeta,
  normalizeT5iConfig,
  resolveT5iRound,
  validateCanStartT5iMatch,
} from '../src/data/top5Imposible/engine';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';

const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 500;
const MAX_ANSWER_LENGTH = 80;

const MANUAL_AVATARS = ['🧠', '🎯', '⚡', '🦊', '🐼', '🦉', '🎲', '🔥', '🌟', '🐙', '🦁', '🐧'];

interface ActiveRoundInternal {
  roundId: string;
  roundNumber: number;
  question: T5iQuestion;
  answerTimerSeconds: number;
  startedAt: number | null;
  endsAt: number | null;
  /** Map playerId -> locked raw answer text (never exposed until ROUND_REVEAL!) */
  rawSubmissions: Map<string, string>;
  /** SHARED device pass-and-play turn order (shuffled per round or fixed order) */
  sharedTurnOrder: string[];
  sharedTurnIndex: number;
  sharedCompletedPlayerIds: Set<string>;
  sharedTurnStarted: boolean;
  /** Guard ensuring round resolution runs strictly once */
  resolvedEmitted: boolean;
}

interface ServerRoom {
  code: string;
  hostId: string;
  phase: T5iRoomState['phase'];
  stateVersion: number;
  config: T5iConfig;
  players: Map<string, T5iPlayer>;
  teams: T5iTeam[];
  currentRound: number;
  activeRound: ActiveRoundInternal | null;
  lastReveal: T5iRoundReveal | null;
  roundHistory: T5iRoundReveal[];
  finalStandings: T5iFinalStandings | null;
  usedQuestionIds: Set<string>;
  /** Bounded cross-match history preserved across rematches so consecutive games stay fresh */
  crossMatchUsedIds: string[];
  recentCategories: T5iConfig['selectedCategories'];
  shuffledQuestionBag: string[];
  poolExhausted: boolean;
  poolExhaustedMessage: string | null;
  processedRequestIds: string[];
  processedRequestSet: Set<string>;
  roundTimer: NodeJS.Timeout | null;
  hostTransferTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  notificationSeq: number;
}

interface ClientConnection {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
}

export class Top5ImposibleServer {
  private static readonly HISTORY_SNAPSHOT_NS = 't5i-recent-questions';
  private static readonly MAX_RECENT_HISTORY = 250;

  public readonly wss: WebSocketServer;
  private rooms = new Map<string, ServerRoom>();
  private connections = new Map<WebSocket, ClientConnection>();
  private seqCounter = 0;
  private globalRecentQuestionIds: string[] = [];

  private secureRandom(): number {
    return crypto.randomInt(0, 0x1_0000_0000) / 0x1_0000_0000;
  }

  constructor() {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
    this.loadGlobalHistory();
  }

  private loadGlobalHistory(): void {
    const saved = roomSessionStore.loadSnapshot<{ recentIds?: string[] }>(
      Top5ImposibleServer.HISTORY_SNAPSHOT_NS
    );
    if (saved && Array.isArray(saved.recentIds)) {
      this.globalRecentQuestionIds = saved.recentIds
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
        .slice(-Top5ImposibleServer.MAX_RECENT_HISTORY);
    }
  }

  private recordGlobalQuestion(questionId: string): void {
    this.globalRecentQuestionIds = [
      ...this.globalRecentQuestionIds.filter((id) => id !== questionId),
      questionId,
    ].slice(-Top5ImposibleServer.MAX_RECENT_HISTORY);
    roomSessionStore.saveSnapshot(Top5ImposibleServer.HISTORY_SNAPSHOT_NS, {
      recentIds: this.globalRecentQuestionIds,
      updatedAt: Date.now(),
    });
  }

  private nextId(prefix: string): string {
    this.seqCounter += 1;
    return `${prefix}_${Date.now()}_${this.seqCounter}`;
  }

  private sanitizeName(raw: string | undefined, fallback: string): string {
    const clean = String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 24);
    return clean || fallback;
  }

  private sanitizeAnswer(raw: string | undefined): string {
    return String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_ANSWER_LENGTH);
  }

  private recordRequestId(room: ServerRoom, requestId?: string): boolean {
    if (!requestId) return true;
    if (room.processedRequestSet.has(requestId)) {
      return false; // Duplicate / retried idempotent request — ignore
    }
    room.processedRequestSet.add(requestId);
    room.processedRequestIds.push(requestId);
    if (room.processedRequestIds.length > MAX_PROCESSED_REQUEST_IDS) {
      const oldest = room.processedRequestIds.shift();
      if (oldest) room.processedRequestSet.delete(oldest);
    }
    return true;
  }

  public getRoomInfo(rawCode: string) {
    const code = (rawCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return null;
    return {
      roomId: room.code,
      roomCode: room.code,
      code: room.code,
      gameType: T5I_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: T5I_MAX_PLAYERS,
      isFull: room.players.size >= T5I_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
    };
  }

  public createRoomDirect(hostPlayer: T5iPlayerPayload, initialConfig?: Partial<T5iConfig>): ServerRoom {
    const code = roomRegistry.generateCode();
    roomRegistry.register(code, T5I_GAME_TYPE, T5I_GAME_TYPE);
    const { config } = normalizeT5iConfig(T5I_DEFAULT_CONFIG, initialConfig);
    const teams = createDefaultT5iTeams(2);
    const players = new Map<string, T5iPlayer>();

    const host: T5iPlayer = {
      id: hostPlayer.id,
      name: this.sanitizeName(hostPlayer.name, 'Anfitrión'),
      avatar: hostPlayer.avatar || '🧠',
      color: hostPlayer.color || '#38bdf8',
      teamId: teams[0].id,
      score: 0,
      validUniqueCount: 0,
      duplicateCount: 0,
      outsideRankingCount: 0,
      missingCount: 0,
      roundBestCount: 0,
      isHost: true,
      isConnected: false,
      isManual: false,
    };
    players.set(host.id, host);

    const eligible = getEligibleT5iQuestions(config);
    const room: ServerRoom = {
      code,
      hostId: host.id,
      phase: 'LOBBY',
      stateVersion: 1,
      config,
      players,
      teams,
      currentRound: 0,
      activeRound: null,
      lastReveal: null,
      roundHistory: [],
      finalStandings: null,
      usedQuestionIds: new Set<string>(),
      crossMatchUsedIds: [...this.globalRecentQuestionIds],
      recentCategories: [],
      shuffledQuestionBag: createShuffledQuestionBag(eligible, () => this.secureRandom()),
      poolExhausted: false,
      poolExhaustedMessage: null,
      processedRequestIds: [],
      processedRequestSet: new Set<string>(),
      roundTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      notificationSeq: 0,
    };

    this.rooms.set(code, room);
    this.scheduleEmptyRoomCleanup(room);
    return room;
  }

  private clearRoundTimer(room: ServerRoom): void {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
  }

  private scheduleRoundTimer(room: ServerRoom, roundId: string, durationMs: number): void {
    this.clearRoundTimer(room);
    const safeMs = Math.max(50, durationMs);
    room.roundTimer = setTimeout(() => {
      if (room.activeRound?.roundId !== roundId) return;
      if (room.config.deviceMode === 'SHARED') {
        this.handleSharedTurnTimeout(room, roundId);
      } else {
        this.finalizeRound(room, roundId);
      }
    }, safeMs);
  }

  private scheduleEmptyRoomCleanup(room: ServerRoom): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    const hasConnected = Array.from(room.players.values()).some((p) => p.isConnected);
    if (hasConnected) {
      room.cleanupTimer = null;
      return;
    }
    room.cleanupTimer = setTimeout(() => {
      const stillEmpty = !Array.from(room.players.values()).some((p) => p.isConnected);
      if (stillEmpty) {
        this.destroyRoom(room.code);
      }
    }, EMPTY_ROOM_CLEANUP_MS);
    room.cleanupTimer.unref?.();
  }

  private destroyRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    this.clearRoundTimer(room);
    if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    this.rooms.delete(code);
    roomRegistry.unregister(code);
    roomSessionStore.clearRoom(code);
  }

  private send(ws: WebSocket, message: T5iServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, message: string, code?: string, requestId?: string): void {
    this.send(ws, { type: 'ERROR', message, code, requestId });
  }

  private broadcastNotification(
    room: ServerRoom,
    text: string,
    variant: 'info' | 'warning' | 'success' = 'info'
  ): void {
    room.notificationSeq += 1;
    const msg: T5iServerMessage = {
      type: 'NOTIFICATION',
      id: `notif_${room.code}_${room.notificationSeq}`,
      text,
      variant,
    };
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        this.send(conn.ws, msg);
      }
    }
  }

  /**
   * Builds a strictly sanitized per-viewer room state snapshot.
   * CRITICAL SECURITY INVARIANT:
   * - Before `ROUND_REVEAL`, NEVER include `question.answers`, canonical IDs,
   *   rankings, percentages, or any other player's submitted answer text!
   */
  private buildPublicStateForViewer(room: ServerRoom, viewerId: string | null): T5iRoomState {
    const eligible = getEligibleT5iQuestions(room.config);
    const remaining = eligible.filter((q) => !room.usedQuestionIds.has(q.id)).length;
    const serverNow = Date.now();

    let activeRoundPublic: T5iCurrentRoundPublic | null = null;
    if (room.activeRound && (room.phase === 'QUESTION_ACTIVE' || room.phase === 'SHARED_HANDOFF')) {
      const ar = room.activeRound;
      const catMeta = getT5iCategoryMeta(ar.question.category);
      const isMulti = room.config.deviceMode === 'MULTI';
      const viewerLocked =
        isMulti && viewerId ? ar.rawSubmissions.has(viewerId) : false;
      const viewerText =
        isMulti && viewerId && viewerLocked ? ar.rawSubmissions.get(viewerId) ?? '' : null;
      const sharedActivePlayerId =
        !isMulti && ar.sharedTurnIndex < ar.sharedTurnOrder.length
          ? ar.sharedTurnOrder[ar.sharedTurnIndex]
          : null;

      activeRoundPublic = {
        roundId: ar.roundId,
        roundNumber: ar.roundNumber,
        totalRounds: room.config.totalRounds,
        questionId: ar.question.id,
        // Hide the prompt during SHARED_HANDOFF so the next player can't peek before tapping ready
        prompt: room.phase === 'SHARED_HANDOFF' ? '' : ar.question.prompt,
        category: ar.question.category,
        categoryLabel: catMeta.label,
        categoryEmoji: catMeta.emoji,
        sourceName: ar.question.sourceName,
        verificationStatus: ar.question.verificationStatus,
        answerTimerSeconds: ar.answerTimerSeconds,
        startedAt: ar.startedAt,
        endsAt: ar.endsAt,
        submittedPlayerIds: Array.from(ar.rawSubmissions.keys()),
        mySubmissionLocked: viewerLocked,
        mySubmittedText: viewerText,
        sharedTurnIndex: ar.sharedTurnIndex,
        sharedTurnOrder: [...ar.sharedTurnOrder],
        sharedActivePlayerId,
        sharedCompletedPlayerIds: Array.from(ar.sharedCompletedPlayerIds),
      };
    }

    return {
      code: room.code,
      gameType: T5I_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      stateVersion: room.stateVersion,
      serverNow,
      config: {
        ...room.config,
        selectedCategories: [...room.config.selectedCategories],
      },
      players: Array.from(room.players.values()).map((p) => ({ ...p })),
      teams: room.teams.map((t) => ({ ...t })),
      currentRound: room.currentRound,
      activeRound: activeRoundPublic,
      lastReveal: room.lastReveal ? { ...room.lastReveal } : null,
      finalStandings: room.finalStandings ? { ...room.finalStandings } : null,
      usedQuestionsCount: room.usedQuestionIds.size,
      eligibleQuestionsCount: eligible.length,
      remainingQuestionsCount: remaining,
      poolExhausted: room.poolExhausted,
      poolExhaustedMessage: room.poolExhaustedMessage,
      roundHistoryCount: room.roundHistory.length,
    };
  }

  private broadcastState(room: ServerRoom): void {
    room.stateVersion += 1;
    const serverNow = Date.now();
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        this.send(conn.ws, {
          type: 'ROOM_STATE',
          state: this.buildPublicStateForViewer(room, conn.playerId),
          serverNow,
        });
      }
    }
  }

  private handleConnection(ws: WebSocket): void {
    const conn: ClientConnection = { ws, playerId: null, roomCode: null };
    this.connections.set(ws, conn);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as T5iClientMessage;
        this.handleMessage(conn, msg);
      } catch {
        this.sendError(ws, 'Mensaje no válido.');
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(conn);
      this.connections.delete(ws);
    });
  }

  private handleDisconnect(conn: ClientConnection): void {
    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;

    // Only mark disconnected if no other active socket holds this same playerId in this room
    const hasOtherSocket = Array.from(this.connections.values()).some(
      (c) => c !== conn && c.roomCode === room.code && c.playerId === conn.playerId && c.ws.readyState === WebSocket.OPEN
    );
    if (hasOtherSocket) return;

    const player = room.players.get(conn.playerId);
    if (player) {
      player.isConnected = false;
      if (room.hostId === player.id && room.config.deviceMode === 'MULTI') {
        this.scheduleHostTransfer(room);
      }
      this.broadcastState(room);
    }
    this.scheduleEmptyRoomCleanup(room);
  }

  private scheduleHostTransfer(room: ServerRoom): void {
    if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
    room.hostTransferTimer = setTimeout(() => {
      const currentHost = room.players.get(room.hostId);
      if (currentHost && currentHost.isConnected) return;
      const candidate = Array.from(room.players.values()).find((p) => p.isConnected && !p.isManual);
      if (!candidate) return;
      this.setHost(room, candidate.id);
      this.broadcastNotification(room, `${candidate.name} es ahora el anfitrión.`, 'info');
      this.broadcastState(room);
    }, HOST_TRANSFER_GRACE_MS);
  }

  private setHost(room: ServerRoom, newHostId: string): void {
    for (const p of room.players.values()) {
      p.isHost = p.id === newHostId;
    }
    room.hostId = newHostId;
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
  }

  private requireHost(conn: ClientConnection, room: ServerRoom, requestId?: string): boolean {
    if (conn.playerId !== room.hostId) {
      this.sendError(conn.ws, 'Solo el anfitrión puede realizar esta acción.', 'NOT_HOST', requestId);
      return false;
    }
    return true;
  }

  private handleMessage(conn: ClientConnection, msg: T5iClientMessage): void {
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
      this.handleReconnect(conn, msg.code, msg.playerId, msg.reconnectToken);
      return;
    }

    if (!conn.roomCode || !conn.playerId) {
      this.sendError(conn.ws, 'Debes unirte a una sala primero.', 'NOT_IN_ROOM');
      return;
    }

    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.sendError(conn.ws, 'La sala ya no existe.', 'ROOM_NOT_FOUND');
      return;
    }

    if (msg.type === 'LEAVE_ROOM') {
      this.handleLeaveRoom(conn, room);
      return;
    }

    if ('requestId' in msg && !this.recordRequestId(room, msg.requestId)) {
      return; // Idempotent retry ignored
    }

    switch (msg.type) {
      case 'UPDATE_CONFIG':
        this.handleUpdateConfig(conn, room, msg.config, msg.requestId);
        break;
      case 'ADD_MANUAL_PLAYER':
        this.handleAddManualPlayer(conn, room, msg.name, msg.teamId, msg.avatar, msg.requestId);
        break;
      case 'REMOVE_PLAYER':
        this.handleRemovePlayer(conn, room, msg.playerId, msg.requestId);
        break;
      case 'RENAME_PLAYER':
        this.handleRenamePlayer(conn, room, msg.playerId, msg.name, msg.requestId);
        break;
      case 'ASSIGN_PLAYER_TEAM':
        this.handleAssignPlayerTeam(conn, room, msg.playerId, msg.teamId, msg.requestId);
        break;
      case 'CREATE_TEAM':
        this.handleCreateTeam(conn, room, msg.name, msg.color, msg.requestId);
        break;
      case 'DELETE_TEAM':
        this.handleDeleteTeam(conn, room, msg.teamId, msg.requestId);
        break;
      case 'UPDATE_TEAM':
        this.handleUpdateTeam(conn, room, msg.teamId, msg.name, msg.color, msg.requestId);
        break;
      case 'BALANCE_TEAMS':
        this.handleBalanceTeams(conn, room, msg.requestId);
        break;
      case 'TRANSFER_HOST':
        this.handleTransferHost(conn, room, msg.targetPlayerId, msg.requestId);
        break;
      case 'START_GAME':
        this.handleStartGame(conn, room, msg.requestId);
        break;
      case 'BEGIN_SHARED_TURN':
        this.handleBeginSharedTurn(conn, room, msg.roundId, msg.playerId, msg.requestId);
        break;
      case 'SUBMIT_ANSWER':
        this.handleSubmitAnswer(conn, room, msg.roundId, msg.text, msg.forPlayerId, msg.requestId);
        break;
      case 'SKIP_REVEAL_ANIMATION':
        this.handleSkipRevealAnimation(conn, room, msg.roundId, msg.requestId);
        break;
      case 'NEXT_ROUND':
        this.handleNextRound(conn, room, msg.requestId);
        break;
      case 'END_MATCH':
        this.handleEndMatch(conn, room, msg.requestId);
        break;
      case 'PLAY_AGAIN':
        this.handlePlayAgain(conn, room, msg.requestId);
        break;
      case 'RETURN_TO_LOBBY':
        this.handleReturnToLobby(conn, room, msg.requestId);
        break;
    }
  }

  private handleJoinRoom(conn: ClientConnection, rawCode: string, payload: T5iPlayerPayload): void {
    const code = (rawCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(conn.ws, 'Sala no encontrada.', 'ROOM_NOT_FOUND');
      return;
    }
    if (!payload?.id) {
      this.sendError(conn.ws, 'Identidad de jugador no válida.');
      return;
    }

    const existing = room.players.get(payload.id);
    if (existing) {
      existing.name = this.sanitizeName(payload.name, existing.name);
      existing.avatar = payload.avatar || existing.avatar;
      existing.color = payload.color || existing.color;
      existing.isConnected = true;
      conn.roomCode = code;
      conn.playerId = existing.id;
      if (room.hostId === existing.id && room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      const token = roomSessionStore.issueToken(code, existing.id);
      this.send(conn.ws, { type: 'SESSION_TOKEN', code, playerId: existing.id, token });
      this.broadcastState(room);
      return;
    }

    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'La partida ya ha empezado.');
      return;
    }
    if (room.players.size >= T5I_MAX_PLAYERS) {
      this.sendError(conn.ws, `La sala está completa (máximo ${T5I_MAX_PLAYERS} jugadores).`);
      return;
    }

    // Assign to the smallest team by default
    let smallestTeam = room.teams[0] ?? null;
    if (room.teams.length > 0) {
      const counts = new Map<string, number>();
      for (const t of room.teams) counts.set(t.id, 0);
      for (const p of room.players.values()) {
        if (p.teamId && counts.has(p.teamId)) {
          counts.set(p.teamId, (counts.get(p.teamId) ?? 0) + 1);
        }
      }
      smallestTeam = [...room.teams].sort((a, b) => (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0))[0];
    }

    const newPlayer: T5iPlayer = {
      id: payload.id,
      name: this.sanitizeName(payload.name, 'Jugador'),
      avatar: payload.avatar || MANUAL_AVATARS[room.players.size % MANUAL_AVATARS.length],
      color: payload.color || '#34d399',
      teamId: smallestTeam?.id ?? null,
      score: 0,
      validUniqueCount: 0,
      duplicateCount: 0,
      outsideRankingCount: 0,
      missingCount: 0,
      roundBestCount: 0,
      isHost: room.hostId === payload.id,
      isConnected: true,
      isManual: false,
    };

    room.players.set(newPlayer.id, newPlayer);
    conn.roomCode = code;
    conn.playerId = newPlayer.id;
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    const token = roomSessionStore.issueToken(code, newPlayer.id);
    this.send(conn.ws, { type: 'SESSION_TOKEN', code, playerId: newPlayer.id, token });
    this.broadcastNotification(room, `${newPlayer.name} se ha unido a la sala.`, 'info');
    this.broadcastState(room);
  }

  private handleReconnect(
    conn: ClientConnection,
    rawCode: string,
    playerId: string,
    reconnectToken?: string
  ): void {
    const code = (rawCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(conn.ws, 'La sala ya no está disponible.', 'ROOM_NOT_FOUND');
      return;
    }
    const player = room.players.get(playerId);
    if (!player) {
      this.sendError(conn.ws, 'No se encontró tu jugador en esta sala.', 'PLAYER_NOT_FOUND');
      return;
    }
    if (!roomSessionStore.verifyToken(code, playerId, reconnectToken, true)) {
      this.sendError(conn.ws, 'Credencial de reconexión no válida.', 'INVALID_RECONNECT_TOKEN');
      return;
    }
    player.isConnected = true;
    conn.roomCode = code;
    conn.playerId = player.id;
    if (room.hostId === player.id && room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    const freshToken = roomSessionStore.issueToken(code, player.id);
    this.send(conn.ws, { type: 'SESSION_TOKEN', code, playerId: player.id, token: freshToken });
    this.broadcastState(room);
  }

  private handleLeaveRoom(conn: ClientConnection, room: ServerRoom): void {
    const playerId = conn.playerId;
    if (!playerId) return;
    const player = room.players.get(playerId);
    conn.roomCode = null;
    conn.playerId = null;

    if (!player) return;

    if (room.phase === 'LOBBY') {
      room.players.delete(playerId);
      roomSessionStore.revokePlayer(room.code, playerId);
      if (room.hostId === playerId) {
        const nextHost = Array.from(room.players.values()).find((p) => !p.isManual);
        if (nextHost) this.setHost(room, nextHost.id);
      }
      this.broadcastNotification(room, `${player.name} ha salido de la sala.`, 'info');
    } else {
      player.isConnected = false;
      if (room.hostId === playerId) {
        this.scheduleHostTransfer(room);
      }
    }

    this.broadcastState(room);
    this.scheduleEmptyRoomCleanup(room);
  }

  private handleUpdateConfig(
    conn: ClientConnection,
    room: ServerRoom,
    patch: Partial<T5iConfig>,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'Solo puedes cambiar la configuración en la sala de espera.', undefined, requestId);
      return;
    }
    const { config, warnings } = normalizeT5iConfig(room.config, patch);
    room.config = config;
    if (room.teams.length < T5I_MIN_TEAMS) {
      room.teams = createDefaultT5iTeams(2);
    }
    const eligible = getEligibleT5iQuestions(room.config);
    room.shuffledQuestionBag = createShuffledQuestionBag(eligible, () => this.secureRandom());
    if (warnings.length > 0) {
      this.sendError(conn.ws, warnings[0], 'CONFIG_WARNING', requestId);
    }
    this.broadcastState(room);
  }

  private handleAddManualPlayer(
    conn: ClientConnection,
    room: ServerRoom,
    rawName: string,
    teamId?: string,
    avatar?: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'Solo puedes añadir jugadores en el lobby.', undefined, requestId);
      return;
    }
    if (room.players.size >= T5I_MAX_PLAYERS) {
      this.sendError(conn.ws, `Máximo ${T5I_MAX_PLAYERS} jugadores.`, undefined, requestId);
      return;
    }
    const validTeamId =
      teamId && room.teams.some((t) => t.id === teamId)
        ? teamId
        : room.teams[room.players.size % Math.max(1, room.teams.length)]?.id ?? null;

    const pId = this.nextId('manual');
    const p: T5iPlayer = {
      id: pId,
      name: this.sanitizeName(rawName, `Jugador ${room.players.size + 1}`),
      avatar: avatar || MANUAL_AVATARS[room.players.size % MANUAL_AVATARS.length],
      color: T5I_TEAM_COLORS[room.players.size % T5I_TEAM_COLORS.length].hex,
      teamId: validTeamId,
      score: 0,
      validUniqueCount: 0,
      duplicateCount: 0,
      outsideRankingCount: 0,
      missingCount: 0,
      roundBestCount: 0,
      isHost: false,
      isConnected: true,
      isManual: true,
    };
    room.players.set(pId, p);
    this.broadcastState(room);
  }

  private handleRemovePlayer(
    conn: ClientConnection,
    room: ServerRoom,
    targetId: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (targetId === room.hostId) {
      this.sendError(conn.ws, 'No puedes expulsar al anfitrión.', undefined, requestId);
      return;
    }
    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'Solo puedes quitar jugadores en la sala de espera.', undefined, requestId);
      return;
    }
    room.players.delete(targetId);
    this.broadcastState(room);
  }

  private handleRenamePlayer(
    conn: ClientConnection,
    room: ServerRoom,
    targetId: string,
    rawName: string,
    requestId?: string
  ): void {
    const target = room.players.get(targetId);
    if (!target) return;
    if (conn.playerId !== room.hostId && conn.playerId !== targetId) {
      this.sendError(conn.ws, 'No puedes renombrar a otro jugador.', undefined, requestId);
      return;
    }
    target.name = this.sanitizeName(rawName, target.name);
    this.broadcastState(room);
  }

  private handleAssignPlayerTeam(
    conn: ClientConnection,
    room: ServerRoom,
    targetId: string,
    teamId: string | null,
    requestId?: string
  ): void {
    const target = room.players.get(targetId);
    if (!target) return;
    if (conn.playerId !== room.hostId && conn.playerId !== targetId) {
      this.sendError(conn.ws, 'Solo el anfitrión puede cambiar de equipo a otros.', undefined, requestId);
      return;
    }
    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'No se pueden cambiar los equipos durante la partida.', undefined, requestId);
      return;
    }
    if (teamId && !room.teams.some((t) => t.id === teamId)) return;
    target.teamId = teamId;
    this.broadcastState(room);
  }

  private handleCreateTeam(
    conn: ClientConnection,
    room: ServerRoom,
    rawName?: string,
    color?: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') return;
    if (room.teams.length >= T5I_MAX_TEAMS) {
      this.sendError(conn.ws, `Máximo ${T5I_MAX_TEAMS} equipos.`, undefined, requestId);
      return;
    }
    const palette = T5I_TEAM_COLORS[room.teams.length % T5I_TEAM_COLORS.length];
    const team: T5iTeam = {
      id: this.nextId('team'),
      name: this.sanitizeName(rawName, `Equipo ${room.teams.length + 1}`),
      color: color || palette.hex,
      score: 0,
      validUniqueCount: 0,
      duplicateCount: 0,
      roundBestCount: 0,
    };
    room.teams.push(team);
    this.broadcastState(room);
  }

  private handleDeleteTeam(
    conn: ClientConnection,
    room: ServerRoom,
    teamId: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') return;
    if (room.teams.length <= T5I_MIN_TEAMS) {
      this.sendError(conn.ws, `Debe haber al menos ${T5I_MIN_TEAMS} equipos.`, undefined, requestId);
      return;
    }
    const idx = room.teams.findIndex((t) => t.id === teamId);
    if (idx === -1) return;
    room.teams.splice(idx, 1);
    const fallback = room.teams[0].id;
    for (const p of room.players.values()) {
      if (p.teamId === teamId) p.teamId = fallback;
    }
    this.broadcastState(room);
  }

  private handleUpdateTeam(
    conn: ClientConnection,
    room: ServerRoom,
    teamId: string,
    rawName?: string,
    color?: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    const team = room.teams.find((t) => t.id === teamId);
    if (!team) return;
    if (rawName !== undefined) team.name = this.sanitizeName(rawName, team.name);
    if (color) team.color = color;
    this.broadcastState(room);
  }

  private handleBalanceTeams(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') return;
    const assignments = balanceT5iPlayersAcrossTeams(
      Array.from(room.players.values()),
      room.teams,
      () => this.secureRandom()
    );
    for (const [pid, tid] of assignments.entries()) {
      const p = room.players.get(pid);
      if (p) p.teamId = tid;
    }
    this.broadcastNotification(room, 'Equipos equilibrados aleatoriamente.', 'success');
    this.broadcastState(room);
  }

  private handleTransferHost(
    conn: ClientConnection,
    room: ServerRoom,
    targetPlayerId: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    const target = room.players.get(targetPlayerId);
    if (!target || target.isManual) {
      this.sendError(conn.ws, 'Solo puedes pasar el anfitrión a un dispositivo conectado.', undefined, requestId);
      return;
    }
    this.setHost(room, target.id);
    this.broadcastNotification(room, `${target.name} es ahora el anfitrión.`, 'info');
    this.broadcastState(room);
  }

  private resetScoresAndHistory(room: ServerRoom): void {
    for (const p of room.players.values()) {
      p.score = 0;
      p.validUniqueCount = 0;
      p.duplicateCount = 0;
      p.outsideRankingCount = 0;
      p.missingCount = 0;
      p.roundBestCount = 0;
    }
    for (const t of room.teams) {
      t.score = 0;
      t.validUniqueCount = 0;
      t.duplicateCount = 0;
      t.roundBestCount = 0;
    }
    room.currentRound = 0;
    room.activeRound = null;
    room.lastReveal = null;
    room.roundHistory = [];
    room.finalStandings = null;
    room.usedQuestionIds.clear();
    room.recentCategories = [];
    room.poolExhausted = false;
    room.poolExhaustedMessage = null;
    const eligible = getEligibleT5iQuestions(room.config);
    room.shuffledQuestionBag = createShuffledQuestionBag(eligible, () => this.secureRandom());
  }

  private handleStartGame(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'LOBBY') return;

    const check = validateCanStartT5iMatch(
      room.config,
      Array.from(room.players.values()),
      room.teams
    );
    if (!check.ok) {
      this.sendError(conn.ws, check.error || 'No se puede iniciar la partida.', undefined, requestId);
      return;
    }

    this.resetScoresAndHistory(room);
    this.startNextRoundInternal(room);
  }

  private startNextRoundInternal(room: ServerRoom): void {
    this.clearRoundTimer(room);

    if (room.currentRound >= room.config.totalRounds) {
      this.finishMatch(room);
      return;
    }

    const eligible = getEligibleT5iQuestions(room.config);
    const combinedRecentIds = new Set<string>([
      ...this.globalRecentQuestionIds,
      ...room.crossMatchUsedIds,
    ]);
    const draw = drawNextQuestion({
      bag: room.shuffledQuestionBag,
      usedQuestionIds: room.usedQuestionIds,
      eligibleQuestions: eligible,
      recentCategories: room.recentCategories,
      crossMatchUsedIds: combinedRecentIds,
      rng: () => this.secureRandom(),
    });
    room.shuffledQuestionBag = draw.remainingBag;

    if (draw.exhausted || !draw.question) {
      room.poolExhausted = true;
      room.poolExhaustedMessage = draw.exhaustedMessage;
      this.broadcastNotification(
        room,
        draw.exhaustedMessage || 'Se han agotado las preguntas disponibles sin repetir.',
        'warning'
      );
      this.finishMatch(room);
      return;
    }

    room.currentRound += 1;
    room.usedQuestionIds.add(draw.question.id);
    room.recentCategories = [...room.recentCategories.slice(-4), draw.question.category];
    room.crossMatchUsedIds = [
      ...room.crossMatchUsedIds.filter((id) => id !== draw.question!.id),
      draw.question.id,
    ].slice(-Top5ImposibleServer.MAX_RECENT_HISTORY);
    this.recordGlobalQuestion(draw.question.id);
    room.lastReveal = null;

    const playerIds = Array.from(room.players.keys());
    const roundId = this.nextId(`r${room.currentRound}`);

    if (room.config.deviceMode === 'SHARED') {
      // Rotate starting player fairly each round
      const offset = (room.currentRound - 1) % playerIds.length;
      const rotatedOrder = [...playerIds.slice(offset), ...playerIds.slice(0, offset)];

      room.activeRound = {
        roundId,
        roundNumber: room.currentRound,
        question: draw.question,
        answerTimerSeconds: room.config.answerTimerSeconds,
        startedAt: null,
        endsAt: null,
        rawSubmissions: new Map<string, string>(),
        sharedTurnOrder: rotatedOrder,
        sharedTurnIndex: 0,
        sharedCompletedPlayerIds: new Set<string>(),
        sharedTurnStarted: false,
        resolvedEmitted: false,
      };
      room.phase = 'SHARED_HANDOFF';
      this.broadcastState(room);
      return;
    }

    // MULTI device mode: start simultaneous round timer immediately
    const now = Date.now();
    const endsAt = now + room.config.answerTimerSeconds * 1000;
    room.activeRound = {
      roundId,
      roundNumber: room.currentRound,
      question: draw.question,
      answerTimerSeconds: room.config.answerTimerSeconds,
      startedAt: now,
      endsAt,
      rawSubmissions: new Map<string, string>(),
      sharedTurnOrder: [],
      sharedTurnIndex: 0,
      sharedCompletedPlayerIds: new Set<string>(),
      sharedTurnStarted: true,
      resolvedEmitted: false,
    };
    room.phase = 'QUESTION_ACTIVE';
    this.scheduleRoundTimer(room, roundId, room.config.answerTimerSeconds * 1000);
    this.broadcastState(room);
  }

  private handleBeginSharedTurn(
    conn: ClientConnection,
    room: ServerRoom,
    roundId: string,
    playerId: string,
    requestId?: string
  ): void {
    if (room.config.deviceMode !== 'SHARED') return;
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'SHARED_HANDOFF' || !room.activeRound || room.activeRound.roundId !== roundId) {
      return;
    }
    const ar = room.activeRound;
    const expectedPlayerId = ar.sharedTurnOrder[ar.sharedTurnIndex];
    if (playerId !== expectedPlayerId) {
      this.sendError(conn.ws, 'No es el turno de ese jugador.', undefined, requestId);
      return;
    }
    const now = Date.now();
    ar.startedAt = now;
    ar.endsAt = now + ar.answerTimerSeconds * 1000;
    ar.sharedTurnStarted = true;
    room.phase = 'QUESTION_ACTIVE';
    this.scheduleRoundTimer(room, roundId, ar.answerTimerSeconds * 1000);
    this.broadcastState(room);
  }

  private handleSharedTurnTimeout(room: ServerRoom, roundId: string): void {
    const ar = room.activeRound;
    if (!ar || ar.roundId !== roundId || ar.resolvedEmitted || room.phase !== 'QUESTION_ACTIVE') {
      return;
    }
    const activePlayerId = ar.sharedTurnOrder[ar.sharedTurnIndex];
    if (activePlayerId) {
      ar.rawSubmissions.set(activePlayerId, '');
      ar.sharedCompletedPlayerIds.add(activePlayerId);
    }
    this.advanceSharedTurnOrReveal(room);
  }

  private advanceSharedTurnOrReveal(room: ServerRoom): void {
    const ar = room.activeRound;
    if (!ar) return;
    this.clearRoundTimer(room);

    ar.sharedTurnIndex += 1;
    ar.startedAt = null;
    ar.endsAt = null;
    ar.sharedTurnStarted = false;

    if (ar.sharedTurnIndex >= ar.sharedTurnOrder.length) {
      this.finalizeRound(room, ar.roundId);
      return;
    }
    room.phase = 'SHARED_HANDOFF';
    this.broadcastState(room);
  }

  private handleSubmitAnswer(
    conn: ClientConnection,
    room: ServerRoom,
    roundId: string,
    rawText: string,
    forPlayerId?: string,
    requestId?: string
  ): void {
    const ar = room.activeRound;
    if (room.phase !== 'QUESTION_ACTIVE' || !ar || ar.roundId !== roundId || ar.resolvedEmitted) {
      this.send(conn.ws, {
        type: 'ANSWER_ACK',
        roundId,
        accepted: false,
        reason: 'El tiempo de respuesta ha terminado.',
        requestId,
      });
      return;
    }

    // Strict server-side timer expiration check
    if (ar.endsAt && Date.now() > ar.endsAt + 150) {
      this.send(conn.ws, {
        type: 'ANSWER_ACK',
        roundId,
        accepted: false,
        reason: 'Se agotó el tiempo.',
        requestId,
      });
      if (room.config.deviceMode === 'SHARED') {
        this.handleSharedTurnTimeout(room, roundId);
      } else {
        this.finalizeRound(room, roundId);
      }
      return;
    }

    const cleanText = this.sanitizeAnswer(rawText);

    if (room.config.deviceMode === 'SHARED') {
      if (!this.requireHost(conn, room, requestId)) return;
      const expectedPlayerId = ar.sharedTurnOrder[ar.sharedTurnIndex];
      const submittingId = forPlayerId || expectedPlayerId;
      if (!expectedPlayerId || submittingId !== expectedPlayerId) {
        this.sendError(conn.ws, 'No es el turno de ese jugador.', undefined, requestId);
        return;
      }
      if (ar.sharedCompletedPlayerIds.has(submittingId)) {
        this.send(conn.ws, {
          type: 'ANSWER_ACK',
          roundId,
          accepted: false,
          reason: 'Esta respuesta ya está bloqueada.',
          requestId,
        });
        return;
      }
      ar.rawSubmissions.set(submittingId, cleanText);
      ar.sharedCompletedPlayerIds.add(submittingId);
      this.send(conn.ws, { type: 'ANSWER_ACK', roundId, accepted: true, requestId });
      this.advanceSharedTurnOrReveal(room);
      return;
    }

    // MULTI device mode: player can only submit their own answer once
    const playerId = conn.playerId!;
    if (!room.players.has(playerId)) return;
    if (ar.rawSubmissions.has(playerId)) {
      this.send(conn.ws, {
        type: 'ANSWER_ACK',
        roundId,
        accepted: false,
        reason: 'Tu respuesta ya quedó bloqueada y no se puede cambiar.',
        requestId,
      });
      return;
    }

    ar.rawSubmissions.set(playerId, cleanText);
    this.send(conn.ws, { type: 'ANSWER_ACK', roundId, accepted: true, requestId });

    // If every player in the room has submitted, end the round immediately!
    const allSubmitted = Array.from(room.players.keys()).every((pid) => ar.rawSubmissions.has(pid));
    if (allSubmitted) {
      this.finalizeRound(room, roundId);
    } else {
      this.broadcastState(room);
    }
  }

  private finalizeRound(room: ServerRoom, roundId: string): void {
    const ar = room.activeRound;
    if (!ar || ar.roundId !== roundId || ar.resolvedEmitted) return;
    if (!canTransitionT5iPhase(room.phase, 'ROUND_REVEAL')) return;

    ar.resolvedEmitted = true;
    this.clearRoundTimer(room);

    const reveal = resolveT5iRound({
      roundNumber: ar.roundNumber,
      question: ar.question,
      players: Array.from(room.players.values()),
      teams: room.teams,
      rawSubmissions: ar.rawSubmissions,
      revealedAt: Date.now(),
    });

    applyRoundRevealToScores(reveal, room.players, room.teams);
    room.lastReveal = reveal;
    room.roundHistory.push(reveal);
    room.phase = 'ROUND_REVEAL';
    this.broadcastState(room);
  }

  private handleSkipRevealAnimation(
    conn: ClientConnection,
    room: ServerRoom,
    roundId: string,
    requestId?: string
  ): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'ROUND_REVEAL' || !room.lastReveal) return;
    if (room.activeRound && room.activeRound.roundId !== roundId && room.lastReveal.roundNumber !== room.currentRound) {
      return;
    }
    room.lastReveal.animationSkipped = true;
    this.broadcastState(room);
  }

  private handleNextRound(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'ROUND_REVEAL') return;
    this.startNextRoundInternal(room);
  }

  private finishMatch(room: ServerRoom): void {
    this.clearRoundTimer(room);
    const winners = computeT5iWinners(
      Array.from(room.players.values()),
      room.teams,
      room.config.gameMode
    );
    room.finalStandings = {
      ...winners,
      totalRoundsPlayed: room.roundHistory.length,
      poolExhausted: room.poolExhausted,
      poolExhaustedMessage: room.poolExhaustedMessage,
    };
    room.activeRound = null;
    room.phase = 'FINAL_RESULTS';
    this.broadcastState(room);
  }

  private handleEndMatch(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase === 'LOBBY' || room.phase === 'FINAL_RESULTS') return;
    this.finishMatch(room);
  }

  private handlePlayAgain(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    if (room.phase !== 'FINAL_RESULTS' && room.phase !== 'ROUND_REVEAL') return;
    const check = validateCanStartT5iMatch(
      room.config,
      Array.from(room.players.values()),
      room.teams
    );
    if (!check.ok) {
      this.sendError(conn.ws, check.error || 'No se puede iniciar la revancha.', undefined, requestId);
      return;
    }
    this.resetScoresAndHistory(room);
    this.startNextRoundInternal(room);
  }

  private handleReturnToLobby(conn: ClientConnection, room: ServerRoom, requestId?: string): void {
    if (!this.requireHost(conn, room, requestId)) return;
    this.clearRoundTimer(room);
    this.resetScoresAndHistory(room);
    room.phase = 'LOBBY';
    this.broadcastState(room);
  }
}
