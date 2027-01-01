import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  TRIVIAL_BASE_POINTS,
  TRIVIAL_CATEGORIES,
  TRIVIAL_CATEGORY_MAP,
  TRIVIAL_DEFAULT_CONFIG,
  TRIVIAL_GAME_TYPE,
  TRIVIAL_MAX_CUSTOM_QUESTIONS,
  TRIVIAL_MAX_CUSTOM_TIME,
  TRIVIAL_MAX_PLAYERS,
  TRIVIAL_MAX_SPEED_BONUS,
  TRIVIAL_MIN_CUSTOM_QUESTIONS,
  TRIVIAL_MIN_CUSTOM_TIME,
  TRIVIAL_MIN_PLAYERS,
  type TrivialClientMessage,
  type TrivialConcreteCategoryId,
  type TrivialConfig,
  type TrivialDifficultyConfig,
  type TrivialFinalPlayerStat,
  type TrivialFinalStandings,
  type TrivialPlayer,
  type TrivialPlayerPayload,
  type TrivialPlayerRevealResult,
  type TrivialPoolInfo,
  type TrivialQuestion,
  type TrivialQuestionPublic,
  type TrivialRevealPublic,
  type TrivialRoomState,
  type TrivialServerMessage,
} from '../src/types/trivialBattle';
import { TRIVIAL_ALL_QUESTIONS } from '../src/data/trivialBattle/index';
import {
  computeTrivialPoolInfo,
  selectMatchQuestions,
} from '../src/data/trivialBattle/selector';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';

const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 500;
const VALID_CATEGORY_SET = new Set<TrivialConcreteCategoryId>(
  TRIVIAL_CATEGORIES.map((c) => c.id)
);
const VALID_DIFFICULTIES = new Set<TrivialDifficultyConfig>([
  'easy',
  'normal',
  'hard',
  'mixed',
]);
const ALLOWED_AUTO_ADVANCE = new Set<number>([4, 6, 8, 10]);

const PLAYER_COLORS = [
  '#22d3ee', '#a855f7', '#ec4899', '#34d399', '#f59e0b',
  '#60a5fa', '#fb7185', '#2dd4bf', '#c084fc', '#fb923c',
];

interface RoundSubmission {
  optionIndex: 0 | 1 | 2 | 3;
  submittedAt: number;
  responseTimeMs: number;
}

interface InternalRoom {
  code: string;
  hostId: string;
  phase: TrivialRoomState['phase'];
  stateVersion: number;
  config: TrivialConfig;
  poolInfo: TrivialPoolInfo;
  players: Map<string, TrivialPlayer>;
  reconnectTokens: Map<string, string>;
  matchQuestions: TrivialQuestion[];
  currentRound: number;
  currentQuestion: TrivialQuestion | null;
  questionStartedAt: number | null;
  questionDeadlineAt: number | null;
  questionDurationMs: number;
  roundSubmissions: Map<string, RoundSubmission>;
  roundScored: boolean;
  reveal: TrivialRevealPublic | null;
  finalStandings: TrivialFinalStandings | null;
  questionTimer: NodeJS.Timeout | null;
  autoAdvanceTimer: NodeJS.Timeout | null;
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

export interface TrivialBattleServerOptions {
  questions?: TrivialQuestion[];
  recentMax?: number;
  persistRecent?: boolean;
}

export class TrivialBattleServer {
  private static readonly RECENT_NS = 'trivial-battle-recent-questions';

  public readonly wss: WebSocketServer;
  private rooms = new Map<string, InternalRoom>();
  private connections = new Map<WebSocket, ClientConn>();
  private questionBank: TrivialQuestion[];
  private recentQuestionIds: string[] = [];
  private recentMax: number;
  private persistRecent: boolean;
  private seq = 0;

  constructor(options: TrivialBattleServerOptions = {}) {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on('connection', (ws) => this.handleConnection(ws));
    this.questionBank = options.questions ?? TRIVIAL_ALL_QUESTIONS;
    this.recentMax = options.recentMax ?? 200;
    this.persistRecent = options.persistRecent ?? options.questions === undefined;
    if (this.persistRecent) {
      this.loadRecentQuestions();
    }
  }

  private secureRng(): number {
    return crypto.randomInt(0, 0x1_0000_0000) / 0x1_0000_0000;
  }

