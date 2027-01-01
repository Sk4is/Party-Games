import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  QD_BASE_POINTS,
  QD_BUTTON_LABELS,
  QD_CATEGORY_MAP,
  QD_DEFAULT_CONFIG,
  QD_GAME_TYPE,
  QD_MAX_CUSTOM_QUESTIONS,
  QD_MAX_CUSTOM_TIME,
  QD_MAX_PLAYERS,
  QD_MAX_SPEED_BONUS,
  QD_MIN_CUSTOM_QUESTIONS,
  QD_MIN_CUSTOM_TIME,
  QD_MIN_PLAYERS,
  type QdClientMessage,
  type QdConfig,
  type QdDifficultyConfig,
  type QdFinalPlayerStat,
  type QdFinalStandings,
  type QdPlayer,
  type QdPlayerPayload,
  type QdPlayerRevealResult,
  type QdPoolInfo,
  type QdQuestion,
  type QdQuestionPublic,
  type QdQuestionTypeConfig,
  type QdRevealPublic,
  type QdRoomState,
  type QdServerMessage,
} from '../src/types/queDirias';
import { QD_ALL_QUESTIONS } from '../src/data/queDirias/index';
import { computeQdPoolInfo, selectQdMatchQuestions } from '../src/data/queDirias/selector';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';

const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 500;
const VALID_DIFFICULTIES = new Set<QdDifficultyConfig>(['easy', 'normal', 'hard', 'mixed']);
const VALID_TYPES = new Set<QdQuestionTypeConfig>(['mixed', 'yes_no', 'higher_lower']);

const PLAYER_COLORS = [
  '#a855f7', '#22d3ee', '#ec4899', '#34d399', '#f59e0b',
  '#818cf8', '#fb7185', '#2dd4bf', '#c084fc', '#fb923c',
];

interface RoundSubmission {
  optionIndex: 0 | 1;
  submittedAt: number;
  responseTimeMs: number;
}

interface InternalRoom {
  code: string;
  hostId: string;
  phase: QdRoomState['phase'];
  stateVersion: number;
  config: QdConfig;
  poolInfo: QdPoolInfo;
  players: Map<string, QdPlayer>;
  reconnectTokens: Map<string, string>;
  matchQuestions: QdQuestion[];
  currentRound: number;
  currentQuestion: QdQuestion | null;
  questionStartedAt: number | null;
  questionDeadlineAt: number | null;
  questionDurationMs: number;
  roundSubmissions: Map<string, RoundSubmission>;
  roundScored: boolean;
  reveal: QdRevealPublic | null;
  finalStandings: QdFinalStandings | null;
  questionTimer: NodeJS.Timeout | null;
  hostTransferTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  processedRequestIds: string[];
  processedRequestSet: Set<string>;
}

interface ClientConn {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
}

export interface QueDiriasServerOptions {
  questions?: QdQuestion[];
  recentMax?: number;
  persistRecent?: boolean;
}

export class QueDiriasServer {
  private static readonly RECENT_NS = 'que-dirias-recent-questions';

  public readonly wss: WebSocketServer;
  private rooms = new Map<string, InternalRoom>();
  private connections = new Map<WebSocket, ClientConn>();
  private questionBank: QdQuestion[];
  private recentQuestionIds: string[] = [];
  private recentMax: number;
  private persistRecent: boolean;
  private seq = 0;

  constructor(options: QueDiriasServerOptions = {}) {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
    this.questionBank = options.questions ?? QD_ALL_QUESTIONS;
    this.recentMax = options.recentMax ?? 240;
    this.persistRecent = options.persistRecent ?? options.questions === undefined;
    if (this.persistRecent) {
      this.loadRecentQuestions();
    }
  }

  private secureRng(): number {
    return crypto.randomInt(0, 0x1_0000_0000) / 0x1_0000_0000;
  }

  private loadRecentQuestions(): void {
    const saved = roomSessionStore.loadSnapshot<{ ids?: string[] }>(QueDiriasServer.RECENT_NS);
    if (saved && Array.isArray(saved.ids)) {
      this.recentQuestionIds = saved.ids
        .filter((s): s is string => typeof s === 'string' && s.length > 0)
        .slice(-this.recentMax);
    }
  }

