import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ALTO_DEFAULT_CONFIG,
  ALTO_GAME_TYPE,
  ALTO_MAX_ANSWER_LENGTH,
  ALTO_MAX_CUSTOM_ROUNDS,
  ALTO_MAX_PLAYERS,
  ALTO_MIN_CUSTOM_ROUNDS,
  ALTO_MIN_PLAYERS,
  type AltoAnswerEvaluation,
  type AltoCategoryDef,
  type AltoChallenge,
  type AltoClientMessage,
  type AltoConfig,
  type AltoFinalStandings,
  type AltoPlayer,
  type AltoPlayerPayload,
  type AltoRoomState,
  type AltoRoundCorrectionPublic,
  type AltoRoundHistorySummary,
  type AltoServerMessage,
} from '../src/types/altoElLapiz';
import {
  buildCategoriesSignature,
  getFeasibleLettersForCategories,
  pickNextRoundLetter,
  selectMatchCategories,
} from '../src/data/altoElLapiz/selector';
import { recalculateRoundScores } from '../src/data/altoElLapiz/scoring';
import { validateRoundBatch } from './altoElLapizValidator';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';

const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 500;
const PLAYER_COLORS = [
  '#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed',
  '#db2777', '#0891b2', '#65a30d', '#ea580c', '#4f46e5',
];

interface InternalRoundCorrection {
  roundNumber: number;
  letter: string;
  stoppedByPlayerId: string;
  stoppedByName: string;
  stoppedAt: number;
  checkingTimedOut: boolean;
  cells: Record<string, Record<string, AltoAnswerEvaluation>>;
  roundTotals: Record<string, number>;
  roundWinnerIds: string[];
  challenges: AltoChallenge[];
  pendingReviewCount: number;
}

interface InternalRoom {
  code: string;
  hostId: string;
  phase: AltoRoomState['phase'];
  stateVersion: number;
  config: AltoConfig;
  players: Map<string, AltoPlayer>;
  categories: AltoCategoryDef[];
  currentRound: number;
  currentLetter: string | null;
  usedLetters: string[];
  /** playerId -> categoryId -> draft answer (STRICTLY PRIVATE during PLAYING) */
  drafts: Map<string, Record<string, string>>;
  /** Locked snapshot taken atomically when STOP triggers */
  lockedAnswers: Record<string, Record<string, string>> | null;
  stoppedByPlayerId: string | null;
  stoppedByName: string | null;
  correction: InternalRoundCorrection | null;
  roundHistory: AltoRoundHistorySummary[];
  finalStandings: AltoFinalStandings | null;
  processedRequestIds: string[];
  processedRequestSet: Set<string>;
  hostTransferTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  notificationSeq: number;
}

interface ClientConn {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
}

export interface AltoServerOptions {
  spanishDict?: Set<string> | null;
  enableExternalLookup?: boolean;
  validationDeadlineMs?: number;
}

export class AltoElLapizServer {
  private static readonly RECENT_COMBOS_NS = 'alto-el-lapiz-recent-combos';
  private static readonly MAX_RECENT_COMBOS = 20;

  public readonly wss: WebSocketServer;
  private rooms = new Map<string, InternalRoom>();
  private connections = new Map<WebSocket, ClientConn>();
  private recentCategorySignatures: string[] = [];
  private spanishDict: Set<string> | null;
  private enableExternalLookup: boolean;
  private validationDeadlineMs: number;
  private seq = 0;

  constructor(options: AltoServerOptions = {}) {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
    this.spanishDict = options.spanishDict ?? null;
    this.enableExternalLookup = options.enableExternalLookup ?? true;
    this.validationDeadlineMs = options.validationDeadlineMs ?? 4800;
    this.loadRecentCombos();
  }

  public setSpanishDictionary(dict: Set<string> | null): void {
    this.spanishDict = dict;
  }

  private secureRng(): number {
    return crypto.randomInt(0, 0x1_0000_0000) / 0x1_0000_0000;
  }

  private loadRecentCombos(): void {
    const saved = roomSessionStore.loadSnapshot<{ signatures?: string[] }>(
      AltoElLapizServer.RECENT_COMBOS_NS
    );
    if (saved && Array.isArray(saved.signatures)) {
      this.recentCategorySignatures = saved.signatures
        .filter((s): s is string => typeof s === 'string' && s.length > 0)
        .slice(-AltoElLapizServer.MAX_RECENT_COMBOS);
    }
  }