  private loadRecentQuestions(): void {
    const saved = roomSessionStore.loadSnapshot<{ ids?: string[] }>(
      TrivialBattleServer.RECENT_NS
    );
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
      roomSessionStore.saveSnapshot(TrivialBattleServer.RECENT_NS, {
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
    const clean = String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 22);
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

  private normalizeConfig(base: TrivialConfig, patch?: Partial<TrivialConfig>): TrivialConfig {
    if (!patch) {
      return {
        ...base,
        categories: [...base.categories],
      };
    }

    const rawQuestions = Number(patch.totalQuestions ?? base.totalQuestions);
    const totalQuestions = Number.isFinite(rawQuestions)
      ? Math.max(
          TRIVIAL_MIN_CUSTOM_QUESTIONS,
          Math.min(TRIVIAL_MAX_CUSTOM_QUESTIONS, Math.floor(rawQuestions))
        )
      : base.totalQuestions;

    const rawTime = Number(patch.timePerQuestionSec ?? base.timePerQuestionSec);
    const timePerQuestionSec = Number.isFinite(rawTime)
      ? Math.max(
          TRIVIAL_MIN_CUSTOM_TIME,
          Math.min(TRIVIAL_MAX_CUSTOM_TIME, Math.floor(rawTime))
        )
      : base.timePerQuestionSec;

    const difficulty: TrivialDifficultyConfig =
      patch.difficulty && VALID_DIFFICULTIES.has(patch.difficulty)
        ? patch.difficulty
        : base.difficulty;

    let useAllCategories =
      typeof patch.useAllCategories === 'boolean'
        ? patch.useAllCategories
        : base.useAllCategories;

    let categories: TrivialConcreteCategoryId[] = base.categories;
    if (Array.isArray(patch.categories)) {
      const cleaned = Array.from(
        new Set(patch.categories.filter((c) => VALID_CATEGORY_SET.has(c)))
      );
      if (cleaned.length > 0) {
        categories = cleaned;
        if (cleaned.length === TRIVIAL_CATEGORIES.length && patch.useAllCategories !== false) {
          useAllCategories = true;
        }
      }
    }

    if (useAllCategories) {
      categories = TRIVIAL_CATEGORIES.map((c) => c.id);
    } else if (categories.length === 0) {
      useAllCategories = true;
      categories = TRIVIAL_CATEGORIES.map((c) => c.id);
    }

    let autoAdvanceSec: number | null = base.autoAdvanceSec;
    if (patch.autoAdvanceSec === null) {
      autoAdvanceSec = null;
    } else if (typeof patch.autoAdvanceSec === 'number') {
      if (ALLOWED_AUTO_ADVANCE.has(patch.autoAdvanceSec)) {
        autoAdvanceSec = patch.autoAdvanceSec;
      } else if (patch.autoAdvanceSec <= 0) {
        autoAdvanceSec = null;
      } else {
        autoAdvanceSec = Math.max(3, Math.min(20, Math.floor(patch.autoAdvanceSec)));
      }
    }

    return {
      totalQuestions,
      timePerQuestionSec,
      difficulty,
      categories,
      useAllCategories,
      autoAdvanceSec,
    };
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
      gameType: TRIVIAL_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: TRIVIAL_MAX_PLAYERS,
      isFull: room.players.size >= TRIVIAL_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
    };
  }

  public createRoomDirect(
    hostPlayer: TrivialPlayerPayload,
    initialConfig?: Partial<TrivialConfig>
  ): InternalRoom {
    const code = roomRegistry.generateCode();
    roomRegistry.register(code, TRIVIAL_GAME_TYPE, TRIVIAL_GAME_TYPE);
    const config = this.normalizeConfig(TRIVIAL_DEFAULT_CONFIG, initialConfig);
    const poolInfo = computeTrivialPoolInfo(this.questionBank, config);

    const hostId = this.sanitizeId(hostPlayer.id) || this.nextId('tb_p');
    const host: TrivialPlayer = {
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

    const players = new Map<string, TrivialPlayer>();
    players.set(host.id, host);

    const reconnectTokens = new Map<string, string>();
    reconnectTokens.set(host.id, crypto.randomBytes(16).toString('hex'));

    const room: InternalRoom = {
      code,
      hostId: host.id,
      phase: 'LOBBY',
      stateVersion: 1,
      config,
      poolInfo,
      players,
      reconnectTokens,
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
      autoAdvanceTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      processedRequestIds: [],
      processedRequestSet: new Set(),
    };

    this.rooms.set(code, room);
    this.scheduleCleanupIfEmpty(room);
    return room;
  }

  private sanitizeId(raw: string | undefined): string {
    return String(raw ?? '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
  }

  private clearQuestionTimer(room: InternalRoom): void {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }
  }

  private clearAutoAdvanceTimer(room: InternalRoom): void {
    if (room.autoAdvanceTimer) {
      clearTimeout(room.autoAdvanceTimer);
      room.autoAdvanceTimer = null;
    }
  }

  private clearAllTimers(room: InternalRoom): void {
    this.clearQuestionTimer(room);
    this.clearAutoAdvanceTimer(room);
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private scheduleCleanupIfEmpty(room: InternalRoom): void {
    const anyConnected = Array.from(room.players.values()).some((p) => p.isConnected);
    if (anyConnected) {
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      return;
    }
    if (!room.cleanupTimer) {
      room.cleanupTimer = setTimeout(() => {
        const stillEmpty = Array.from(room.players.values()).every((p) => !p.isConnected);
        if (stillEmpty) {
          this.clearAllTimers(room);
          this.rooms.delete(room.code);
          roomRegistry.unregister(room.code);
        }
      }, EMPTY_ROOM_CLEANUP_MS);
    }
  }

  private scheduleHostTransferIfNeeded(room: InternalRoom): void {
    const host = room.players.get(room.hostId);
    if (host && host.isConnected) {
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
      if (currentHost && currentHost.isConnected) return;
      const nextHost = Array.from(room.players.values()).find((p) => p.isConnected);
      if (!nextHost) return;
      if (currentHost) currentHost.isHost = false;
      nextHost.isHost = true;
      room.hostId = nextHost.id;
      room.stateVersion += 1;
      this.broadcastNotification(
        room,
        `${nextHost.name} es ahora quien dirige la sala.`,
        'info'
      );
      this.broadcastState(room);
    }, HOST_TRANSFER_GRACE_MS);
  }

  private handleConnection(ws: WebSocket): void {
    const conn: ClientConn = { ws, playerId: null, roomCode: null };
    this.connections.set(ws, conn);

    ws.on('message', (raw) => {
      let msg: TrivialClientMessage;
      try {
        msg = JSON.parse(String(raw)) as TrivialClientMessage;
      } catch {
        this.send(ws, {
          type: 'ERROR',
          code: 'BAD_JSON',
          message: 'Mensaje inválido recibido.',
        });
        return;
      }
      this.handleMessage(conn, msg);
    });

    ws.on('close', () => this.handleClose(conn));
    ws.on('error', () => {
      // handled on close
    });
  }

  private send(ws: WebSocket, msg: TrivialServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private sendToPlayer(roomCode: string, playerId: string, msg: TrivialServerMessage): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === roomCode && conn.playerId === playerId) {
        this.send(conn.ws, msg);
      }
    }
  }