  private recordRecentQuestions(ids: string[]): void {
    if (ids.length === 0) return;
    const incoming = new Set(ids);
    this.recentQuestionIds = [
      ...this.recentQuestionIds.filter((id) => !incoming.has(id)),
      ...ids,
    ].slice(-this.recentMax);
    if (this.persistRecent) {
      roomSessionStore.saveSnapshot(QueDiriasServer.RECENT_NS, {
        ids: this.recentQuestionIds,
        updatedAt: Date.now(),
      });
    }
  }

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${Date.now()}_${this.seq}`;
  }

  private sanitizeName(raw: string | undefined, fallback: string): string {
    const clean = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 22);
    return clean || fallback;
  }

  private sanitizeAvatar(raw: string | undefined): string {
    const clean = String(raw ?? '').trim().slice(0, 4);
    return clean || '⚡';
  }

  private sanitizeColor(raw: string | undefined, index: number): string {
    const candidate = String(raw ?? '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(candidate)) return candidate;
    return PLAYER_COLORS[index % PLAYER_COLORS.length];
  }

  private normalizeConfig(base: QdConfig, patch?: Partial<QdConfig>): QdConfig {
    if (!patch) return { ...base };
    const rawQ = Number(patch.totalQuestions ?? base.totalQuestions);
    const totalQuestions = Number.isFinite(rawQ)
      ? Math.max(QD_MIN_CUSTOM_QUESTIONS, Math.min(QD_MAX_CUSTOM_QUESTIONS, Math.floor(rawQ)))
      : base.totalQuestions;

    const rawT = Number(patch.timePerQuestionSec ?? base.timePerQuestionSec);
    const timePerQuestionSec = Number.isFinite(rawT)
      ? Math.max(QD_MIN_CUSTOM_TIME, Math.min(QD_MAX_CUSTOM_TIME, Math.floor(rawT)))
      : base.timePerQuestionSec;

    const difficulty: QdDifficultyConfig =
      patch.difficulty && VALID_DIFFICULTIES.has(patch.difficulty) ? patch.difficulty : base.difficulty;

    const questionType: QdQuestionTypeConfig =
      patch.questionType && VALID_TYPES.has(patch.questionType) ? patch.questionType : base.questionType;

    return { totalQuestions, timePerQuestionSec, difficulty, questionType };
  }

  private toPublicQuestion(q: QdQuestion): QdQuestionPublic {
    const cat = QD_CATEGORY_MAP.get(q.category);
    return {
      id: q.id,
      question: q.question,
      type: q.type,
      options: [...QD_BUTTON_LABELS[q.type]] as [string, string],
      category: q.category,
      categoryLabel: cat ? cat.label : q.category,
      difficulty: q.difficulty,
    };
  }

  private computeRanks(players: QdPlayer[]): Map<string, number> {
    const sorted = [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const avgA = a.answeredCount > 0 ? a.totalResponseTimeMs / a.answeredCount : Number.POSITIVE_INFINITY;
      const avgB = b.answeredCount > 0 ? b.totalResponseTimeMs / b.answeredCount : Number.POSITIVE_INFINITY;
      if (avgA !== avgB) return avgA - avgB;
      return a.name.localeCompare(b.name, 'es');
    });

    const ranks = new Map<string, number>();
    let currentRank = 1;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        // Competition ranking: players tied on score share the same rank
        if (curr.score < prev.score) {
          currentRank = i + 1;
        }
      }
      ranks.set(sorted[i].id, currentRank);
    }
    return ranks;
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }
  }

  private clearAllTimers(room: InternalRoom): void {
    this.clearRoomTimers(room);
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private markRequestProcessed(room: InternalRoom, requestId?: string): boolean {
    if (!requestId) return true;
    const clean = String(requestId).slice(0, 80);
    if (room.processedRequestSet.has(clean)) return false;
    room.processedRequestSet.add(clean);
    room.processedRequestIds.push(clean);
    if (room.processedRequestIds.length > MAX_PROCESSED_REQUEST_IDS) {
      const removed = room.processedRequestIds.shift();
      if (removed) room.processedRequestSet.delete(removed);
    }
    return true;
  }

  public getRoomInfo(code: string) {
    const room = this.rooms.get((code || '').toUpperCase().trim());
    if (!room) return null;
    return {
      code: room.code,
      roomCode: room.code,
      roomId: room.code,
      gameType: QD_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      totalPlayers: room.players.size,
      maxPlayers: QD_MAX_PLAYERS,
      isFull: room.players.size >= QD_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
    };
  }

  public createRoomDirect(hostPlayer: QdPlayerPayload, configPatch?: Partial<QdConfig>) {
    const code = roomRegistry.generateCode();
    const config = this.normalizeConfig(QD_DEFAULT_CONFIG, configPatch);
    const poolInfo = computeQdPoolInfo(this.questionBank, config);
    const hostId = String(hostPlayer.id || this.nextId('p'));

    const host: QdPlayer = {
      id: hostId,
      name: this.sanitizeName(hostPlayer.name, 'Anfitrión'),
      avatar: this.sanitizeAvatar(hostPlayer.avatar),
      color: this.sanitizeColor(hostPlayer.color, 0),
      score: 0,
      previousRank: 1,
      currentRank: 1,
      correctCount: 0,
      wrongCount: 0,
      unansweredCount: 0,
      totalResponseTimeMs: 0,
      answeredCount: 0,
      isHost: true,
      isConnected: false,
      hasSubmitted: false,
    };

    const room: InternalRoom = {
      code,
      hostId,
      phase: 'LOBBY',
      stateVersion: 1,
      config,
      poolInfo,
      players: new Map([[hostId, host]]),
      reconnectTokens: new Map([[hostId, crypto.randomBytes(16).toString('hex')]]),
      matchQuestions: [],
      currentRound: 0,
      currentQuestion: null,
      questionStartedAt: null,
      questionDeadlineAt: null,
      questionDurationMs: config.timePerQuestionSec * 1000,
      roundSubmissions: new Map(),
      roundScored: false,
      reveal: null,
      finalStandings: null,
      questionTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      processedRequestIds: [],
      processedRequestSet: new Set(),
    };

    this.rooms.set(code, room);
    roomRegistry.register(code, QD_GAME_TYPE, 'que-dirias');
    this.scheduleEmptyRoomCleanup(room);

    return {
      roomId: code,
      roomCode: code,
      code,
      gameType: QD_GAME_TYPE,
      hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: QD_MAX_PLAYERS,
      isFull: false,
    };
  }

  private scheduleEmptyRoomCleanup(room: InternalRoom): void {
    const anyConnected = Array.from(room.players.values()).some((p) => p.isConnected);
    if (anyConnected) {
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      return;
    }
    if (room.cleanupTimer) return;
    room.cleanupTimer = setTimeout(() => {
      const stillEmpty = Array.from(room.players.values()).every((p) => !p.isConnected);
      if (stillEmpty) {
        this.clearAllTimers(room);
        this.rooms.delete(room.code);
        roomRegistry.unregister(room.code);
      }
    }, EMPTY_ROOM_CLEANUP_MS);
  }

  private scheduleHostTransferIfNeeded(room: InternalRoom): void {
    const host = room.players.get(room.hostId);
    if (host?.isConnected) {
      if (room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
      return;
    }
    if (room.hostTransferTimer) return;
    room.hostTransferTimer = setTimeout(() => {
      room.hostTransferTimer = null;
      const currentHost = room.players.get(room.hostId);
      if (currentHost?.isConnected) return;
      const nextHost = Array.from(room.players.values()).find((p) => p.isConnected);
      if (!nextHost) return;
      if (currentHost) currentHost.isHost = false;
      nextHost.isHost = true;
      room.hostId = nextHost.id;
      room.stateVersion += 1;
      this.broadcastNotification(room, `${nextHost.name} es ahora el anfitrión.`, 'info');
      this.broadcastState(room);
    }, HOST_TRANSFER_GRACE_MS);
  }

  private send(ws: WebSocket, msg: QdServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private sendError(ws: WebSocket, code: string, message: string): void {
    this.send(ws, { type: 'ERROR', code, message });
  }

  private broadcastNotification(
    room: InternalRoom,
    text: string,
    variant: 'info' | 'warning' | 'success'
  ): void {
    const msg: QdServerMessage = {
      type: 'NOTIFICATION',
      id: this.nextId('notif'),
      text,
      variant,
    };
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) this.send(conn.ws, msg);
    }
  }

  private buildStateForPlayer(room: InternalRoom, playerId: string | null): QdRoomState {
    const playersArr = Array.from(room.players.values()).sort((a, b) => {
      if (room.phase === 'LOBBY') {
        if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
        return a.name.localeCompare(b.name, 'es');
      }
      if (a.currentRank !== b.currentRank) return a.currentRank - b.currentRank;
      return b.score - a.score;
    });

    const poolInfo = computeQdPoolInfo(this.questionBank, room.config);
    const canStart = room.players.size >= QD_MIN_PLAYERS && poolInfo.eligibleCount > 0;
    const startBlockedReason =
      poolInfo.eligibleCount === 0
        ? 'No hay preguntas disponibles para esta configuración.'
        : null;

    const mySub = playerId ? room.roundSubmissions.get(playerId) : undefined;
    const mySubmittedChoice =
      room.phase === 'QUESTION' && mySub ? mySub.optionIndex : null;

    return {
      code: room.code,
      gameType: QD_GAME_TYPE,
      phase: room.phase,
      stateVersion: room.stateVersion,
      hostId: room.hostId,
      config: { ...room.config },
      poolInfo,
      players: playersArr.map((p) => ({ ...p })),
      currentRound: room.currentRound,
      totalRounds: room.matchQuestions.length || poolInfo.actualCount,
      currentQuestion:
        room.phase === 'QUESTION' && room.currentQuestion
          ? this.toPublicQuestion(room.currentQuestion)
          : null,
      questionStartedAt: room.phase === 'QUESTION' ? room.questionStartedAt : null,
      questionDeadlineAt: room.phase === 'QUESTION' ? room.questionDeadlineAt : null,
      questionDurationMs: room.questionDurationMs,
      submittedCount: room.roundSubmissions.size,
      mySubmittedChoice,
      reveal: room.phase === 'REVEAL' ? room.reveal : null,
      finalStandings: room.phase === 'FINISHED' ? room.finalStandings : null,
      serverTime: Date.now(),
      canStart,
      startBlockedReason,
    };
  }

  private broadcastState(room: InternalRoom): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode !== room.code) continue;
      this.send(conn.ws, {
        type: 'STATE_SYNC',
        state: this.buildStateForPlayer(room, conn.playerId),
      });
    }
  }

  private handleConnection(ws: WebSocket): void {
    const conn: ClientConn = { ws, playerId: null, roomCode: null };
    this.connections.set(ws, conn);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as QdClientMessage;
        this.handleMessage(conn, msg);
      } catch {
        this.sendError(ws, 'BAD_JSON', 'Mensaje no válido.');
      }
    });

    ws.on('close', () => {
      this.connections.delete(ws);
      this.handleDisconnect(conn);
    });
  }

  private handleDisconnect(conn: ClientConn): void {
    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;
    // Check if another active socket belongs to this same player
    for (const other of this.connections.values()) {
      if (other.roomCode === conn.roomCode && other.playerId === conn.playerId) return;
    }
    const player = room.players.get(conn.playerId);
    if (!player) return;
    player.isConnected = false;
    room.stateVersion += 1;
    this.scheduleHostTransferIfNeeded(room);
    this.scheduleEmptyRoomCleanup(room);
    this.broadcastState(room);
  }

  private handleMessage(conn: ClientConn, msg: QdClientMessage): void {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'PING') {
      this.send(conn.ws, { type: 'PONG', ts: msg.ts, serverTime: Date.now() });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      this.handleJoin(conn, msg);
      return;
    }

    if (!conn.roomCode || !conn.playerId) {
      this.sendError(conn.ws, 'NOT_IN_ROOM', 'No estás conectado a ninguna sala.');
      return;
    }
    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.sendError(conn.ws, 'ROOM_NOT_FOUND', 'La sala ya no existe.');
      return;
    }

    switch (msg.type) {
      case 'UPDATE_CONFIG':
        this.handleUpdateConfig(room, conn, msg);
        break;
      case 'START_GAME':
        this.handleStartGame(room, conn, msg);
        break;
      case 'SUBMIT_ANSWER':
        this.handleSubmitAnswer(room, conn, msg);
        break;
      case 'NEXT_QUESTION':
        this.handleNextQuestion(room, conn, msg);
        break;
      case 'RESTART_MATCH':
        this.handleRestartMatch(room, conn, msg);
        break;
      case 'RETURN_TO_LOBBY':
        this.handleReturnToLobby(room, conn, msg);
        break;
      case 'LEAVE_ROOM':
        this.handleLeaveRoom(room, conn);
        break;
      default:
        break;
    }
  }

  private handleJoin(conn: ClientConn, msg: Extract<QdClientMessage, { type: 'JOIN_ROOM' }>): void {
    const code = (msg.code || '').toUpperCase().trim();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendError(conn.ws, 'ROOM_NOT_FOUND', 'No se encontró esa sala.');
      return;
    }

    const playerId = String(msg.player?.id || '').trim();
    if (!playerId) {
      this.sendError(conn.ws, 'INVALID_PLAYER', 'Identidad de jugador no válida.');
      return;
    }

    const existing = room.players.get(playerId);
    if (existing) {
      const savedToken = room.reconnectTokens.get(playerId);
      // Allow re-join cleanly if matching token, or if player isn't currently connected on another live socket
      const liveOther = Array.from(this.connections.values()).some(
        (c) => c !== conn && c.roomCode === code && c.playerId === playerId && c.ws.readyState === WebSocket.OPEN
      );
      if (liveOther && savedToken && msg.reconnectToken !== savedToken) {
        this.sendError(conn.ws, 'TOKEN_MISMATCH', 'Este jugador ya está conectado en otro dispositivo.');
        return;
      }
      existing.isConnected = true;
      existing.name = this.sanitizeName(msg.player?.name, existing.name);
      existing.avatar = this.sanitizeAvatar(msg.player?.avatar ?? existing.avatar);
      if (msg.player?.color && /^#[0-9a-fA-F]{6}$/.test(msg.player.color)) {
        existing.color = msg.player.color;
      }
    } else {
      if (room.phase !== 'LOBBY') {
        this.sendError(conn.ws, 'MATCH_STARTED', 'La partida ya ha comenzado.');
        return;
      }
      if (room.players.size >= QD_MAX_PLAYERS) {
        this.sendError(conn.ws, 'ROOM_FULL', 'La sala está llena (máximo 10 jugadores).');
        return;
      }
      const newPlayer: QdPlayer = {
        id: playerId,
        name: this.sanitizeName(msg.player?.name, `Jugador ${room.players.size + 1}`),
        avatar: this.sanitizeAvatar(msg.player?.avatar),
        color: this.sanitizeColor(msg.player?.color, room.players.size),
        score: 0,
        previousRank: room.players.size + 1,
        currentRank: room.players.size + 1,
        correctCount: 0,
        wrongCount: 0,
        unansweredCount: 0,
        totalResponseTimeMs: 0,
        answeredCount: 0,
        isHost: playerId === room.hostId,
        isConnected: true,
        hasSubmitted: false,
      };
      room.players.set(playerId, newPlayer);
      room.reconnectTokens.set(playerId, crypto.randomBytes(16).toString('hex'));
    }

    conn.roomCode = code;
    conn.playerId = playerId;
    room.stateVersion += 1;
    this.scheduleHostTransferIfNeeded(room);
    this.scheduleEmptyRoomCleanup(room);

    // Send direct STATE_SYNC with reconnect token to joining client
    const token = room.reconnectTokens.get(playerId);
    this.send(conn.ws, {
      type: 'STATE_SYNC',
      state: this.buildStateForPlayer(room, playerId),
      reconnectToken: token,
    });
    // Broadcast updated player list to everyone else
    this.broadcastState(room);
  }

  private assertHost(room: InternalRoom, conn: ClientConn): boolean {
    if (conn.playerId !== room.hostId) {
      this.sendError(conn.ws, 'NOT_HOST', 'Solo el anfitrión puede realizar esta acción.');
      return false;
    }
    return true;
  }

  private handleUpdateConfig(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'UPDATE_CONFIG' }>
  ): void {
    if (!this.assertHost(room, conn)) return;
    if (room.phase !== 'LOBBY') {
      this.sendError(conn.ws, 'BAD_PHASE', 'La configuración solo se edita en la sala.');
      return;
    }
    if (!this.markRequestProcessed(room, msg.requestId)) return;
    room.config = this.normalizeConfig(room.config, msg.config);
    room.poolInfo = computeQdPoolInfo(this.questionBank, room.config);
    room.questionDurationMs = room.config.timePerQuestionSec * 1000;
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private resetPlayerStats(room: InternalRoom): void {
    for (const p of room.players.values()) {
      p.score = 0;
      p.previousRank = 1;
      p.currentRank = 1;
      p.correctCount = 0;
      p.wrongCount = 0;
      p.unansweredCount = 0;
      p.totalResponseTimeMs = 0;
      p.answeredCount = 0;
      p.hasSubmitted = false;
    }
  }

  private startMatch(room: InternalRoom): boolean {
    const selected = selectQdMatchQuestions(
      this.questionBank,
      room.config,
      this.recentQuestionIds,
      () => this.secureRng()
    );
    if (selected.length === 0) return false;

    this.clearRoomTimers(room);
    this.resetPlayerStats(room);
    room.matchQuestions = selected;
    room.poolInfo = computeQdPoolInfo(this.questionBank, room.config);
    room.currentRound = 0;
    room.finalStandings = null;
    room.reveal = null;
    this.recordRecentQuestions(selected.map((q) => q.id));
    this.startNextRound(room);
    return true;
  }

  private handleStartGame(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'START_GAME' }>
  ): void {
    if (!this.assertHost(room, conn)) return;
    if (room.phase !== 'LOBBY') return;
    if (!this.markRequestProcessed(room, msg.requestId)) return;
    if (!this.startMatch(room)) {
      this.sendError(conn.ws, 'NO_QUESTIONS', 'No hay preguntas suficientes para esta configuración.');
    }
  }

  private startNextRound(room: InternalRoom): void {
    this.clearRoomTimers(room);
    const nextIdx = room.currentRound;
    if (nextIdx >= room.matchQuestions.length) {
      this.finishMatch(room);
      return;
    }

    const q = room.matchQuestions[nextIdx];
    const now = Date.now();
    const durationMs = room.config.timePerQuestionSec * 1000;

    room.currentRound = nextIdx + 1;
    room.currentQuestion = q;
    room.phase = 'QUESTION';
    room.questionStartedAt = now;
    room.questionDurationMs = durationMs;
    room.questionDeadlineAt = now + durationMs;
    room.roundSubmissions.clear();
    room.roundScored = false;
    room.reveal = null;
    for (const p of room.players.values()) {
      p.hasSubmitted = false;
    }

    room.questionTimer = setTimeout(() => {
      this.revealCurrentRound(room);
    }, durationMs + 50);

    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleSubmitAnswer(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'SUBMIT_ANSWER' }>
  ): void {
    if (room.phase !== 'QUESTION' || !room.currentQuestion || !room.questionStartedAt || !room.questionDeadlineAt) {
      return;
    }
    if (msg.roundNumber !== room.currentRound) return;
    const optionIndex = msg.optionIndex;
    if (optionIndex !== 0 && optionIndex !== 1) return;

    const playerId = conn.playerId!;
    const player = room.players.get(playerId);
    if (!player) return;

    // Duplicate answer lock: first valid submission wins
    if (room.roundSubmissions.has(playerId)) return;

    const now = Date.now();
    if (now > room.questionDeadlineAt + 250) return;

    const responseTimeMs = Math.max(0, Math.min(room.questionDurationMs, now - room.questionStartedAt));
    room.roundSubmissions.set(playerId, {
      optionIndex,
      submittedAt: now,
      responseTimeMs,
    });
    player.hasSubmitted = true;

    this.send(conn.ws, {
      type: 'ANSWER_ACK',
      roundNumber: room.currentRound,
      optionIndex,
      receivedAt: now,
    });

    // Advance immediately once all connected players have locked in
    const connectedIds = Array.from(room.players.values())
      .filter((p) => p.isConnected)
      .map((p) => p.id);
    const allSubmitted =
      connectedIds.length > 0 && connectedIds.every((id) => room.roundSubmissions.has(id));

    if (allSubmitted) {
      this.revealCurrentRound(room);
    } else {
      room.stateVersion += 1;
      this.broadcastState(room);
    }
  }

  private revealCurrentRound(room: InternalRoom): void {
    // Atomic single-scoring guard prevents timer vs all-submitted double scoring
    if (room.phase !== 'QUESTION' || room.roundScored || !room.currentQuestion) return;
    room.roundScored = true;
    this.clearRoomTimers(room);

    const q = room.currentQuestion;
    const playersArr = Array.from(room.players.values());
    const prevRanks = this.computeRanks(playersArr);

    const optionSelections: [string[], string[]] = [[], []];
    const unansweredPlayerIds: string[] = [];
    const perPlayerPoints = new Map<string, { points: number; speedBonus: number; isCorrect: boolean; selected: number | null; responseTimeMs: number | null }>();

    for (const p of playersArr) {
      p.previousRank = prevRanks.get(p.id) ?? 1;
      const sub = room.roundSubmissions.get(p.id);
      if (!sub) {
        p.unansweredCount += 1;
        unansweredPlayerIds.push(p.id);
        perPlayerPoints.set(p.id, {
          points: 0,
          speedBonus: 0,
          isCorrect: false,
          selected: null,
          responseTimeMs: null,
        });
        continue;
      }

      optionSelections[sub.optionIndex].push(p.id);
      p.answeredCount += 1;
      p.totalResponseTimeMs += sub.responseTimeMs;

      const isCorrect = sub.optionIndex === q.correctAnswer;
      if (isCorrect) {
        const remainingRatio = Math.max(
          0,
          Math.min(1, 1 - sub.responseTimeMs / Math.max(1, room.questionDurationMs))
        );
        const speedBonus = Math.round(QD_MAX_SPEED_BONUS * remainingRatio);
        const points = QD_BASE_POINTS + speedBonus;
        p.score += points;
        p.correctCount += 1;
        perPlayerPoints.set(p.id, {
          points,
          speedBonus,
          isCorrect: true,
          selected: sub.optionIndex,
          responseTimeMs: sub.responseTimeMs,
        });
      } else {
        p.wrongCount += 1;
        perPlayerPoints.set(p.id, {
          points: 0,
          speedBonus: 0,
          isCorrect: false,
          selected: sub.optionIndex,
          responseTimeMs: sub.responseTimeMs,
        });
      }
    }

    const newRanks = this.computeRanks(playersArr);
    const playerResults: Record<string, QdPlayerRevealResult> = {};
    let maxRoundPts = 0;

    for (const p of playersArr) {
      const res = perPlayerPoints.get(p.id)!;
      const newRank = newRanks.get(p.id) ?? 1;
      p.currentRank = newRank;
      if (res.points > maxRoundPts) maxRoundPts = res.points;
      playerResults[p.id] = {
        playerId: p.id,
        name: p.name,
        selectedIndex: res.selected,
        isCorrect: res.isCorrect,
        pointsAwarded: res.points,
        speedBonus: res.speedBonus,
        responseTimeMs: res.responseTimeMs,
        totalScore: p.score,
        previousRank: p.previousRank,
        newRank,
        rankDelta: p.previousRank - newRank,
      };
    }

    const topScorerIds =
      maxRoundPts > 0
        ? playersArr.filter((p) => (perPlayerPoints.get(p.id)?.points ?? 0) === maxRoundPts).map((p) => p.id)
        : [];

    const cat = QD_CATEGORY_MAP.get(q.category);
    room.reveal = {
      roundNumber: room.currentRound,
      questionId: q.id,
      question: q.question,
      type: q.type,
      options: [...QD_BUTTON_LABELS[q.type]] as [string, string],
      category: q.category,
      categoryLabel: cat ? cat.label : q.category,
      difficulty: q.difficulty,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      optionSelections,
      unansweredPlayerIds,
      playerResults,
      topScorerIds,
      isLastQuestion: room.currentRound >= room.matchQuestions.length,
    };

    room.phase = 'REVEAL';
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleNextQuestion(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'NEXT_QUESTION' }>
  ): void {
    if (!this.assertHost(room, conn)) return;
    if (room.phase !== 'REVEAL') return;
    if (msg.roundNumber !== room.currentRound) return;
    if (!this.markRequestProcessed(room, msg.requestId)) return;
    this.startNextRound(room);
  }

  private finishMatch(room: InternalRoom): void {
    this.clearRoomTimers(room);
    const playersArr = Array.from(room.players.values());
    const ranks = this.computeRanks(playersArr);
    const totalQuestionsPlayed = room.matchQuestions.length;

    const stats: QdFinalPlayerStat[] = playersArr
      .map((p) => {
        const rank = ranks.get(p.id) ?? 1;
        p.currentRank = rank;
        return {
          playerId: p.id,
          name: p.name,
          avatar: p.avatar,
          color: p.color,
          rank,
          score: p.score,
          correctCount: p.correctCount,
          wrongCount: p.wrongCount,
          unansweredCount: p.unansweredCount,
          totalQuestions: totalQuestionsPlayed,
          accuracyPercent:
            totalQuestionsPlayed > 0 ? Math.round((p.correctCount / totalQuestionsPlayed) * 100) : 0,
          averageResponseTimeMs:
            p.answeredCount > 0 ? Math.round(p.totalResponseTimeMs / p.answeredCount) : null,
        };
      })
      .sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (b.score !== a.score) return b.score - a.score;
        return a.name.localeCompare(b.name, 'es');
      });

    const winnerIds = stats.filter((s) => s.rank === 1).map((s) => s.playerId);
    room.finalStandings = {
      winnerIds,
      isTie: winnerIds.length > 1,
      totalQuestionsPlayed,
      stats,
    };
    room.phase = 'FINISHED';
    room.currentQuestion = null;
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleRestartMatch(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'RESTART_MATCH' }>
  ): void {
    if (!this.assertHost(room, conn)) return;
    if (room.phase !== 'FINISHED' && room.phase !== 'REVEAL') return;
    if (!this.markRequestProcessed(room, msg.requestId)) return;
    this.startMatch(room);
  }

  private handleReturnToLobby(
    room: InternalRoom,
    conn: ClientConn,
    msg: Extract<QdClientMessage, { type: 'RETURN_TO_LOBBY' }>
  ): void {
    if (!this.assertHost(room, conn)) return;
    if (!this.markRequestProcessed(room, msg.requestId)) return;
    this.clearRoomTimers(room);
    this.resetPlayerStats(room);
    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.currentQuestion = null;
    room.questionStartedAt = null;
    room.questionDeadlineAt = null;
    room.reveal = null;
    room.finalStandings = null;
    room.roundSubmissions.clear();
    room.roundScored = false;
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleLeaveRoom(room: InternalRoom, conn: ClientConn): void {
    const pid = conn.playerId;
    if (!pid) return;
    const leaving = room.players.get(pid);
    room.players.delete(pid);
    room.reconnectTokens.delete(pid);
    room.roundSubmissions.delete(pid);
    conn.roomCode = null;
    conn.playerId = null;

    if (room.players.size === 0) {
      this.clearAllTimers(room);
      this.rooms.delete(room.code);
      roomRegistry.unregister(room.code);
      return;
    }

    if (pid === room.hostId) {
      const nextHost =
        Array.from(room.players.values()).find((p) => p.isConnected) ||
        Array.from(room.players.values())[0];
      if (nextHost) {
        nextHost.isHost = true;
        room.hostId = nextHost.id;
        this.broadcastNotification(room, `${nextHost.name} es ahora el anfitrión.`, 'info');
      }
    } else if (leaving) {
      this.broadcastNotification(room, `${leaving.name} salió de la sala.`, 'info');
    }

    room.stateVersion += 1;
    this.broadcastState(room);
  }

  public shutdown(): void {
    for (const room of this.rooms.values()) {
      this.clearAllTimers(room);
    }
    this.wss.close();
  }
}