  private recordCategoryCombo(sig: string): void {
    this.recentCategorySignatures = [
      ...this.recentCategorySignatures.filter((s) => s !== sig),
      sig,
    ].slice(-AltoElLapizServer.MAX_RECENT_COMBOS);
    roomSessionStore.saveSnapshot(AltoElLapizServer.RECENT_COMBOS_NS, {
      signatures: this.recentCategorySignatures,
      updatedAt: Date.now(),
    });
  }

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${Date.now()}_${this.seq}`;
  }

  private sanitizeName(raw: string | undefined, fallback: string): string {
    const clean = String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 22);
    return clean || fallback;
  }

  private sanitizeAnswer(raw: string | undefined): string {
    return String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, ALTO_MAX_ANSWER_LENGTH);
  }

  private normalizeConfig(base: AltoConfig, patch?: Partial<AltoConfig>): AltoConfig {
    const mode = patch?.roundMode === 'UNLIMITED' ? 'UNLIMITED' : patch?.roundMode === 'FIXED' ? 'FIXED' : base.roundMode;
    const rawRounds = Number(patch?.totalRounds ?? base.totalRounds);
    const totalRounds = Number.isFinite(rawRounds)
      ? Math.max(ALTO_MIN_CUSTOM_ROUNDS, Math.min(ALTO_MAX_CUSTOM_ROUNDS, Math.floor(rawRounds)))
      : base.totalRounds;
    return { roundMode: mode, totalRounds };
  }

  private recordRequestId(room: InternalRoom, requestId?: string): boolean {
    if (!requestId) return true;
    if (room.processedRequestSet.has(requestId)) return false;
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
      gameType: ALTO_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: ALTO_MAX_PLAYERS,
      isFull: room.players.size >= ALTO_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
    };
  }

  public createRoomDirect(
    hostPlayer: AltoPlayerPayload,
    initialConfig?: Partial<AltoConfig>
  ): InternalRoom {
    const code = roomRegistry.generateCode();
    roomRegistry.register(code, ALTO_GAME_TYPE, ALTO_GAME_TYPE);
    const config = this.normalizeConfig(ALTO_DEFAULT_CONFIG, initialConfig);
    const categories = selectMatchCategories(this.recentCategorySignatures, () => this.secureRng());
    const sig = buildCategoriesSignature(categories);
    this.recordCategoryCombo(sig);

    const players = new Map<string, AltoPlayer>();
    const host: AltoPlayer = {
      id: hostPlayer.id,
      name: this.sanitizeName(hostPlayer.name, 'Anfitrión'),
      avatar: hostPlayer.avatar || '✏️',
      color: hostPlayer.color || PLAYER_COLORS[0],
      score: 0,
      uniqueCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      blankCount: 0,
      roundsWon: 0,
      stopsTriggered: 0,
      isHost: true,
      isConnected: false,
      hasDraftAnswer: false,
      filledCount: 0,
    };
    players.set(host.id, host);

    const room: InternalRoom = {
      code,
      hostId: host.id,
      phase: 'LOBBY',
      stateVersion: 1,
      config,
      players,
      categories,
      currentRound: 0,
      currentLetter: null,
      usedLetters: [],
      drafts: new Map([[host.id, {}]]),
      lockedAnswers: null,
      stoppedByPlayerId: null,
      stoppedByName: null,
      correction: null,
      roundHistory: [],
      finalStandings: null,
      processedRequestIds: [],
      processedRequestSet: new Set<string>(),
      hostTransferTimer: null,
      cleanupTimer: null,
      notificationSeq: 0,
    };

    this.rooms.set(code, room);
    this.scheduleEmptyRoomCleanup(room);
    return room;
  }

  private scheduleEmptyRoomCleanup(room: InternalRoom): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
      const anyConnected = Array.from(room.players.values()).some((p) => p.isConnected);
      if (!anyConnected) {
        if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
        this.rooms.delete(room.code);
        roomRegistry.unregister(room.code);
        roomSessionStore.clearRoom(room.code);
      }
    }, EMPTY_ROOM_CLEANUP_MS);
  }

  private cancelEmptyRoomCleanup(room: InternalRoom): void {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private scheduleHostTransfer(room: InternalRoom): void {
    if (room.hostTransferTimer) return;
    room.hostTransferTimer = setTimeout(() => {
      room.hostTransferTimer = null;
      const currentHost = room.players.get(room.hostId);
      if (currentHost?.isConnected) return;
      const next = Array.from(room.players.values()).find((p) => p.isConnected);
      if (next) {
        if (currentHost) currentHost.isHost = false;
        next.isHost = true;
        room.hostId = next.id;
        room.stateVersion += 1;
        this.broadcastNotification(room, `${next.name} es ahora el anfitrión.`, 'info');
        this.broadcastState(room);
      }
    }, HOST_TRANSFER_GRACE_MS);
  }

  private cancelHostTransfer(room: InternalRoom): void {
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
  }

  private send(ws: WebSocket, msg: AltoServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcastNotification(
    room: InternalRoom,
    text: string,
    variant: 'info' | 'warning' | 'success'
  ): void {
    room.notificationSeq += 1;
    const msg: AltoServerMessage = {
      type: 'NOTIFICATION',
      id: `notif_${room.code}_${room.notificationSeq}`,
      text,
      variant,
    };
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) this.send(conn.ws, msg);
    }
  }

  private broadcastRaw(room: InternalRoom, msg: AltoServerMessage): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) this.send(conn.ws, msg);
    }
  }

  private serializeCorrection(room: InternalRoom): AltoRoundCorrectionPublic | null {
    const corr = room.correction;
    if (!corr) return null;
    const activeChallenges = corr.challenges.filter((c) => c.status === 'OPEN');
    const resolvedChallenges = corr.challenges.filter((c) => c.status !== 'OPEN');
    return {
      roundNumber: corr.roundNumber,
      letter: corr.letter,
      stoppedByPlayerId: corr.stoppedByPlayerId,
      stoppedByName: corr.stoppedByName,
      stoppedAt: corr.stoppedAt,
      checkingTimedOut: corr.checkingTimedOut,
      cells: corr.cells,
      roundTotals: corr.roundTotals,
      roundWinnerIds: corr.roundWinnerIds,
      activeChallenges,
      resolvedChallenges,
      pendingReviewCount: corr.pendingReviewCount,
      openChallengesCount: activeChallenges.length,
    };
  }

  private buildStateForPlayer(room: InternalRoom, viewerId: string): AltoRoomState {
    const players = Array.from(room.players.values());
    const canStart = players.length >= ALTO_MIN_PLAYERS && players.length <= ALTO_MAX_PLAYERS;
    const startBlockedReason =
      players.length < ALTO_MIN_PLAYERS
        ? `Se necesitan al menos ${ALTO_MIN_PLAYERS} jugadores para empezar.`
        : null;

    // Strictly isolate draft answers: only send the viewer's OWN drafts during PLAYING
    const myDraftAnswers =
      room.phase === 'PLAYING' ? { ...(room.drafts.get(viewerId) || {}) } : {};

    return {
      code: room.code,
      gameType: ALTO_GAME_TYPE,
      phase: room.phase,
      stateVersion: room.stateVersion,
      hostId: room.hostId,
      config: room.config,
      players,
      categories: room.categories,
      currentRound: room.currentRound,
      currentLetter: room.currentLetter,
      usedLetters: room.usedLetters,
      availableLettersCount: getFeasibleLettersForCategories(room.categories).length,
      myDraftAnswers,
      stoppedByPlayerId: room.stoppedByPlayerId,
      stoppedByName: room.stoppedByName,
      correction:
        room.phase === 'CORRECTION' || room.phase === 'FINISHED'
          ? this.serializeCorrection(room)
          : null,
      roundHistory: room.roundHistory,
      finalStandings: room.finalStandings,
      serverTime: Date.now(),
      canStart,
      startBlockedReason,
      recentCategoriesSignature: buildCategoriesSignature(room.categories),
    };
  }

  private broadcastState(room: InternalRoom): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code && conn.playerId) {
        this.send(conn.ws, {
          type: 'STATE_SYNC',
          state: this.buildStateForPlayer(room, conn.playerId),
        });
      }
    }
  }

  /**
   * Rebuilds each player's cumulative stats cleanly from committed round history
   * plus the current active correction screen (if any), eliminating score drift.
   */
  private syncCumulativePlayerStats(room: InternalRoom): void {
    for (const p of room.players.values()) {
      p.score = 0;
      p.uniqueCount = 0;
      p.duplicateCount = 0;
      p.invalidCount = 0;
      p.blankCount = 0;
      p.roundsWon = 0;
    }

    for (const rh of room.roundHistory) {
      for (const [pid, pts] of Object.entries(rh.roundTotals)) {
        const p = room.players.get(pid);
        if (p) p.score += pts;
      }
      for (const wid of rh.roundWinnerIds) {
        const p = room.players.get(wid);
        if (p) p.roundsWon += 1;
      }
    }

    // Add current active round if in CORRECTION and not yet pushed into history
    const corr = room.correction;
    if (
      corr &&
      !room.roundHistory.some((rh) => rh.roundNumber === corr.roundNumber)
    ) {
      for (const [pid, pts] of Object.entries(corr.roundTotals)) {
        const p = room.players.get(pid);
        if (p) p.score += pts;
      }
      for (const wid of corr.roundWinnerIds) {
        const p = room.players.get(wid);
        if (p) p.roundsWon += 1;
      }
      for (const catRow of Object.values(corr.cells)) {
        for (const [pid, cell] of Object.entries(catRow)) {
          const p = room.players.get(pid);
          if (!p) continue;
          if (cell.status === 'VALID_UNIQUE') p.uniqueCount += 1;
          else if (cell.status === 'VALID_DUPLICATE') p.duplicateCount += 1;
          else if (cell.status === 'INVALID') p.invalidCount += 1;
          else if (cell.status === 'BLANK') p.blankCount += 1;
        }
      }
    }
  }

  private commitCurrentRoundToHistory(room: InternalRoom): void {
    const corr = room.correction;
    if (!corr) return;
    if (room.roundHistory.some((rh) => rh.roundNumber === corr.roundNumber)) {
      // Update existing entry in case a host adjusted anything before finishing
      const idx = room.roundHistory.findIndex((rh) => rh.roundNumber === corr.roundNumber);
      room.roundHistory[idx] = {
        roundNumber: corr.roundNumber,
        letter: corr.letter,
        stoppedByPlayerId: corr.stoppedByPlayerId,
        stoppedByName: corr.stoppedByName,
        roundTotals: { ...corr.roundTotals },
        roundWinnerIds: [...corr.roundWinnerIds],
      };
    } else {
      room.roundHistory.push({
        roundNumber: corr.roundNumber,
        letter: corr.letter,
        stoppedByPlayerId: corr.stoppedByPlayerId,
        stoppedByName: corr.stoppedByName,
        roundTotals: { ...corr.roundTotals },
        roundWinnerIds: [...corr.roundWinnerIds],
      });
    }
    this.syncCumulativePlayerStats(room);
  }

  private buildFinalStandings(room: InternalRoom, endedEarly: boolean): AltoFinalStandings {
    const ranked = Array.from(room.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.uniqueCount !== a.uniqueCount) return b.uniqueCount - a.uniqueCount;
      if (b.roundsWon !== a.roundsWon) return b.roundsWon - a.roundsWon;
      return a.name.localeCompare(b.name, 'es');
    });
    const topScore = ranked[0]?.score ?? 0;
    const winnerIds = ranked.filter((p) => p.score === topScore).map((p) => p.id);
    return {
      winnerIds,
      isTie: winnerIds.length > 1,
      rankedPlayerIds: ranked.map((p) => p.id),
      totalRoundsPlayed: room.roundHistory.length,
      endedEarly,
    };
  }

  private startNewRound(room: InternalRoom): void {
    const nextRoundNum = room.currentRound + 1;
    const { letter, updatedUsedLetters, reshuffled } = pickNextRoundLetter(
      room.categories,
      room.usedLetters,
      () => this.secureRng()
    );
    room.currentRound = nextRoundNum;
    room.currentLetter = letter;
    room.usedLetters = updatedUsedLetters;
    room.phase = 'PLAYING';
    room.lockedAnswers = null;
    room.stoppedByPlayerId = null;
    room.stoppedByName = null;
    room.correction = null;
    room.drafts.clear();
    for (const p of room.players.values()) {
      room.drafts.set(p.id, {});
      p.hasDraftAnswer = false;
      p.filledCount = 0;
    }
    room.stateVersion += 1;

    if (reshuffled) {
      this.broadcastNotification(
        room,
        'Todas las letras disponibles han salido. Se ha barajado el abecedario de nuevo.',
        'info'
      );
    }
    this.broadcastState(room);
  }

  private handleConnection(ws: WebSocket): void {
    this.connections.set(ws, { ws, playerId: null, roomCode: null });

    ws.on('message', (data) => {
      let msg: AltoClientMessage;
      try {
        msg = JSON.parse(data.toString()) as AltoClientMessage;
      } catch {
        this.send(ws, { type: 'ERROR', code: 'BAD_JSON', message: 'Mensaje inválido.' });
        return;
      }
      void this.handleMessage(ws, msg);
    });

    ws.on('close', () => this.handleDisconnect(ws));
    ws.on('error', () => this.handleDisconnect(ws));
  }

  private handleDisconnect(ws: WebSocket): void {
    const conn = this.connections.get(ws);
    if (!conn) return;
    this.connections.delete(ws);
    if (!conn.roomCode || !conn.playerId) return;

    const room = this.rooms.get(conn.roomCode);
    if (!room) return;
    const player = room.players.get(conn.playerId);
    if (!player) return;

    // Only mark disconnected if no other active socket belongs to this player
    const stillConnected = Array.from(this.connections.values()).some(
      (c) => c.roomCode === conn.roomCode && c.playerId === conn.playerId
    );
    if (!stillConnected) {
      player.isConnected = false;
      room.stateVersion += 1;
      // Preserve player membership, drafts, and scores so reconnection is seamless
      if (player.isHost) {
        this.scheduleHostTransfer(room);
      }
      const anyConnected = Array.from(room.players.values()).some((p) => p.isConnected);
      if (!anyConnected) {
        this.scheduleEmptyRoomCleanup(room);
      }
      // If there are open challenges, check if disconnection allows remaining voters to clinch
      if (room.phase === 'CORRECTION' && room.correction) {
        this.checkAutoResolveOpenChallenges(room);
      }
      this.broadcastState(room);
    }
  }

  private async handleMessage(ws: WebSocket, msg: AltoClientMessage): Promise<void> {
    if (msg.type === 'PING') {
      this.send(ws, { type: 'PONG', ts: msg.ts, serverTime: Date.now() });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      this.handleJoinRoom(ws, msg);
      return;
    }

    const conn = this.connections.get(ws);
    if (!conn || !conn.roomCode || !conn.playerId) {
      this.send(ws, { type: 'ERROR', code: 'NOT_IN_ROOM', message: 'No estás unido a ninguna sala.' });
      return;
    }
    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.send(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'La sala ya no existe.' });
      return;
    }
    const player = room.players.get(conn.playerId);
    if (!player) {
      this.send(ws, { type: 'ERROR', code: 'PLAYER_NOT_FOUND', message: 'Jugador no encontrado.' });
      return;
    }

    switch (msg.type) {
      case 'UPDATE_CONFIG':
        this.handleUpdateConfig(ws, room, player, msg);
        break;
      case 'START_GAME':
        this.handleStartGame(ws, room, player, msg);
        break;
      case 'UPDATE_DRAFT':
        this.handleUpdateDraft(ws, room, player, msg);
        break;
      case 'PRESS_STOP':
        await this.handlePressStop(ws, room, player, msg);
        break;
      case 'START_CHALLENGE':
        this.handleStartChallenge(ws, room, player, msg);
        break;
      case 'CAST_VOTE':
        this.handleCastVote(ws, room, player, msg);
        break;
      case 'HOST_RESOLVE_CELL':
        this.handleHostResolveCell(ws, room, player, msg);
        break;
      case 'NEXT_ROUND':
        this.handleNextRound(ws, room, player, msg);
        break;
      case 'END_MATCH':
        this.handleEndMatch(ws, room, player, msg);
        break;
      case 'RESTART_MATCH':
        this.handleRestartMatch(ws, room, player, msg);
        break;
      case 'RETURN_TO_LOBBY':
        this.handleReturnToLobby(ws, room, player, msg);
        break;
      case 'LEAVE_ROOM':
        this.handleLeaveRoom(ws, conn, room, player);
        break;
    }
  }

  private handleJoinRoom(
    ws: WebSocket,
    msg: Extract<AltoClientMessage, { type: 'JOIN_ROOM' }>
  ): void {
    const code = String(msg.code || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.send(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'No se ha encontrado esa sala.' });
      return;
    }
    const pPayload = msg.player;
    const playerId = String(pPayload?.id || '').trim();
    if (!playerId) {
      this.send(ws, { type: 'ERROR', code: 'INVALID_PLAYER', message: 'Identificador de jugador inválido.' });
      return;
    }

    const existing = room.players.get(playerId);
    if (existing) {
      if (!roomSessionStore.verifyToken(code, playerId, msg.reconnectToken, true)) {
        this.send(ws, { type: 'ERROR', code: 'INVALID_TOKEN', message: 'No se pudo verificar tu sesión.' });
        return;
      }
      // Close any stale socket belonging to this same player id
      for (const [oldWs, c] of this.connections.entries()) {
        if (oldWs !== ws && c.roomCode === code && c.playerId === playerId) {
          c.roomCode = null;
          c.playerId = null;
          try { oldWs.close(); } catch { /* ignore */ }
        }
      }
      existing.isConnected = true;
      if (pPayload.name) existing.name = this.sanitizeName(pPayload.name, existing.name);
      if (existing.isHost) this.cancelHostTransfer(room);
      this.cancelEmptyRoomCleanup(room);
    } else {
      if (room.phase !== 'LOBBY') {
        this.send(ws, { type: 'ERROR', code: 'MATCH_IN_PROGRESS', message: 'La partida ya ha empezado.' });
        return;
      }
      if (room.players.size >= ALTO_MAX_PLAYERS) {
        this.send(ws, {
          type: 'ERROR',
          code: 'ROOM_FULL',
          message: `La sala está completa (máximo ${ALTO_MAX_PLAYERS} jugadores).`,
        });
        return;
      }
      const newPlayer: AltoPlayer = {
        id: playerId,
        name: this.sanitizeName(pPayload.name, `Jugador ${room.players.size + 1}`),
        avatar: pPayload.avatar || '✏️',
        color: pPayload.color || PLAYER_COLORS[room.players.size % PLAYER_COLORS.length],
        score: 0,
        uniqueCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
        blankCount: 0,
        roundsWon: 0,
        stopsTriggered: 0,
        isHost: false,
        isConnected: true,
        hasDraftAnswer: false,
        filledCount: 0,
      };
      room.players.set(playerId, newPlayer);
      room.drafts.set(playerId, {});
      this.cancelEmptyRoomCleanup(room);
    }

    const conn = this.connections.get(ws);
    if (conn) {
      conn.roomCode = code;
      conn.playerId = playerId;
    }

    const reconnectToken = roomSessionStore.issueToken(code, playerId);
    room.stateVersion += 1;
    this.send(ws, {
      type: 'STATE_SYNC',
      state: this.buildStateForPlayer(room, playerId),
      reconnectToken,
    });
    this.broadcastState(room);
  }

  private handleUpdateConfig(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'UPDATE_CONFIG' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede cambiar la configuración.' });
      return;
    }
    if (room.phase !== 'LOBBY') return;
    if (!this.recordRequestId(room, msg.requestId)) return;
    room.config = this.normalizeConfig(room.config, msg.config);
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleStartGame(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'START_GAME' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede iniciar la partida.' });
      return;
    }
    if (room.phase !== 'LOBBY') return;
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (room.players.size < ALTO_MIN_PLAYERS) {
      this.send(ws, {
        type: 'ERROR',
        code: 'MIN_PLAYERS',
        message: `Se necesitan al menos ${ALTO_MIN_PLAYERS} jugadores para empezar.`,
      });
      return;
    }

    room.categories = selectMatchCategories(this.recentCategorySignatures, () => this.secureRng());
    this.recordCategoryCombo(buildCategoriesSignature(room.categories));
    room.currentRound = 0;
    room.usedLetters = [];
    room.roundHistory = [];
    room.finalStandings = null;
    for (const p of room.players.values()) {
      p.score = 0;
      p.uniqueCount = 0;
      p.duplicateCount = 0;
      p.invalidCount = 0;
      p.blankCount = 0;
      p.roundsWon = 0;
      p.stopsTriggered = 0;
    }

    this.startNewRound(room);
  }

  private handleUpdateDraft(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'UPDATE_DRAFT' }>
  ): void {
    // Strictly reject edits outside PLAYING or for stale rounds
    if (room.phase !== 'PLAYING' || msg.roundNumber !== room.currentRound) return;

    const validCatIds = new Set(room.categories.map((c) => c.id));
    const currentDraft = room.drafts.get(player.id) || {};
    const incoming = msg.answers && typeof msg.answers === 'object' ? msg.answers : {};

    for (const [catId, val] of Object.entries(incoming)) {
      if (!validCatIds.has(catId)) continue;
      currentDraft[catId] = this.sanitizeAnswer(typeof val === 'string' ? val : '');
    }
    room.drafts.set(player.id, currentDraft);

    const filledCount = Object.values(currentDraft).filter((v) => v.trim().length > 0).length;
    player.filledCount = filledCount;
    player.hasDraftAnswer = filledCount > 0;

    this.send(ws, {
      type: 'DRAFT_ACK',
      roundNumber: room.currentRound,
      savedCount: filledCount,
      serverTime: Date.now(),
    });
  }

  private async handlePressStop(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'PRESS_STOP' }>
  ): Promise<void> {
    // Atomic server-authoritative guard: first valid stop strictly wins!
    if (room.phase !== 'PLAYING' || room.stoppedByPlayerId || msg.roundNumber !== room.currentRound) {
      this.send(ws, {
        type: 'ERROR',
        code: 'STOP_ALREADY_CALLED',
        message: 'La ronda ya se ha detenido.',
      });
      return;
    }
    if (!this.recordRequestId(room, msg.requestId)) return;

    // Merge optional final inline snapshot strictly for the stopper (so fast typers don't lose last word)
    const validCatIds = new Set(room.categories.map((c) => c.id));
    const stopperDraft = { ...(room.drafts.get(player.id) || {}) };
    if (msg.answersSnapshot && typeof msg.answersSnapshot === 'object') {
      for (const [catId, val] of Object.entries(msg.answersSnapshot)) {
        if (!validCatIds.has(catId)) continue;
        stopperDraft[catId] = this.sanitizeAnswer(typeof val === 'string' ? val : '');
      }
    }

    const stopperFilled = Object.values(stopperDraft).filter((v) => v.trim().length > 0).length;
    if (stopperFilled < 1) {
      this.send(ws, {
        type: 'ERROR',
        code: 'EMPTY_STOP',
        message: 'Escribe al menos una respuesta antes de pulsar ¡ALTO EL LÁPIZ!',
      });
      return;
    }

    // Lock synchronously BEFORE any async validation call!
    room.drafts.set(player.id, stopperDraft);
    player.filledCount = stopperFilled;
    player.hasDraftAnswer = true;
    player.stopsTriggered += 1;

    room.phase = 'CHECKING';
    room.stoppedByPlayerId = player.id;
    room.stoppedByName = player.name;
    const stoppedAt = Date.now();
    const roundNumber = room.currentRound;
    const letter = room.currentLetter || 'A';

    const snapshot: Record<string, Record<string, string>> = {};
    for (const pid of room.players.keys()) {
      const pDraft = room.drafts.get(pid) || {};
      snapshot[pid] = {};
      for (const cat of room.categories) {
        snapshot[pid][cat.id] = this.sanitizeAnswer(pDraft[cat.id]);
      }
    }
    room.lockedAnswers = snapshot;
    room.stateVersion += 1;

    this.broadcastRaw(room, {
      type: 'ROUND_STOPPED',
      roundNumber,
      stoppedByPlayerId: player.id,
      stoppedByName: player.name,
      serverTime: stoppedAt,
    });
    this.broadcastState(room);

    // Run bounded hybrid validation (local lexicon + optional Spanish dict + bounded Wikidata)
    const playerIds = Array.from(room.players.keys());
    const { results, timedOut } = await validateRoundBatch(
      room.categories,
      playerIds,
      snapshot,
      letter,
      {
        spanishDict: this.spanishDict,
        enableExternalLookup: this.enableExternalLookup,
        globalDeadlineMs: this.validationDeadlineMs,
      }
    );

    // Guard against room being restarted/returned to lobby while validation ran
    if (room.phase !== 'CHECKING' || room.currentRound !== roundNumber) return;

    const rawCells: Record<string, Record<string, AltoAnswerEvaluation>> = {};
    for (const cat of room.categories) {
      rawCells[cat.id] = {};
      for (const pid of playerIds) {
        const rawText = snapshot[pid]?.[cat.id] || '';
        if (!rawText.trim()) {
          rawCells[cat.id][pid] = {
            playerId: pid,
            categoryId: cat.id,
            rawText: '',
            normalizedText: '',
            canonicalKey: '',
            status: 'BLANK',
            autoStatus: 'BLANK',
            points: 0,
            reason: 'En blanco',
            validationSource: 'LOCAL',
            duplicateGroupSize: 0,
            overriddenBy: null,
          };
          continue;
        }
        const v = results[cat.id]?.[pid];
        const initialStatus =
          v?.isValid === true
            ? 'VALID_UNIQUE'
            : v?.isValid === false
            ? 'INVALID'
            : 'NEEDS_REVIEW';

        rawCells[cat.id][pid] = {
          playerId: pid,
          categoryId: cat.id,
          rawText,
          normalizedText: v?.normalizedText || rawText.toLowerCase(),
          canonicalKey: v?.canonicalKey || rawText.toLowerCase(),
          status: initialStatus,
          autoStatus: initialStatus,
          points: 0,
          reason: v?.reason || 'Por revisar entre todos',
          validationSource: v?.validationSource || 'LOCAL',
          duplicateGroupSize: 0,
          overriddenBy: null,
        };
      }
    }

    const recalc = recalculateRoundScores(
      room.categories.map((c) => c.id),
      playerIds,
      rawCells
    );

    room.correction = {
      roundNumber,
      letter,
      stoppedByPlayerId: player.id,
      stoppedByName: player.name,
      stoppedAt,
      checkingTimedOut: timedOut,
      cells: recalc.cells,
      roundTotals: recalc.roundTotals,
      roundWinnerIds: recalc.roundWinnerIds,
      challenges: [],
      pendingReviewCount: recalc.pendingReviewCount,
    };

    room.phase = 'CORRECTION';
    room.stateVersion += 1;
    this.syncCumulativePlayerStats(room);
    this.broadcastState(room);
  }

  private handleStartChallenge(
    ws: WebSocket,
    room: InternalRoom,
    challenger: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'START_CHALLENGE' }>
  ): void {
    if (room.phase !== 'CORRECTION' || !room.correction) return;
    if (msg.roundNumber !== room.correction.roundNumber) return;
    if (!this.recordRequestId(room, msg.requestId)) return;

    const corr = room.correction;
    const cell = corr.cells[msg.categoryId]?.[msg.targetPlayerId];
    if (!cell || !cell.rawText.trim()) {
      this.send(ws, { type: 'ERROR', code: 'CANNOT_CHALLENGE', message: 'No se puede impugnar una respuesta en blanco.' });
      return;
    }

    // One active challenge per answer cell
    const alreadyOpen = corr.challenges.some(
      (c) =>
        c.status === 'OPEN' &&
        c.categoryId === msg.categoryId &&
        c.targetPlayerId === msg.targetPlayerId
    );
    if (alreadyOpen) {
      this.send(ws, { type: 'ERROR', code: 'CHALLENGE_EXISTS', message: 'Ya hay una votación abierta para esa respuesta.' });
      return;
    }

    const targetPlayer = room.players.get(msg.targetPlayerId);
    const category = room.categories.find((c) => c.id === msg.categoryId);
    if (!targetPlayer || !category) return;

    // Exclude answer author from voting
    const eligibleVoterIds = Array.from(room.players.values())
      .filter((p) => p.id !== msg.targetPlayerId && p.isConnected)
      .map((p) => p.id);

    // Edge case: 2-player game where author is the only connected player? Fallback to any non-author in room
    const finalEligible =
      eligibleVoterIds.length > 0
        ? eligibleVoterIds
        : Array.from(room.players.keys()).filter((id) => id !== msg.targetPlayerId);

    if (finalEligible.length === 0) {
      this.send(ws, { type: 'ERROR', code: 'NO_VOTERS', message: 'No hay suficientes jugadores para votar.' });
      return;
    }

    const challenge: AltoChallenge = {
      id: this.nextId('chl'),
      roundNumber: corr.roundNumber,
      categoryId: msg.categoryId,
      targetPlayerId: msg.targetPlayerId,
      challengerPlayerId: challenger.id,
      challengerName: challenger.name,
      targetPlayerName: targetPlayer.name,
      categoryLabel: category.label,
      answerText: cell.rawText,
      reason: this.sanitizeAnswer(msg.reason),
      eligibleVoterIds: finalEligible,
      votes: {},
      status: 'OPEN',
      createdAt: Date.now(),
    };

    corr.challenges.push(challenge);
    room.stateVersion += 1;
    this.broadcastRaw(room, { type: 'CHALLENGE_UPDATED', challenge, serverTime: Date.now() });
    this.broadcastNotification(
      room,
      `${challenger.name} pide votar «${cell.rawText}» (${category.label}) de ${targetPlayer.name}.`,
      'warning'
    );
    this.broadcastState(room);
  }

  private handleCastVote(
    ws: WebSocket,
    room: InternalRoom,
    voter: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'CAST_VOTE' }>
  ): void {
    if (room.phase !== 'CORRECTION' || !room.correction) return;
    if (!this.recordRequestId(room, msg.requestId)) return;

    const challenge = room.correction.challenges.find((c) => c.id === msg.challengeId);
    if (!challenge || challenge.status !== 'OPEN') return;

    if (voter.id === challenge.targetPlayerId) {
      this.send(ws, { type: 'ERROR', code: 'AUTHOR_CANNOT_VOTE', message: 'El autor de la respuesta no puede votar.' });
      return;
    }
    if (!challenge.eligibleVoterIds.includes(voter.id)) {
      this.send(ws, { type: 'ERROR', code: 'NOT_ELIGIBLE', message: 'No puedes votar en esta impugnación.' });
      return;
    }
    if (challenge.votes[voter.id]) {
      this.send(ws, { type: 'ERROR', code: 'DUPLICATE_VOTE', message: 'Ya has emitido tu voto.' });
      return;
    }
    if (msg.verdict !== 'VALID' && msg.verdict !== 'INVALID') return;

    challenge.votes[voter.id] = msg.verdict;
    this.tryResolveChallenge(room, challenge);
    room.stateVersion += 1;
    this.broadcastRaw(room, { type: 'CHALLENGE_UPDATED', challenge, serverTime: Date.now() });
    this.broadcastState(room);
  }

  private checkAutoResolveOpenChallenges(room: InternalRoom): void {
    if (!room.correction) return;
    for (const c of room.correction.challenges) {
      if (c.status === 'OPEN') {
        this.tryResolveChallenge(room, c);
      }
    }
  }

  private tryResolveChallenge(room: InternalRoom, challenge: AltoChallenge): void {
    const corr = room.correction;
    if (!corr || challenge.status !== 'OPEN') return;

    const activeEligible = challenge.eligibleVoterIds.filter((id) => {
      const p = room.players.get(id);
      return Boolean(p && (p.isConnected || challenge.votes[id]));
    });

    const totalEligible = Math.max(1, activeEligible.length);
    let validVotes = 0;
    let invalidVotes = 0;
    for (const id of activeEligible) {
      const v = challenge.votes[id];
      if (v === 'VALID') validVotes += 1;
      else if (v === 'INVALID') invalidVotes += 1;
    }

    const castCount = validVotes + invalidVotes;
    const remaining = totalEligible - castCount;

    let finalDecision: 'VALID' | 'INVALID' | 'TIE' | null = null;
    if (validVotes > invalidVotes + remaining) finalDecision = 'VALID';
    else if (invalidVotes > validVotes + remaining) finalDecision = 'INVALID';
    else if (castCount >= totalEligible) {
      if (validVotes > invalidVotes) finalDecision = 'VALID';
      else if (invalidVotes > validVotes) finalDecision = 'INVALID';
      else finalDecision = 'TIE';
    }

    if (!finalDecision) return;

    const cell = corr.cells[challenge.categoryId]?.[challenge.targetPlayerId];
    if (!cell) return;

    if (finalDecision === 'VALID') {
      cell.status = 'VALID_UNIQUE';
      cell.reason = `Aprobada por votación (${validVotes}-${invalidVotes})`;
      cell.validationSource = 'CHALLENGE';
      cell.overriddenBy = 'CHALLENGE';
      challenge.status = 'RESOLVED_VALID';
      challenge.resolutionNote = `Aprobada (${validVotes}–${invalidVotes}).`;
    } else if (finalDecision === 'INVALID') {
      cell.status = 'INVALID';
      cell.reason = `Invalidada por votación (${invalidVotes}-${validVotes})`;
      cell.validationSource = 'CHALLENGE';
      cell.overriddenBy = 'CHALLENGE';
      challenge.status = 'RESOLVED_INVALID';
      challenge.resolutionNote = `Invalidada (${invalidVotes}–${validVotes}).`;
    } else {
      // Tie preserves original automatic validation verdict!
      if (cell.autoStatus === 'NEEDS_REVIEW') {
        // Leave cell marked NEEDS_REVIEW so host can make the final tie-break
        challenge.status = 'RESOLVED_TIE_KEEP';
        challenge.resolutionNote = `Empate (${validVotes}–${invalidVotes}). El anfitrión decide.`;
      } else {
        cell.status = cell.autoStatus;
        cell.reason = `Empate (${validVotes}-${invalidVotes}): se mantiene resultado automático`;
        challenge.status = 'RESOLVED_TIE_KEEP';
        challenge.resolutionNote = `Empate (${validVotes}–${invalidVotes}): se mantiene veredicto automático.`;
      }
    }

    challenge.resolvedAt = Date.now();
    this.recomputeCorrectionState(room);
    this.broadcastNotification(
      room,
      `«${challenge.answerText}»: ${challenge.resolutionNote}`,
      finalDecision === 'INVALID' ? 'warning' : 'success'
    );
  }

  private handleHostResolveCell(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'HOST_RESOLVE_CELL' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede resolver empates o dudas.' });
      return;
    }
    if (room.phase !== 'CORRECTION' || !room.correction) return;
    if (msg.roundNumber !== room.correction.roundNumber) return;
    if (!this.recordRequestId(room, msg.requestId)) return;

    const corr = room.correction;
    const cell = corr.cells[msg.categoryId]?.[msg.targetPlayerId];
    if (!cell || !cell.rawText.trim()) return;

    cell.status = msg.verdict === 'VALID' ? 'VALID_UNIQUE' : 'INVALID';
    cell.reason = msg.verdict === 'VALID' ? 'Validada por anfitrión' : 'Invalidada por anfitrión';
    cell.validationSource = 'HOST';
    cell.overriddenBy = 'HOST';

    // Close any matching open challenge cleanly
    for (const c of corr.challenges) {
      if (
        c.status === 'OPEN' &&
        c.categoryId === msg.categoryId &&
        c.targetPlayerId === msg.targetPlayerId
      ) {
        c.status = 'RESOLVED_HOST';
        c.resolutionNote =
          msg.verdict === 'VALID' ? 'Aprobada por el anfitrión.' : 'Invalidada por el anfitrión.';
        c.resolvedAt = Date.now();
      }
    }

    this.recomputeCorrectionState(room);
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private recomputeCorrectionState(room: InternalRoom): void {
    const corr = room.correction;
    if (!corr) return;
    const recalc = recalculateRoundScores(
      room.categories.map((c) => c.id),
      Array.from(room.players.keys()),
      corr.cells
    );
    corr.cells = recalc.cells;
    corr.roundTotals = recalc.roundTotals;
    corr.roundWinnerIds = recalc.roundWinnerIds;
    corr.pendingReviewCount = recalc.pendingReviewCount;
    this.syncCumulativePlayerStats(room);
  }

  private handleNextRound(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'NEXT_ROUND' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede pasar a la siguiente ronda.' });
      return;
    }
    if (room.phase !== 'CORRECTION' || !room.correction) return;
    if (!this.recordRequestId(room, msg.requestId)) return;

    const openChallenges = room.correction.challenges.filter((c) => c.status === 'OPEN');
    if (openChallenges.length > 0) {
      this.send(ws, {
        type: 'ERROR',
        code: 'OPEN_CHALLENGES',
        message: 'Termina todas las votaciones pendientes antes de continuar.',
      });
      return;
    }

    this.commitCurrentRoundToHistory(room);

    // Check if fixed match reached configured round total
    if (
      room.config.roundMode === 'FIXED' &&
      room.currentRound >= room.config.totalRounds
    ) {
      room.finalStandings = this.buildFinalStandings(room, false);
      room.phase = 'FINISHED';
      room.stateVersion += 1;
      this.broadcastState(room);
      return;
    }

    this.startNewRound(room);
  }

  private handleEndMatch(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'END_MATCH' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede terminar la partida.' });
      return;
    }
    if (room.phase === 'LOBBY' || room.phase === 'FINISHED') return;
    if (!this.recordRequestId(room, msg.requestId)) return;

    if (room.phase === 'CORRECTION' && room.correction) {
      this.commitCurrentRoundToHistory(room);
    }
    room.finalStandings = this.buildFinalStandings(
      room,
      room.config.roundMode === 'FIXED' && room.currentRound < room.config.totalRounds
    );
    room.phase = 'FINISHED';
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleRestartMatch(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'RESTART_MATCH' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede reiniciar la partida.' });
      return;
    }
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (room.players.size < ALTO_MIN_PLAYERS) {
      this.send(ws, {
        type: 'ERROR',
        code: 'MIN_PLAYERS',
        message: `Se necesitan al menos ${ALTO_MIN_PLAYERS} jugadores.`,
      });
      return;
    }

    room.categories = selectMatchCategories(this.recentCategorySignatures, () => this.secureRng());
    this.recordCategoryCombo(buildCategoriesSignature(room.categories));
    room.currentRound = 0;
    room.usedLetters = [];
    room.roundHistory = [];
    room.finalStandings = null;
    for (const p of room.players.values()) {
      p.score = 0;
      p.uniqueCount = 0;
      p.duplicateCount = 0;
      p.invalidCount = 0;
      p.blankCount = 0;
      p.roundsWon = 0;
      p.stopsTriggered = 0;
    }
    this.startNewRound(room);
  }

  private handleReturnToLobby(
    ws: WebSocket,
    room: InternalRoom,
    player: AltoPlayer,
    msg: Extract<AltoClientMessage, { type: 'RETURN_TO_LOBBY' }>
  ): void {
    if (!player.isHost) {
      this.send(ws, { type: 'ERROR', code: 'FORBIDDEN', message: 'Solo el anfitrión puede volver a la sala.' });
      return;
    }
    if (!this.recordRequestId(room, msg.requestId)) return;

    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.currentLetter = null;
    room.usedLetters = [];
    room.lockedAnswers = null;
    room.stoppedByPlayerId = null;
    room.stoppedByName = null;
    room.correction = null;
    room.roundHistory = [];
    room.finalStandings = null;
    room.drafts.clear();
    for (const p of room.players.values()) {
      room.drafts.set(p.id, {});
      p.score = 0;
      p.uniqueCount = 0;
      p.duplicateCount = 0;
      p.invalidCount = 0;
      p.blankCount = 0;
      p.roundsWon = 0;
      p.stopsTriggered = 0;
      p.hasDraftAnswer = false;
      p.filledCount = 0;
    }
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleLeaveRoom(
    ws: WebSocket,
    conn: ClientConn,
    room: InternalRoom,
    player: AltoPlayer
  ): void {
    conn.roomCode = null;
    conn.playerId = null;

    if (room.phase === 'LOBBY') {
      room.players.delete(player.id);
      room.drafts.delete(player.id);
      roomSessionStore.revokePlayer(room.code, player.id);
      if (player.isHost) {
        const nextHost = Array.from(room.players.values())[0];
        if (nextHost) {
          nextHost.isHost = true;
          room.hostId = nextHost.id;
        }
      }
      if (room.players.size === 0) {
        if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
        if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
        this.rooms.delete(room.code);
        roomRegistry.unregister(room.code);
        roomSessionStore.clearRoom(room.code);
        return;
      }
    } else {
      // Mid-match leave marks player disconnected without destroying the match
      player.isConnected = false;
      if (player.isHost) this.scheduleHostTransfer(room);
      if (room.phase === 'CORRECTION') this.checkAutoResolveOpenChallenges(room);
    }

    room.stateVersion += 1;
    this.broadcastState(room);
    try { ws.close(); } catch { /* ignore */ }
  }
}