  private broadcastNotification(
    room: InternalRoom,
    text: string,
    variant: 'info' | 'warning' | 'success'
  ): void {
    const msg: TrivialServerMessage = {
      type: 'NOTIFICATION',
      id: this.nextId('tb_n'),
      text,
      variant,
    };
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        this.send(conn.ws, msg);
      }
    }
  }

  private buildPublicQuestion(q: TrivialQuestion): TrivialQuestionPublic {
    const catMeta = TRIVIAL_CATEGORY_MAP.get(q.category);
    return {
      id: q.id,
      category: q.category,
      categoryLabel: catMeta?.label ?? q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: [...q.options] as [string, string, string, string],
    };
  }

  private buildStateForPlayer(room: InternalRoom, viewerId: string | null): TrivialRoomState {
    const players = Array.from(room.players.values()).map((p) => ({
      ...p,
      hasSubmitted:
        room.phase === 'QUESTION' ? room.roundSubmissions.has(p.id) : p.hasSubmitted,
    }));

    const canStart =
      room.phase === 'LOBBY' &&
      players.length >= TRIVIAL_MIN_PLAYERS &&
      room.poolInfo.actualCount >= 1;

    let startBlockedReason: string | null = null;
    if (room.phase === 'LOBBY') {
      if (players.length < TRIVIAL_MIN_PLAYERS) {
        startBlockedReason =
          TRIVIAL_MIN_PLAYERS === 1
            ? 'Se necesita al menos 1 jugador para empezar.'
            : `Se necesitan al menos ${TRIVIAL_MIN_PLAYERS} jugadores para empezar.`;
      } else if (room.poolInfo.actualCount < 1) {
        startBlockedReason = 'No hay preguntas disponibles con esta configuración.';
      }
    }

    const mySubmission =
      viewerId && room.phase === 'QUESTION' ? room.roundSubmissions.get(viewerId) : undefined;

    return {
      code: room.code,
      gameType: TRIVIAL_GAME_TYPE,
      phase: room.phase,
      stateVersion: room.stateVersion,
      hostId: room.hostId,
      config: {
        ...room.config,
        categories: [...room.config.categories],
      },
      poolInfo: { ...room.poolInfo },
      players,
      currentRound: room.currentRound,
      totalRounds: room.matchQuestions.length || room.poolInfo.actualCount,
      // Zero leakage: correctIndex and explanation are strictly omitted during QUESTION phase.
      currentQuestion:
        room.phase === 'QUESTION' && room.currentQuestion
          ? this.buildPublicQuestion(room.currentQuestion)
          : null,
      questionStartedAt: room.phase === 'QUESTION' ? room.questionStartedAt : null,
      questionDeadlineAt: room.phase === 'QUESTION' ? room.questionDeadlineAt : null,
      questionDurationMs: room.questionDurationMs,
      submittedCount: room.phase === 'QUESTION' ? room.roundSubmissions.size : 0,
      mySubmittedChoice: mySubmission ? mySubmission.optionIndex : null,
      reveal: room.phase === 'REVEAL' ? room.reveal : null,
      finalStandings: room.phase === 'FINISHED' ? room.finalStandings : null,
      serverTime: Date.now(),
      canStart,
      startBlockedReason,
    };
  }

  private broadcastState(room: InternalRoom): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        this.send(conn.ws, {
          type: 'STATE_SYNC',
          state: this.buildStateForPlayer(room, conn.playerId),
        });
      }
    }
  }

  private computeRanks(players: TrivialPlayer[]): Map<string, number> {
    const sorted = [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const aAvg = a.answeredCount > 0 ? a.totalResponseTimeMs / a.answeredCount : Infinity;
      const bAvg = b.answeredCount > 0 ? b.totalResponseTimeMs / b.answeredCount : Infinity;
      if (aAvg !== bAvg) return aAvg - bAvg;
      return a.name.localeCompare(b.name, 'es');
    });

    const ranks = new Map<string, number>();
    let lastScore: number | null = null;
    let lastRank = 1;
    sorted.forEach((p, idx) => {
      if (lastScore !== null && p.score === lastScore) {
        ranks.set(p.id, lastRank);
      } else {
        lastRank = idx + 1;
        ranks.set(p.id, lastRank);
        lastScore = p.score;
      }
    });
    return ranks;
  }

  private resetPlayerMatchStats(room: InternalRoom): void {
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

  private startMatch(room: InternalRoom): void {
    this.clearQuestionTimer(room);
    this.clearAutoAdvanceTimer(room);

    const { questions, poolInfo } = selectMatchQuestions(
      this.questionBank,
      room.config,
      this.recentQuestionIds,
      () => this.secureRng()
    );
    room.poolInfo = poolInfo;

    if (questions.length === 0) {
      return;
    }

    this.recordRecentQuestions(questions.map((q) => q.id));
    room.matchQuestions = questions;
    room.finalStandings = null;
    room.reveal = null;
    room.currentRound = 0;
    this.resetPlayerMatchStats(room);

    this.beginRound(room, 1);
  }

  private beginRound(room: InternalRoom, roundNumber: number): void {
    this.clearQuestionTimer(room);
    this.clearAutoAdvanceTimer(room);

    const question = room.matchQuestions[roundNumber - 1];
    if (!question) {
      this.finishMatch(room);
      return;
    }

    const now = Date.now();
    const durationMs = room.config.timePerQuestionSec * 1000;

    room.phase = 'QUESTION';
    room.currentRound = roundNumber;
    room.currentQuestion = question;
    room.questionStartedAt = now;
    room.questionDurationMs = durationMs;
    room.questionDeadlineAt = now + durationMs;
    room.roundSubmissions = new Map();
    room.roundScored = false;
    room.reveal = null;
    room.stateVersion += 1;

    for (const p of room.players.values()) {
      p.hasSubmitted = false;
    }

    room.questionTimer = setTimeout(() => {
      this.transitionToReveal(room);
    }, durationMs);

    this.broadcastState(room);
  }

  private transitionToReveal(room: InternalRoom): void {
    // Atomic single-scoring guard prevents timer/submission race double-counting.
    if (room.phase !== 'QUESTION' || room.roundScored || !room.currentQuestion) {
      return;
    }
    room.roundScored = true;
    this.clearQuestionTimer(room);

    const q = room.currentQuestion;
    const deadlineAt = room.questionDeadlineAt ?? Date.now();
    const durationMs = Math.max(1, room.questionDurationMs);

    const allPlayers = Array.from(room.players.values());
    const previousRanks = this.computeRanks(allPlayers);

    const optionSelections: [string[], string[], string[], string[]] = [[], [], [], []];
    const unansweredPlayerIds: string[] = [];
    const roundPointsByPlayer = new Map<string, { points: number; speedBonus: number }>();

    for (const p of allPlayers) {
      p.previousRank = previousRanks.get(p.id) ?? 1;
      const sub = room.roundSubmissions.get(p.id);
      if (!sub) {
        unansweredPlayerIds.push(p.id);
        p.unansweredCount += 1;
        roundPointsByPlayer.set(p.id, { points: 0, speedBonus: 0 });
        continue;
      }

      optionSelections[sub.optionIndex].push(p.id);
      p.answeredCount += 1;
      p.totalResponseTimeMs += sub.responseTimeMs;

      if (sub.optionIndex === q.correctIndex) {
        const remainingMs = Math.max(0, deadlineAt - sub.submittedAt);
        const speedRatio = Math.max(0, Math.min(1, remainingMs / durationMs));
        const speedBonus = Math.round(TRIVIAL_MAX_SPEED_BONUS * speedRatio);
        const points = TRIVIAL_BASE_POINTS + speedBonus;
        p.score += points;
        p.correctCount += 1;
        roundPointsByPlayer.set(p.id, { points, speedBonus });
      } else {
        p.wrongCount += 1;
        roundPointsByPlayer.set(p.id, { points: 0, speedBonus: 0 });
      }
    }

    const newRanks = this.computeRanks(allPlayers);
    let maxRoundPoints = 0;
    for (const entry of roundPointsByPlayer.values()) {
      if (entry.points > maxRoundPoints) maxRoundPoints = entry.points;
    }

    const playerResults: Record<string, TrivialPlayerRevealResult> = {};
    const topScorerIds: string[] = [];

    for (const p of allPlayers) {
      const prevRank = previousRanks.get(p.id) ?? 1;
      const nextRank = newRanks.get(p.id) ?? 1;
      p.currentRank = nextRank;

      const sub = room.roundSubmissions.get(p.id);
      const pts = roundPointsByPlayer.get(p.id) ?? { points: 0, speedBonus: 0 };
      const isCorrect = !!sub && sub.optionIndex === q.correctIndex;

      if (maxRoundPoints > 0 && pts.points === maxRoundPoints) {
        topScorerIds.push(p.id);
      }

      playerResults[p.id] = {
        playerId: p.id,
        name: p.name,
        selectedIndex: sub ? sub.optionIndex : null,
        isCorrect,
        pointsAwarded: pts.points,
        speedBonus: pts.speedBonus,
        responseTimeMs: sub ? sub.responseTimeMs : null,
        totalScore: p.score,
        previousRank: prevRank,
        newRank: nextRank,
        rankDelta: prevRank - nextRank,
      };
    }

    const isLastQuestion = room.currentRound >= room.matchQuestions.length;
    let autoAdvanceDeadlineAt: number | null = null;
    if (room.config.autoAdvanceSec && room.config.autoAdvanceSec > 0) {
      const ms = room.config.autoAdvanceSec * 1000;
      autoAdvanceDeadlineAt = Date.now() + ms;
      const expectedRound = room.currentRound;
      room.autoAdvanceTimer = setTimeout(() => {
        if (room.phase === 'REVEAL' && room.currentRound === expectedRound) {
          this.advanceAfterReveal(room);
        }
      }, ms);
    }

    const catMeta = TRIVIAL_CATEGORY_MAP.get(q.category);
    room.reveal = {
      roundNumber: room.currentRound,
      questionId: q.id,
      category: q.category,
      categoryLabel: catMeta?.label ?? q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: [...q.options] as [string, string, string, string],
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      source: q.source,
      optionSelections,
      unansweredPlayerIds,
      playerResults,
      topScorerIds,
      autoAdvanceDeadlineAt,
      isLastQuestion,
    };

    room.phase = 'REVEAL';
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private advanceAfterReveal(room: InternalRoom): void {
    this.clearAutoAdvanceTimer(room);
    if (room.currentRound >= room.matchQuestions.length) {
      this.finishMatch(room);
    } else {
      this.beginRound(room, room.currentRound + 1);
    }
  }

  private finishMatch(room: InternalRoom): void {
    this.clearQuestionTimer(room);
    this.clearAutoAdvanceTimer(room);

    const totalQuestionsPlayed = room.matchQuestions.length;
    const allPlayers = Array.from(room.players.values());
    const ranks = this.computeRanks(allPlayers);

    const stats: TrivialFinalPlayerStat[] = allPlayers
      .map((p) => {
        const rank = ranks.get(p.id) ?? 1;
        p.currentRank = rank;
        const accuracyPercent =
          totalQuestionsPlayed > 0
            ? Math.round((p.correctCount / totalQuestionsPlayed) * 100)
            : 0;
        const averageResponseTimeMs =
          p.answeredCount > 0
            ? Math.round(p.totalResponseTimeMs / p.answeredCount)
            : null;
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
          accuracyPercent,
          averageResponseTimeMs,
        };
      })
      .sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
        const aTime = a.averageResponseTimeMs ?? Infinity;
        const bTime = b.averageResponseTimeMs ?? Infinity;
        if (aTime !== bTime) return aTime - bTime;
        return a.name.localeCompare(b.name, 'es');
      });

    const winnerIds = stats.filter((s) => s.rank === 1).map((s) => s.playerId);

    room.finalStandings = {
      winnerIds,
      isTie: winnerIds.length > 1,
      totalQuestionsPlayed,
      stats,
    };
    room.currentQuestion = null;
    room.reveal = null;
    room.phase = 'FINISHED';
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleMessage(conn: ClientConn, msg: TrivialClientMessage): void {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'PING') {
      this.send(conn.ws, {
        type: 'PONG',
        ts: msg.ts,
        serverTime: Date.now(),
      });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      this.handleJoin(conn, msg);
      return;
    }

    if (!conn.roomCode || !conn.playerId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'NOT_IN_ROOM',
        message: 'Debes unirte a una sala primero.',
      });
      return;
    }

    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'ROOM_NOT_FOUND',
        message: 'La sala ya no existe.',
      });
      return;
    }

    switch (msg.type) {
      case 'UPDATE_CONFIG':
        this.handleUpdateConfig(conn, room, msg);
        break;
      case 'START_GAME':
        this.handleStartGame(conn, room, msg);
        break;
      case 'SUBMIT_ANSWER':
        this.handleSubmitAnswer(conn, room, msg);
        break;
      case 'NEXT_QUESTION':
        this.handleNextQuestion(conn, room, msg);
        break;
      case 'RESTART_MATCH':
        this.handleRestartMatch(conn, room, msg);
        break;
      case 'RETURN_TO_LOBBY':
        this.handleReturnToLobby(conn, room, msg);
        break;
      case 'LEAVE_ROOM':
        this.handleLeave(conn, room);
        break;
      default:
        this.send(conn.ws, {
          type: 'ERROR',
          code: 'UNKNOWN_MESSAGE',
          message: 'Acción no reconocida.',
        });
    }
  }

  private handleJoin(
    conn: ClientConn,
    msg: Extract<TrivialClientMessage, { type: 'JOIN_ROOM' }>
  ): void {
    const code = String(msg.code ?? '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'ROOM_NOT_FOUND',
        message: 'No se encontró ninguna sala con ese código.',
      });
      return;
    }

    const requestedId = this.sanitizeId(msg.player?.id);
    if (!requestedId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'INVALID_PLAYER',
        message: 'Identificador de jugador no válido.',
      });
      return;
    }

    const existing = room.players.get(requestedId);
    if (existing) {
      // Allow reconnect if token matches OR if player is currently disconnected (or host initial connect before token issuance)
      const storedToken = room.reconnectTokens.get(requestedId);
      const tokenOk = !msg.reconnectToken || msg.reconnectToken === storedToken;
      if (existing.isConnected && !tokenOk) {
        this.send(conn.ws, {
          type: 'ERROR',
          code: 'SESSION_CONFLICT',
          message: 'Ya hay una sesión activa para este jugador.',
        });
        return;
      }

      // Close previous stale socket if same player reconnects
      for (const other of this.connections.values()) {
        if (other !== conn && other.roomCode === room.code && other.playerId === requestedId) {
          other.roomCode = null;
          other.playerId = null;
          try {
            other.ws.close(1000, 'Reconnected elsewhere');
          } catch {
            // ignore
          }
        }
      }

      existing.isConnected = true;
      if (msg.player.name) existing.name = this.sanitizeName(msg.player.name, existing.name);
      if (msg.player.avatar) existing.avatar = this.sanitizeAvatar(msg.player.avatar);
      if (msg.player.color) existing.color = this.sanitizeColor(msg.player.color, 0);

      conn.roomCode = room.code;
      conn.playerId = requestedId;
      room.stateVersion += 1;

      this.scheduleCleanupIfEmpty(room);
      this.scheduleHostTransferIfNeeded(room);

      const token = room.reconnectTokens.get(requestedId) ?? crypto.randomBytes(16).toString('hex');
      room.reconnectTokens.set(requestedId, token);

      this.send(conn.ws, {
        type: 'STATE_SYNC',
        state: this.buildStateForPlayer(room, requestedId),
        reconnectToken: token,
      });
      this.broadcastState(room);
      return;
    }

    if (room.players.size >= TRIVIAL_MAX_PLAYERS) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'ROOM_FULL',
        message: `La sala está llena (máximo ${TRIVIAL_MAX_PLAYERS} jugadores).`,
      });
      return;
    }

    if (room.phase !== 'LOBBY') {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'MATCH_IN_PROGRESS',
        message: 'La partida ya ha comenzado. Espera a la siguiente ronda en la sala.',
      });
      return;
    }

    const newPlayer: TrivialPlayer = {
      id: requestedId,
      name: this.sanitizeName(msg.player?.name, `Jugador ${room.players.size + 1}`),
      avatar: this.sanitizeAvatar(msg.player?.avatar),
      color: this.sanitizeColor(msg.player?.color, room.players.size),
      score: 0,
      previousRank: 1,
      currentRank: 1,
      correctCount: 0,
      wrongCount: 0,
      unansweredCount: 0,
      totalResponseTimeMs: 0,
      answeredCount: 0,
      isHost: false,
      isConnected: true,
      hasSubmitted: false,
    };

    const token = crypto.randomBytes(16).toString('hex');
    room.players.set(requestedId, newPlayer);
    room.reconnectTokens.set(requestedId, token);

    conn.roomCode = room.code;
    conn.playerId = requestedId;
    room.stateVersion += 1;

    this.scheduleCleanupIfEmpty(room);

    this.send(conn.ws, {
      type: 'STATE_SYNC',
      state: this.buildStateForPlayer(room, requestedId),
      reconnectToken: token,
    });
    this.broadcastNotification(room, `${newPlayer.name} se ha unido a la sala.`, 'info');
    this.broadcastState(room);
  }

  private handleUpdateConfig(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'UPDATE_CONFIG' }>
  ): void {
    if (conn.playerId !== room.hostId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'HOST_ONLY',
        message: 'Solo quien dirige la sala puede cambiar la configuración.',
      });
      return;
    }
    if (room.phase !== 'LOBBY') {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'INVALID_PHASE',
        message: 'No puedes cambiar los ajustes con la partida en curso.',
      });
      return;
    }
    room.config = this.normalizeConfig(room.config, msg.config);
    room.poolInfo = computeTrivialPoolInfo(this.questionBank, room.config);
    room.questionDurationMs = room.config.timePerQuestionSec * 1000;
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleStartGame(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'START_GAME' }>
  ): void {
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (conn.playerId !== room.hostId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'HOST_ONLY',
        message: 'Solo quien dirige la sala puede iniciar la partida.',
      });
      return;
    }
    if (room.phase !== 'LOBBY') {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'INVALID_PHASE',
        message: 'La partida ya está en marcha.',
      });
      return;
    }
    if (room.players.size < TRIVIAL_MIN_PLAYERS) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'NOT_ENOUGH_PLAYERS',
        message:
          TRIVIAL_MIN_PLAYERS === 1
            ? 'Necesitas al menos 1 jugador para empezar.'
            : `Necesitas al menos ${TRIVIAL_MIN_PLAYERS} jugadores para empezar.`,
      });
      return;
    }
    room.poolInfo = computeTrivialPoolInfo(this.questionBank, room.config);
    if (room.poolInfo.actualCount < 1) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'EMPTY_POOL',
        message: 'No hay preguntas disponibles para las categorías y dificultad elegidas.',
      });
      return;
    }
    this.startMatch(room);
  }

  private handleSubmitAnswer(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'SUBMIT_ANSWER' }>
  ): void {
    if (!conn.playerId) return;
    if (msg.requestId && !this.recordRequestId(room, msg.requestId)) return;

    if (room.phase !== 'QUESTION' || !room.currentQuestion) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'ROUND_CLOSED',
        message: 'Esta pregunta ya se ha cerrado.',
      });
      return;
    }
    if (msg.roundNumber !== room.currentRound) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'STALE_ROUND',
        message: 'La ronda enviada no coincide con la pregunta actual.',
      });
      return;
    }

    const now = Date.now();
    if (room.questionDeadlineAt !== null && now > room.questionDeadlineAt) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'TIME_EXPIRED',
        message: 'Se ha agotado el tiempo para responder.',
      });
      return;
    }

    if (room.roundSubmissions.has(conn.playerId)) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'ALREADY_SUBMITTED',
        message: 'Tu respuesta ya quedó bloqueada para esta pregunta.',
      });
      return;
    }

    const idx = Number(msg.optionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'INVALID_OPTION',
        message: 'Opción no válida.',
      });
      return;
    }

    const startedAt = room.questionStartedAt ?? now;
    const responseTimeMs = Math.max(0, Math.min(room.questionDurationMs, now - startedAt));

    room.roundSubmissions.set(conn.playerId, {
      optionIndex: idx as 0 | 1 | 2 | 3,
      submittedAt: now,
      responseTimeMs,
    });

    const player = room.players.get(conn.playerId);
    if (player) player.hasSubmitted = true;

    this.send(conn.ws, {
      type: 'ANSWER_ACK',
      roundNumber: room.currentRound,
      optionIndex: idx,
      receivedAt: now,
    });

    // If every player currently in the room has answered, reveal immediately.
    if (room.roundSubmissions.size >= room.players.size) {
      this.transitionToReveal(room);
      return;
    }

    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleNextQuestion(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'NEXT_QUESTION' }>
  ): void {
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (conn.playerId !== room.hostId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'HOST_ONLY',
        message: 'Solo quien dirige la sala puede pasar a la siguiente pregunta.',
      });
      return;
    }
    if (room.phase !== 'REVEAL' || msg.roundNumber !== room.currentRound) {
      return;
    }
    this.advanceAfterReveal(room);
  }

  private handleRestartMatch(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'RESTART_MATCH' }>
  ): void {
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (conn.playerId !== room.hostId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'HOST_ONLY',
        message: 'Solo quien dirige la sala puede iniciar otra partida.',
      });
      return;
    }
    if (room.players.size < TRIVIAL_MIN_PLAYERS) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'NOT_ENOUGH_PLAYERS',
        message:
          TRIVIAL_MIN_PLAYERS === 1
            ? 'Necesitas al menos 1 jugador para repetir.'
            : `Necesitas al menos ${TRIVIAL_MIN_PLAYERS} jugadores para repetir.`,
      });
      return;
    }
    this.startMatch(room);
  }

  private handleReturnToLobby(
    conn: ClientConn,
    room: InternalRoom,
    msg: Extract<TrivialClientMessage, { type: 'RETURN_TO_LOBBY' }>
  ): void {
    if (!this.recordRequestId(room, msg.requestId)) return;
    if (conn.playerId !== room.hostId) {
      this.send(conn.ws, {
        type: 'ERROR',
        code: 'HOST_ONLY',
        message: 'Solo quien dirige la sala puede volver al vestíbulo.',
      });
      return;
    }
    this.clearQuestionTimer(room);
    this.clearAutoAdvanceTimer(room);

    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.currentQuestion = null;
    room.questionStartedAt = null;
    room.questionDeadlineAt = null;
    room.roundSubmissions = new Map();
    room.roundScored = false;
    room.reveal = null;
    room.finalStandings = null;
    room.matchQuestions = [];
    room.poolInfo = computeTrivialPoolInfo(this.questionBank, room.config);
    this.resetPlayerMatchStats(room);
    room.stateVersion += 1;
    this.broadcastState(room);
  }

  private handleLeave(conn: ClientConn, room: InternalRoom): void {
    const leavingId = conn.playerId;
    if (!leavingId) return;
    const leavingPlayer = room.players.get(leavingId);
    conn.roomCode = null;
    conn.playerId = null;

    if (!leavingPlayer) return;

    if (room.phase === 'LOBBY') {
      room.players.delete(leavingId);
      room.reconnectTokens.delete(leavingId);
    } else {
      leavingPlayer.isConnected = false;
    }

    if (room.players.size === 0) {
      this.clearAllTimers(room);
      this.rooms.delete(room.code);
      roomRegistry.unregister(room.code);
      return;
    }

    if (room.hostId === leavingId) {
      const nextHost = Array.from(room.players.values()).find((p) => p.isConnected);
      if (nextHost) {
        leavingPlayer.isHost = false;
        nextHost.isHost = true;
        room.hostId = nextHost.id;
        this.broadcastNotification(
          room,
          `${nextHost.name} es ahora quien dirige la sala.`,
          'info'
        );
      } else {
        this.scheduleHostTransferIfNeeded(room);
      }
    }

    this.scheduleCleanupIfEmpty(room);
    room.stateVersion += 1;
    this.broadcastNotification(room, `${leavingPlayer.name} ha salido de la sala.`, 'warning');
    this.broadcastState(room);
  }

  private handleClose(conn: ClientConn): void {
    this.connections.delete(conn.ws);
    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;
    const player = room.players.get(conn.playerId);
    if (!player) return;

    // Only mark disconnected if no other live socket represents this player
    const stillConnected = Array.from(this.connections.values()).some(
      (c) => c.roomCode === room.code && c.playerId === player.id
    );
    if (stillConnected) return;

    player.isConnected = false;
    room.stateVersion += 1;
    this.scheduleHostTransferIfNeeded(room);
    this.scheduleCleanupIfEmpty(room);
    this.broadcastState(room);
  }

  public shutdown(): void {
    for (const room of this.rooms.values()) {
      this.clearAllTimers(room);
    }
    this.rooms.clear();
    for (const conn of this.connections.values()) {
      try {
        conn.ws.close(1000, 'Server shutdown');
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    this.wss.close();
  }
}
