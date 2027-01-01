import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';
import {
  RARISIMO_ASCENT_MS,
  RARISIMO_AVATARS,
  RARISIMO_CATEGORIES,
  RARISIMO_COUNTDOWN_SECONDS,
  RARISIMO_DEFAULT_CONFIG,
  RARISIMO_GAME_TYPE,
  RARISIMO_IMPACT_MS,
  RARISIMO_MAX_PLAYERS,
  RARISIMO_MIN_PLAYERS,
  RARISIMO_TIERS,
  createEmptyRarityHits,
  getDefaultCometForIndex,
  sanitizeCometStyle,
  type RarisimoAnswerOption,
  type RarisimoCategoryId,
  type RarisimoClientMessage,
  type RarisimoCometStyle,
  type RarisimoConfig,
  type RarisimoLeaderboardRow,
  type RarisimoMissingAnswerReport,
  type RarisimoOwnSubmission,
  type RarisimoPendingFeedback,
  type RarisimoPhase,
  type RarisimoPlayer,
  type RarisimoQuestionRecord,
  type RarisimoRevealEntry,
  type RarisimoRevealPayload,
  type RarisimoReviewAuditRecord,
  type RarisimoRoomState,
  type RarisimoServerMessage,
  type RarisimoTierId,
  type RarisimoValidationSource,
} from '../src/types/rarisimo';
import {
  generateValidatedPool,
  getRarisimoCatalogStats,
  pickNextRarisimoQuestion,
  toPublicQuestion,
} from '../src/data/rarisimo/generator';
import { matchRarisimoAnswer } from '../src/data/rarisimo/matcher';
import { getCanonicalConceptKey } from '../src/data/rarisimo/semanticConcepts';
import { validateAnswerHybrid } from './rarisimoHybridValidator';
import { isAiValidationConfigured } from './rarisimoAiValidator';
import { HOST_REVIEW_TIER_OPTIONS } from './rarisimoScoring';

interface InternalPlayer extends RarisimoPlayer {
  ws: WebSocket | null;
  lastSeenAt: number;
}

interface AcceptedSubmission {
  playerId: string;
  rawText: string;
  answer: RarisimoAnswerOption;
  autoCorrected: boolean;
  correctedFrom?: string;
  submittedAt: number;
  validationSource?: RarisimoValidationSource;
  sitelinksCount?: number;
  interpretedEntity?: string;
  evidenceSummary?: string;
}

interface ProvisionalSubmission {
  playerId: string;
  rawText: string;
  submittedAt: number;
  reason: string;
  status: 'PENDING_ASYNC' | 'HOST_REVIEW';
  interpretedEntity?: string;
}

interface PendingClarification {
  rawText: string;
  originalSubmittedAt: number;
  candidates: { answerId: string; label: string }[];
  reason: string;
}

interface InternalRoom {
  roomCode: string;
  matchId: string;
  createdAt: number;
  phase: RarisimoPhase;
  config: RarisimoConfig;
  players: Map<string, InternalPlayer>;
  hostId: string;
  round: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  currentQuestion: RarisimoQuestionRecord | null;
  submissions: Map<string, AcceptedSubmission>;
  provisionalSubmissions: Map<string, ProvisionalSubmission>;
  pendingClarifications: Map<string, PendingClarification>;
  pendingFeedback: Map<string, RarisimoPendingFeedback>;
  reportConfirmations: Map<string, { text: string; at: number }>;
  missingAnswerReports: RarisimoMissingAnswerReport[];
  correctionLog: RarisimoReviewAuditRecord[];
  revealHistory: Map<number, RarisimoRevealPayload>;
  usedConfigKeys: Set<string>;
  usedSemanticGroups: Set<string>;
  recentTemplateIds: string[];
  recentCategories: RarisimoCategoryId[];
  recentTopicFamilies: string[];
  categoryMatchCounts: Record<string, number>;
  roomCrossMatchKeys: string[];
  roomCrossMatchSemanticGroups: string[];
  lastTemplateId: string | null;
  lastCategory: RarisimoCategoryId | null;
  lastTopicFamily: string | null;
  lastReveal: RarisimoRevealPayload | null;
  finalLeaderboard: RarisimoLeaderboardRow[] | null;
  roundResolved: boolean;
  resolvingRound: boolean;
  advancingRound: boolean;
  validatingPlayerIds: Set<string>;
  inFlightValidations: Set<Promise<void>>;
  notice?: { id: string; text: string; tone: 'info' | 'warn' | 'error' };
  phaseTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  hostTransferTimer: ReturnType<typeof setTimeout> | null;
  processedRequests: Set<string>;
}

const VALID_CATEGORY_IDS = new Set<RarisimoCategoryId>(RARISIMO_CATEGORIES.map((c) => c.id));
const EMPTY_ROOM_TTL_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const HOST_DISCONNECT_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const MAX_PROCESSED_REQUESTS = 500;

function sanitizeName(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return cleaned || 'Jugador';
}

function sanitizeAvatar(raw: string): string {
  const candidate = String(raw || '').trim();
  return (RARISIMO_AVATARS as readonly string[]).includes(candidate)
    ? candidate
    : RARISIMO_AVATARS[0];
}

const ALL_CATEGORY_IDS: RarisimoCategoryId[] = RARISIMO_CATEGORIES.map((c) => c.id);

function assignStableLane(room: InternalRoom): number {
  const used = new Set<number>();
  for (const p of room.players.values()) {
    used.add(p.laneIndex);
  }
  for (let i = 0; i < RARISIMO_MAX_PLAYERS; i++) {
    if (!used.has(i)) return i;
  }
  return room.players.size % RARISIMO_MAX_PLAYERS;
}

function sanitizeConfigPatch(current: RarisimoConfig, patch: Partial<RarisimoConfig>): RarisimoConfig {
  const next: RarisimoConfig = {
    totalRounds: current.totalRounds,
    timerSeconds: current.timerSeconds,
    // RARÍSIMO 4.0: Always mix ALL categories randomly so matches never become repetitive
    categories: [...ALL_CATEGORY_IDS],
    familyFriendlyOnly: current.familyFriendlyOnly,
  };

  if (typeof patch.totalRounds === 'number' && Number.isFinite(patch.totalRounds)) {
    next.totalRounds = Math.max(1, Math.min(30, Math.round(patch.totalRounds)));
  }

  if (typeof patch.timerSeconds === 'number' && Number.isFinite(patch.timerSeconds)) {
    next.timerSeconds = Math.max(10, Math.min(90, Math.round(patch.timerSeconds)));
  }

  if (typeof patch.familyFriendlyOnly === 'boolean') {
    next.familyFriendlyOnly = patch.familyFriendlyOnly;
  }

  return next;
}

function tierRank(tier: RarisimoTierId | null): number {
  return tier ? RARISIMO_TIERS[tier].rank : 0;
}

export class RarisimoServer {
  public readonly wss: WebSocketServer;
  private rooms = new Map<string, InternalRoom>();
  private socketMeta = new Map<WebSocket, { roomCode: string; playerId: string }>();
  private recentCrossMatchConfigKeys: string[] = [];
  private recentCrossMatchSemanticGroups: string[] = [];
  private static readonly MAX_CROSS_MATCH_KEYS = 90;
  private static readonly MAX_CROSS_MATCH_SEMANTIC = 60;
  private static readonly MAX_ROOM_HISTORY_KEYS = 90;
  private static readonly MAX_ROOM_HISTORY_SEMANTIC = 60;
  private static readonly HISTORY_SNAPSHOT_NS = 'rarisimo-recent-history';

  constructor(existingWss?: WebSocketServer) {
    this.wss = existingWss ?? new WebSocketServer({ noServer: true });
    this.loadCrossMatchHistory();
    this.wss.on('connection', (ws) => this.handleConnection(ws));
  }

  private loadCrossMatchHistory(): void {
    const saved = roomSessionStore.loadSnapshot<{
      configKeys?: unknown;
      semanticGroups?: unknown;
    }>(RarisimoServer.HISTORY_SNAPSHOT_NS);
    if (!saved) return;
    if (Array.isArray(saved.configKeys)) {
      this.recentCrossMatchConfigKeys = saved.configKeys
        .filter((x): x is string => typeof x === 'string' && x.length > 0)
        .slice(-RarisimoServer.MAX_CROSS_MATCH_KEYS);
    }
    if (Array.isArray(saved.semanticGroups)) {
      this.recentCrossMatchSemanticGroups = saved.semanticGroups
        .filter((x): x is string => typeof x === 'string' && x.length > 0)
        .slice(-RarisimoServer.MAX_CROSS_MATCH_SEMANTIC);
    }
  }

  private recordCrossMatchQuestion(q: RarisimoQuestionRecord): void {
    this.recentCrossMatchConfigKeys = [
      ...this.recentCrossMatchConfigKeys.filter((k) => k !== q.configKey),
      q.configKey,
    ].slice(-RarisimoServer.MAX_CROSS_MATCH_KEYS);

    if (q.semanticGroup) {
      this.recentCrossMatchSemanticGroups = [
        ...this.recentCrossMatchSemanticGroups.filter((g) => g !== q.semanticGroup),
        q.semanticGroup,
      ].slice(-RarisimoServer.MAX_CROSS_MATCH_SEMANTIC);
    }

    roomSessionStore.saveSnapshot(RarisimoServer.HISTORY_SNAPSHOT_NS, {
      configKeys: this.recentCrossMatchConfigKeys,
      semanticGroups: this.recentCrossMatchSemanticGroups,
      updatedAt: Date.now(),
    });
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getRoomInfo(rawCode: string): {
    roomId: string;
    roomCode: string;
    code: string;
    gameType: typeof RARISIMO_GAME_TYPE;
    hostId: string;
    phase: RarisimoPhase;
    playersCount: number;
    maxPlayers: number;
    isFull: boolean;
    playerIds: string[];
    createdAt: number;
  } | null {
    const code = String(rawCode || '').toUpperCase().trim();
    const room = this.rooms.get(code);
    if (!room) return null;
    return {
      roomId: room.roomCode,
      roomCode: room.roomCode,
      code: room.roomCode,
      gameType: RARISIMO_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: RARISIMO_MAX_PLAYERS,
      isFull: room.players.size >= RARISIMO_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
      createdAt: room.createdAt,
    };
  }

  public createRoomDirect(
    hostPlayer: { id: string; name: string; avatar?: string; color?: string; comet?: RarisimoCometStyle },
    config?: Partial<RarisimoConfig>,
  ): {
    code: string;
    hostId: string;
    phase: RarisimoPhase;
    players: Map<string, InternalPlayer>;
  } {
    const room = this.createRoom(hostPlayer.name);
    if (config) {
      room.config = sanitizeConfigPatch(room.config, config);
    }
    const now = Date.now();
    const hostId = String(hostPlayer.id || randomUUID()).trim() || randomUUID();
    room.hostId = hostId;
    room.players.set(hostId, {
      id: hostId,
      name: sanitizeName(hostPlayer.name),
      avatar: sanitizeAvatar(hostPlayer.avatar || RARISIMO_AVATARS[0]),
      comet: sanitizeCometStyle(hostPlayer.comet, getDefaultCometForIndex(0)),
      laneIndex: 0,
      score: 0,
      connected: false, // Will flip to true upon WS JOIN_ROOM
      isHost: true,
      joinedAt: now,
      lastSeenAt: now,
      hasSubmitted: false,
      rarityHits: createEmptyRarityHits(),
      validCount: 0,
      invalidCount: 0,
      bestTier: null,
      bestPoints: 0,
      ws: null,
    });
    return {
      code: room.roomCode,
      hostId: room.hostId,
      phase: room.phase,
      players: room.players,
    };
  }

  public getRoomSummary(code: string): {
    roomCode: string;
    playerCount: number;
    maxPlayers: number;
    phase: RarisimoPhase;
    exists: boolean;
  } | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    return {
      roomCode: room.roomCode,
      playerCount: room.players.size,
      maxPlayers: RARISIMO_MAX_PLAYERS,
      phase: room.phase,
      exists: true,
    };
  }

  public getMissingAnswerReports(code: string): RarisimoMissingAnswerReport[] {
    const room = this.rooms.get(code.toUpperCase());
    return room ? [...room.missingAnswerReports] : [];
  }

  public createRoom(hostName?: string, preferredCode?: string): InternalRoom {
    let code = preferredCode?.toUpperCase().trim() || '';
    if (!code || this.rooms.has(code)) {
      code = roomRegistry.generateCode();
    }
    const existing = this.rooms.get(code);
    if (existing) return existing;

    const now = Date.now();
    const room: InternalRoom = {
      roomCode: code,
      matchId: randomUUID(),
      createdAt: now,
      phase: 'LOBBY',
      config: { ...RARISIMO_DEFAULT_CONFIG, categories: [...RARISIMO_DEFAULT_CONFIG.categories] },
      players: new Map(),
      hostId: '',
      round: 0,
      phaseStartedAt: now,
      phaseEndsAt: 0,
      currentQuestion: null,
      submissions: new Map(),
      provisionalSubmissions: new Map(),
      pendingClarifications: new Map(),
      pendingFeedback: new Map(),
      reportConfirmations: new Map(),
      missingAnswerReports: [],
      correctionLog: [],
      revealHistory: new Map(),
      usedConfigKeys: new Set(),
      usedSemanticGroups: new Set(),
      recentTemplateIds: [],
      recentCategories: [],
      recentTopicFamilies: [],
      categoryMatchCounts: {},
      roomCrossMatchKeys: [],
      roomCrossMatchSemanticGroups: [],
      lastTemplateId: null,
      lastCategory: null,
      lastTopicFamily: null,
      lastReveal: null,
      finalLeaderboard: null,
      roundResolved: false,
      resolvingRound: false,
      advancingRound: false,
      validatingPlayerIds: new Set(),
      inFlightValidations: new Set(),
      phaseTimer: null,
      cleanupTimer: null,
      hostTransferTimer: null,
      processedRequests: new Set(),
    };

    this.rooms.set(code, room);
    roomRegistry.register(code, RARISIMO_GAME_TYPE, RARISIMO_GAME_TYPE);
    this.scheduleEmptyCleanup(room);
    return room;
  }

  public hasRoom(code: string): boolean {
    return this.rooms.has(code.toUpperCase());
  }

  public getAllRoomCodes(): string[] {
    return Array.from(this.rooms.keys());
  }

  public destroy(): void {
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
      for (const p of room.players.values()) {
        try {
          p.ws?.close();
        } catch {
          // ignore
        }
      }
      roomRegistry.unregister(room.roomCode);
    }
    this.rooms.clear();
    this.socketMeta.clear();
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
  }

  private scheduleEmptyCleanup(room: InternalRoom): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected) {
        this.clearRoomTimers(room);
        this.rooms.delete(room.roomCode);
        roomRegistry.unregister(room.roomCode);
        roomSessionStore.clearRoom(room.roomCode);
      }
    }, EMPTY_ROOM_TTL_MS);
    room.cleanupTimer.unref?.();
  }

  private setNotice(room: InternalRoom, text: string, tone: 'info' | 'warn' | 'error' = 'info'): void {
    room.notice = { id: randomUUID(), text, tone };
  }

  private send(ws: WebSocket | null, msg: RarisimoServerMessage): void {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore send errors on closing sockets
    }
  }

  private sendError(ws: WebSocket, code: string, message: string, requestId?: string): void {
    this.send(ws, { type: 'ERROR', code, message, requestId });
  }

  private buildPublicStateForPlayer(room: InternalRoom, playerId: string): RarisimoRoomState {
    const submittedIds = Array.from(
      new Set([...room.submissions.keys(), ...room.provisionalSubmissions.keys()]),
    );
    const players: RarisimoPlayer[] = Array.from(room.players.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        comet: { ...p.comet },
        laneIndex: p.laneIndex,
        score: p.score,
        connected: p.connected,
        isHost: p.id === room.hostId,
        joinedAt: p.joinedAt,
        hasSubmitted: room.submissions.has(p.id) || room.provisionalSubmissions.has(p.id),
        rarityHits: { ...p.rarityHits },
        validCount: p.validCount,
        invalidCount: p.invalidCount,
        bestTier: p.bestTier,
        bestPoints: p.bestPoints,
      }));

    const sub = room.submissions.get(playerId);
    const prov = room.provisionalSubmissions.get(playerId);
    const ownSubmission: RarisimoOwnSubmission | null = sub
      ? {
          rawText: sub.rawText,
          acceptedLabel: sub.answer.label,
          autoCorrected: sub.autoCorrected,
          correctedFrom: sub.correctedFrom,
          submittedAt: sub.submittedAt,
          locked: true,
          validationSource: sub.validationSource ?? 'LOCAL',
          sitelinksCount: sub.sitelinksCount,
          interpretedEntity: sub.interpretedEntity,
        }
      : prov
      ? {
          rawText: prov.rawText,
          acceptedLabel: prov.rawText,
          autoCorrected: false,
          submittedAt: prov.submittedAt,
          locked: true,
          provisional: true,
          pendingStatus: prov.status,
          interpretedEntity: prov.interpretedEntity,
        }
      : null;

    const pendingFeedback = room.pendingFeedback.get(playerId) ?? null;
    const reportConfirmation = room.reportConfirmations.get(playerId) ?? null;

    const availablePool = generateValidatedPool(room.config.categories, room.config.familyFriendlyOnly);

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      config: { ...room.config, categories: [...room.config.categories] },
      players,
      hostId: room.hostId,
      round: room.round,
      totalRounds: room.config.totalRounds,
      phaseStartedAt: room.phaseStartedAt,
      phaseEndsAt: room.phaseEndsAt,
      serverNow: Date.now(),
      // STRICT SECURITY: NEVER send question.answers before ROUND_REVEAL
      currentQuestion: room.currentQuestion ? toPublicQuestion(room.currentQuestion) : null,
      ownSubmission,
      pendingFeedback,
      reportConfirmation,
      lastReveal:
        room.phase === 'ROUND_ASCENT' ||
        room.phase === 'ROUND_REVEAL' ||
        room.phase === 'PLANET_IMPACT'
          ? room.lastReveal
          : null,
      finalLeaderboard:
        room.phase === 'PLANET_IMPACT' || room.phase === 'FINAL_RESULTS'
          ? room.finalLeaderboard
          : null,
      submittedPlayerIds: submittedIds,
      ownValidating: room.validatingPlayerIds.has(playerId),
      awaitingHostAdvance: room.phase === 'ROUND_REVEAL',
      availableQuestionCount: availablePool.length,
      catalogStats: getRarisimoCatalogStats(),
      notice: room.notice,
      matchId: room.matchId,
      aiValidationEnabled: isAiValidationConfigured(),
      correctionLog: room.correctionLog.slice(-15),
    };
  }

  private broadcastState(room: InternalRoom): void {
    for (const p of room.players.values()) {
      if (p.ws && p.connected) {
        this.send(p.ws, {
          type: 'ROOM_STATE',
          state: this.buildPublicStateForPlayer(room, p.id),
        });
      }
    }
  }

  private handleConnection(ws: WebSocket): void {
    ws.on('message', (raw) => {
      let msg: RarisimoClientMessage;
      try {
        msg = JSON.parse(String(raw)) as RarisimoClientMessage;
      } catch {
        this.sendError(ws, 'BAD_JSON', 'Mensaje inválido.');
        return;
      }
      this.handleMessage(ws, msg);
    });

    ws.on('close', () => this.handleClose(ws));
    ws.on('error', () => {
      // handled on close
    });
  }

  private recordRequestId(room: InternalRoom, reqId?: string): boolean {
    if (!reqId) return false;
    if (room.processedRequests.has(reqId)) return true;
    room.processedRequests.add(reqId);
    if (room.processedRequests.size > MAX_PROCESSED_REQUESTS) {
      const first = room.processedRequests.values().next().value;
      if (first) room.processedRequests.delete(first);
    }
    return false;
  }

  private handleMessage(ws: WebSocket, msg: RarisimoClientMessage): void {
    if (msg.type === 'PING') {
      this.send(ws, { type: 'PONG', serverNow: Date.now() });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      this.handleJoinRoom(ws, msg);
      return;
    }

    const meta = this.socketMeta.get(ws);
    if (!meta) {
      this.sendError(ws, 'NOT_IN_ROOM', 'No estás conectado a ninguna sala.');
      return;
    }

    const room = this.rooms.get(meta.roomCode);
    if (!room) {
      this.sendError(ws, 'ROOM_NOT_FOUND', 'La sala ya no existe.');
      return;
    }

    const player = room.players.get(meta.playerId);
    if (!player) {
      this.sendError(ws, 'PLAYER_NOT_FOUND', 'Jugador no encontrado en la sala.');
      return;
    }
    player.lastSeenAt = Date.now();

    if (msg.requestId && this.recordRequestId(room, msg.requestId)) {
      this.broadcastState(room);
      return;
    }

    switch (msg.type) {
      case 'UPDATE_AVATAR':
        this.handleUpdateAvatar(room, player, msg.avatar);
        break;
      case 'UPDATE_COMET':
        this.handleUpdateComet(room, player, msg.comet);
        break;
      case 'UPDATE_CONFIG':
        this.handleUpdateConfig(room, player, ws, msg.config, msg.requestId);
        break;
      case 'START_GAME':
        this.handleStartGame(room, player, ws, msg.requestId);
        break;
      case 'SUBMIT_ANSWER':
        void this.handleSubmitAnswer(room, player, ws, msg.text, msg.requestId).catch(() => {
          room.validatingPlayerIds.delete(player.id);
          this.sendError(ws, 'VALIDATION_ERROR', 'No se pudo comprobar ahora. Inténtalo de nuevo.', msg.requestId);
        });
        break;
      case 'SUBMIT_PROVISIONAL':
        this.handleSubmitProvisional(room, player, ws, msg.text, msg.requestId);
        break;
      case 'CONFIRM_CLARIFICATION':
        void this.handleConfirmClarification(room, player, ws, msg.answerId, msg.requestId).catch(() => {
          this.sendError(ws, 'VALIDATION_ERROR', 'No se pudo confirmar ahora. Inténtalo de nuevo.', msg.requestId);
        });
        break;
      case 'CANCEL_CLARIFICATION':
        this.handleCancelClarification(room, player);
        break;
      case 'REPORT_MISSING_ANSWER':
        this.handleReportMissingAnswer(room, player, msg.text, msg.note);
        break;
      case 'HOST_REVIEW_ANSWER':
        this.handleHostReviewAnswer(room, player, ws, msg);
        break;
      case 'SKIP_REVEAL':
        if (player.id === room.hostId && room.phase === 'ROUND_REVEAL') {
          this.advanceAfterReveal(room);
        }
        break;
      case 'SKIP_IMPACT':
        if (player.id === room.hostId && room.phase === 'PLANET_IMPACT') {
          this.enterFinalResults(room);
        }
        break;
      case 'NEXT_ROUND':
        if (player.id === room.hostId && room.phase === 'ROUND_REVEAL') {
          this.advanceAfterReveal(room);
        }
        break;
      case 'PLAY_AGAIN':
        if (player.id === room.hostId) {
          this.handlePlayAgain(room, ws, msg.requestId);
        }
        break;
      case 'RETURN_TO_LOBBY':
        if (player.id === room.hostId) {
          this.handleReturnToLobby(room);
        }
        break;
      case 'LEAVE_ROOM':
        this.handleLeaveRoom(ws, room, player);
        break;
    }
  }

  private handleJoinRoom(
    ws: WebSocket,
    msg: Extract<RarisimoClientMessage, { type: 'JOIN_ROOM' }>,
  ): void {
    const code = String(msg.roomCode || '').trim().toUpperCase();
    if (!code) {
      this.sendError(ws, 'INVALID_CODE', 'Código de sala inválido.', msg.requestId);
      return;
    }

    let room = this.rooms.get(code);
    if (!room) {
      // Allow re-creating if roomCode exists in registry or first host joins directly
      room = this.createRoom(msg.name, code);
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    const playerId = String(msg.playerId || randomUUID()).trim() || randomUUID();
    const existing = room.players.get(playerId);

    if (existing) {
      if (!roomSessionStore.verifyToken(room.roomCode, existing.id, msg.reconnectToken, true)) {
        this.sendError(ws, 'INVALID_RECONNECT_TOKEN', 'Credencial de reconexión no válida.', msg.requestId);
        return;
      }
      // Reconnection — preserve all scores, stats, comet customization, submissions, and host status!
      existing.ws = ws;
      existing.connected = true;
      existing.lastSeenAt = Date.now();
      if (msg.name) existing.name = sanitizeName(msg.name);
      if (!existing.avatar && msg.avatar) existing.avatar = sanitizeAvatar(msg.avatar);
      if (!existing.comet && msg.comet) {
        existing.comet = sanitizeCometStyle(msg.comet, getDefaultCometForIndex(existing.laneIndex));
      }
      this.socketMeta.set(ws, { roomCode: room.roomCode, playerId: existing.id });

      if (existing.id === room.hostId && room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }

      const freshToken = roomSessionStore.issueToken(room.roomCode, existing.id);
      this.send(ws, {
        type: 'SESSION_TOKEN',
        roomCode: room.roomCode,
        playerId: existing.id,
        token: freshToken,
      });
      this.setNotice(room, `${existing.name} se ha reconectado.`, 'info');
      this.broadcastState(room);
      return;
    }

    if (room.players.size >= RARISIMO_MAX_PLAYERS) {
      this.sendError(
        ws,
        'ROOM_FULL',
        `La sala está llena (máximo ${RARISIMO_MAX_PLAYERS} jugadores).`,
        msg.requestId,
      );
      return;
    }

    const now = Date.now();
    const laneIndex = assignStableLane(room);
    const newPlayer: InternalPlayer = {
      id: playerId,
      name: sanitizeName(msg.name),
      avatar: sanitizeAvatar(msg.avatar || RARISIMO_AVATARS[0]),
      comet: sanitizeCometStyle(msg.comet, getDefaultCometForIndex(laneIndex)),
      laneIndex,
      score: 0,
      connected: true,
      isHost: room.players.size === 0 || !room.hostId,
      joinedAt: now,
      lastSeenAt: now,
      hasSubmitted: false,
      rarityHits: createEmptyRarityHits(),
      validCount: 0,
      invalidCount: 0,
      bestTier: null,
      bestPoints: 0,
      ws,
    };

    room.players.set(playerId, newPlayer);
    if (!room.hostId) {
      room.hostId = playerId;
    }
    this.socketMeta.set(ws, { roomCode: room.roomCode, playerId });

    const token = roomSessionStore.issueToken(room.roomCode, playerId);
    this.send(ws, { type: 'SESSION_TOKEN', roomCode: room.roomCode, playerId, token });
    this.setNotice(room, `${newPlayer.name} se unió a la sala.`, 'info');
    this.broadcastState(room);
  }

  private handleUpdateAvatar(
    room: InternalRoom,
    player: InternalPlayer,
    rawAvatar: string,
  ): void {
    const clean = sanitizeAvatar(rawAvatar);
    if (player.avatar === clean) return;
    player.avatar = clean;
    this.broadcastState(room);
  }

  private handleUpdateComet(
    room: InternalRoom,
    player: InternalPlayer,
    rawComet: RarisimoCometStyle,
  ): void {
    const clean = sanitizeCometStyle(rawComet, player.comet);
    if (
      player.comet.color === clean.color &&
      player.comet.core === clean.core &&
      player.comet.trail === clean.trail
    ) {
      return;
    }
    player.comet = clean;
    this.broadcastState(room);
  }

  private handleUpdateConfig(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    patch: Partial<RarisimoConfig>,
    requestId?: string,
  ): void {
    if (player.id !== room.hostId) {
      this.sendError(ws, 'NOT_HOST', 'Solo el anfitrión puede cambiar la configuración.', requestId);
      return;
    }
    if (room.phase !== 'LOBBY') {
      this.sendError(ws, 'WRONG_PHASE', 'Solo puedes editar ajustes en la sala de espera.', requestId);
      return;
    }
    room.config = sanitizeConfigPatch(room.config, patch);
    this.broadcastState(room);
  }

  private handleStartGame(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    requestId?: string,
  ): void {
    if (player.id !== room.hostId) {
      this.sendError(ws, 'NOT_HOST', 'Solo el anfitrión puede iniciar la partida.', requestId);
      return;
    }
    if (room.phase !== 'LOBBY') return;

    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    if (connectedCount < RARISIMO_MIN_PLAYERS) {
      this.sendError(
        ws,
        'NOT_ENOUGH_PLAYERS',
        `Se necesitan al menos ${RARISIMO_MIN_PLAYERS} jugadores para empezar.`,
        requestId,
      );
      return;
    }

    const pool = generateValidatedPool(room.config.categories, room.config.familyFriendlyOnly);
    if (pool.length < 1) {
      this.sendError(
        ws,
        'NO_QUESTIONS',
        'No hay preguntas validadas disponibles para esa combinación de filtros.',
        requestId,
      );
      return;
    }

    // Clamp rounds to available validated question pool
    if (room.config.totalRounds > pool.length) {
      room.config.totalRounds = pool.length;
    }

    this.resetMatchScores(room);
    this.startNextRound(room);
  }

  private resetMatchScores(room: InternalRoom): void {
    room.matchId = randomUUID();
    room.round = 0;
    room.usedConfigKeys.clear();
    room.usedSemanticGroups.clear();
    room.recentTemplateIds = [];
    room.recentCategories = [];
    room.recentTopicFamilies = [];
    room.categoryMatchCounts = {};
    room.lastTemplateId = null;
    room.lastCategory = null;
    room.lastTopicFamily = null;
    room.lastReveal = null;
    room.finalLeaderboard = null;
    room.submissions.clear();
    room.provisionalSubmissions.clear();
    room.pendingClarifications.clear();
    room.pendingFeedback.clear();
    room.reportConfirmations.clear();
    room.correctionLog = [];
    room.revealHistory.clear();
    room.validatingPlayerIds.clear();
    room.inFlightValidations.clear();
    room.roundResolved = false;
    room.resolvingRound = false;
    room.advancingRound = false;

    for (const p of room.players.values()) {
      p.score = 0;
      p.hasSubmitted = false;
      p.rarityHits = createEmptyRarityHits();
      p.validCount = 0;
      p.invalidCount = 0;
      p.bestTier = null;
      p.bestPoints = 0;
    }
  }

  private startNextRound(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }

    const combinedCrossKeys = new Set<string>([
      ...this.recentCrossMatchConfigKeys,
      ...room.roomCrossMatchKeys,
    ]);
    const combinedCrossSem = new Set<string>([
      ...this.recentCrossMatchSemanticGroups,
      ...room.roomCrossMatchSemanticGroups,
    ]);

    const nextQuestion = pickNextRarisimoQuestion({
      categories: room.config.categories,
      familyFriendlyOnly: room.config.familyFriendlyOnly,
      usedConfigKeys: room.usedConfigKeys,
      usedSemanticGroups: room.usedSemanticGroups,
      lastTemplateId: room.lastTemplateId,
      lastCategory: room.lastCategory,
      lastTopicFamily: room.lastTopicFamily,
      recentTemplateIds: room.recentTemplateIds,
      recentCategories: room.recentCategories,
      recentTopicFamilies: room.recentTopicFamilies,
      categoryMatchCounts: room.categoryMatchCounts,
      crossMatchRecentConfigKeys: combinedCrossKeys,
      crossMatchRecentSemanticGroups: combinedCrossSem,
    });

    if (!nextQuestion) {
      this.enterPlanetImpact(room);
      return;
    }

    room.round += 1;
    room.currentQuestion = nextQuestion;
    room.usedConfigKeys.add(nextQuestion.configKey);
    if (nextQuestion.semanticGroup) {
      room.usedSemanticGroups.add(nextQuestion.semanticGroup);
    }
    room.roomCrossMatchKeys = [
      ...room.roomCrossMatchKeys.filter((k) => k !== nextQuestion.configKey),
      nextQuestion.configKey,
    ].slice(-RarisimoServer.MAX_ROOM_HISTORY_KEYS);
    if (nextQuestion.semanticGroup) {
      room.roomCrossMatchSemanticGroups = [
        ...room.roomCrossMatchSemanticGroups.filter((g) => g !== nextQuestion.semanticGroup),
        nextQuestion.semanticGroup,
      ].slice(-RarisimoServer.MAX_ROOM_HISTORY_SEMANTIC);
    }
    this.recordCrossMatchQuestion(nextQuestion);
    const topicFamily = nextQuestion.topicFamily ?? `cat:${nextQuestion.category}`;
    room.lastTemplateId = nextQuestion.templateId;
    room.lastCategory = nextQuestion.category;
    room.lastTopicFamily = topicFamily;
    room.recentTemplateIds = [...room.recentTemplateIds.slice(-5), nextQuestion.templateId];
    room.recentCategories = [...room.recentCategories.slice(-5), nextQuestion.category];
    room.recentTopicFamilies = [...room.recentTopicFamilies.slice(-5), topicFamily];
    room.categoryMatchCounts[nextQuestion.category] =
      (room.categoryMatchCounts[nextQuestion.category] ?? 0) + 1;
    room.submissions.clear();
    room.provisionalSubmissions.clear();
    room.pendingClarifications.clear();
    room.pendingFeedback.clear();
    room.reportConfirmations.clear();
    room.validatingPlayerIds.clear();
    room.inFlightValidations.clear();
    room.lastReveal = null;
    room.roundResolved = false;
    room.resolvingRound = false;
    room.advancingRound = false;

    for (const p of room.players.values()) {
      p.hasSubmitted = false;
    }

    const now = Date.now();
    room.phase = 'COUNTDOWN';
    room.phaseStartedAt = now;
    room.phaseEndsAt = now + RARISIMO_COUNTDOWN_SECONDS * 1000;
    room.notice = undefined;
    this.broadcastState(room);

    room.phaseTimer = setTimeout(() => {
      this.enterQuestionActive(room);
    }, RARISIMO_COUNTDOWN_SECONDS * 1000);
    room.phaseTimer.unref?.();
  }

  private enterQuestionActive(room: InternalRoom): void {
    if (room.phase !== 'COUNTDOWN' || !room.currentQuestion) return;
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }

    const now = Date.now();
    room.phase = 'QUESTION_ACTIVE';
    room.phaseStartedAt = now;
    room.phaseEndsAt = now + room.config.timerSeconds * 1000;
    this.broadcastState(room);

    room.phaseTimer = setTimeout(() => {
      void this.resolveRoundWhenReady(room);
    }, room.config.timerSeconds * 1000);
    room.phaseTimer.unref?.();
  }

  private async resolveRoundWhenReady(room: InternalRoom): Promise<void> {
    if (room.roundResolved || room.resolvingRound) return;
    // Wait up to 7s for in-flight hybrid validations so API latency never punishes players!
    if (room.inFlightValidations.size > 0) {
      const pending = Array.from(room.inFlightValidations);
      await Promise.race([
        Promise.allSettled(pending),
        new Promise((r) => setTimeout(r, 7000)),
      ]);
    }
    this.resolveRound(room);
  }

  private async handleSubmitAnswer(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    text: string,
    requestId?: string,
  ): Promise<void> {
    if (room.phase !== 'QUESTION_ACTIVE' || !room.currentQuestion || room.roundResolved) {
      this.sendError(ws, 'NOT_ACCEPTING', 'Ahora mismo no se aceptan respuestas.', requestId);
      return;
    }
    if (room.submissions.has(player.id) || room.provisionalSubmissions.has(player.id)) {
      this.sendError(ws, 'ALREADY_SUBMITTED', 'Ya enviaste y bloqueaste tu respuesta.', requestId);
      return;
    }
    if (room.validatingPlayerIds.has(player.id)) {
      return;
    }

    const question = room.currentQuestion;
    const matchId = room.matchId;
    const rawText = String(text || '').trim().slice(0, 80);
    const now = Date.now();
    const match = matchRarisimoAnswer(question, rawText);

    if (match.status === 'VALID' && match.answer) {
      room.pendingClarifications.delete(player.id);
      room.pendingFeedback.delete(player.id);
      this.acceptSubmission(
        room,
        player,
        rawText,
        match.answer,
        match.autoCorrected,
        match.correctedFrom,
        now,
        match.validationSource ?? 'LOCAL',
        match.sitelinksCount,
        match.interpretedEntity,
        match.evidence?.[0],
      );
      return;
    }

    if (match.status === 'NEEDS_CLARIFICATION' && match.candidates && match.candidates.length > 0) {
      const prevClar = room.pendingClarifications.get(player.id);
      const originalSubmittedAt = prevClar?.originalSubmittedAt ?? now;
      room.pendingClarifications.set(player.id, {
        rawText,
        originalSubmittedAt,
        candidates: match.candidates,
        reason: match.reason || '¿Querías decir...?',
      });
      room.pendingFeedback.set(player.id, {
        status: 'NEEDS_CLARIFICATION',
        rawText,
        reason: match.reason || '¿Querías decir...?',
        candidates: match.candidates,
        originalSubmittedAt,
      });
      this.broadcastState(room);
      return;
    }

    if (match.status === 'UNVERIFIED' && !question.isCompleteUniverse) {
      room.pendingClarifications.delete(player.id);
      room.pendingFeedback.delete(player.id);
      room.validatingPlayerIds.add(player.id);
      this.broadcastState(room);

      const task = (async () => {
        let extMatch;
        let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
        try {
          const timeoutPromise = new Promise<{
            status: 'UNVERIFIED';
            autoCorrected: false;
            reason: string;
            provisionalAllowed: true;
          }>((resolve) => {
            timeoutHandle = setTimeout(
              () =>
                resolve({
                  status: 'UNVERIFIED',
                  autoCorrected: false,
                  reason: 'La comprobación tardó demasiado. Puedes enviarla como provisional o probar otra.',
                  provisionalAllowed: true,
                }),
              6500,
            );
          });
          extMatch = await Promise.race([
            validateAnswerHybrid(question, rawText, { playerId: player.id }),
            timeoutPromise,
          ]);
        } catch {
          extMatch = {
            status: 'UNVERIFIED' as const,
            autoCorrected: false,
            reason: 'Estamos comprobando tu respuesta. Puedes enviarla como provisional o probar otra.',
            provisionalAllowed: true,
          };
        } finally {
          if (timeoutHandle) clearTimeout(timeoutHandle);
          room.validatingPlayerIds.delete(player.id);
        }

        if (
          room.matchId !== matchId ||
          room.phase !== 'QUESTION_ACTIVE' ||
          room.roundResolved ||
          room.currentQuestion?.id !== question.id ||
          !room.players.has(player.id) ||
          room.submissions.has(player.id) ||
          room.provisionalSubmissions.has(player.id)
        ) {
          return;
        }

        if (extMatch.status === 'VALID' && extMatch.answer) {
          this.acceptSubmission(
            room,
            player,
            rawText,
            extMatch.answer,
            extMatch.autoCorrected,
            extMatch.correctedFrom,
            now,
            extMatch.validationSource ?? 'AI_VERIFIED',
            extMatch.sitelinksCount,
            extMatch.interpretedEntity,
            extMatch.evidence?.[0],
          );
          return;
        }

        if (extMatch.status === 'NEEDS_CLARIFICATION' && extMatch.candidates && extMatch.candidates.length > 0) {
          room.pendingClarifications.set(player.id, {
            rawText,
            originalSubmittedAt: now,
            candidates: extMatch.candidates,
            reason: extMatch.reason || '¿Querías decir...?',
          });
          room.pendingFeedback.set(player.id, {
            status: 'NEEDS_CLARIFICATION',
            rawText,
            reason: extMatch.reason || '¿Querías decir...?',
            candidates: extMatch.candidates,
            originalSubmittedAt: now,
            interpretedEntity: extMatch.interpretedEntity,
          });
          this.broadcastState(room);
          return;
        }

        if (extMatch.status === 'INVALID') {
          player.invalidCount += 1;
          room.pendingFeedback.set(player.id, {
            status: 'INVALID',
            rawText,
            reason: extMatch.reason || 'Esa respuesta no cumple la pregunta. Prueba otra.',
            originalSubmittedAt: now,
          });
          this.broadcastState(room);
          return;
        }

        room.pendingFeedback.set(player.id, {
          status: 'UNVERIFIED',
          rawText,
          reason: extMatch.reason || 'Estamos comprobando tu respuesta.',
          originalSubmittedAt: now,
          provisionalAllowed: extMatch.provisionalAllowed !== false,
          interpretedEntity: extMatch.interpretedEntity,
        });
        this.broadcastState(room);
      })();

      room.inFlightValidations.add(task);
      void task.finally(() => room.inFlightValidations.delete(task));
      await task;
      return;
    }

    if (match.status === 'UNVERIFIED') {
      room.pendingClarifications.delete(player.id);
      room.pendingFeedback.set(player.id, {
        status: 'UNVERIFIED',
        rawText,
        reason: 'Estamos comprobando tu respuesta.',
        originalSubmittedAt: now,
        provisionalAllowed: true,
      });
      this.broadcastState(room);
      return;
    }

    player.invalidCount += 1;
    room.pendingClarifications.delete(player.id);
    room.pendingFeedback.set(player.id, {
      status: 'INVALID',
      rawText,
      reason: match.reason || 'Esa respuesta no cumple la pregunta. Prueba otra.',
      originalSubmittedAt: now,
    });
    this.broadcastState(room);
  }

  /**
   * Lets a player provisionally lock a plausible unresolved answer so they are
   * NEVER unfairly penalized with 0 m due to lookup failures or network timeouts.
   */
  private handleSubmitProvisional(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    text: string,
    requestId?: string,
  ): void {
    if (room.phase !== 'QUESTION_ACTIVE' || !room.currentQuestion || room.roundResolved) {
      this.sendError(ws, 'NOT_ACCEPTING', 'Ahora mismo no se aceptan respuestas.', requestId);
      return;
    }
    if (room.submissions.has(player.id) || room.provisionalSubmissions.has(player.id)) {
      return;
    }
    const rawText = String(text || '').trim().slice(0, 80);
    if (!rawText || rawText.length < 2 || room.currentQuestion.isCompleteUniverse) {
      this.sendError(ws, 'INVALID_PROVISIONAL', 'Esa respuesta no admite envío provisional.', requestId);
      return;
    }

    const prevFb = room.pendingFeedback.get(player.id);
    const submittedAt = prevFb?.originalSubmittedAt ?? Date.now();
    room.pendingClarifications.delete(player.id);
    room.pendingFeedback.delete(player.id);
    room.provisionalSubmissions.set(player.id, {
      playerId: player.id,
      rawText,
      submittedAt,
      reason: 'Pendiente de revisión al finalizar la ronda.',
      status: 'HOST_REVIEW',
      interpretedEntity: prevFb?.interpretedEntity,
    });
    player.hasSubmitted = true;

    const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
    const allSubmitted =
      connectedPlayers.length > 0 &&
      connectedPlayers.every((p) => room.submissions.has(p.id) || room.provisionalSubmissions.has(p.id));
    if (allSubmitted) {
      void this.resolveRoundWhenReady(room);
    } else {
      this.broadcastState(room);
    }
  }

  private async handleConfirmClarification(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    answerId: string,
    requestId?: string,
  ): Promise<void> {
    if (room.phase !== 'QUESTION_ACTIVE' || !room.currentQuestion) {
      this.sendError(ws, 'NOT_ACCEPTING', 'El tiempo de respuesta terminó.', requestId);
      return;
    }
    if (room.submissions.has(player.id) || room.provisionalSubmissions.has(player.id)) return;

    const pending = room.pendingClarifications.get(player.id);
    if (!pending) {
      this.sendError(ws, 'NO_PENDING', 'No hay ninguna aclaración pendiente.', requestId);
      return;
    }

    const candidate = pending.candidates.find((c) => c.answerId === answerId);
    if (!candidate) {
      this.sendError(ws, 'INVALID_CANDIDATE', 'Opción de confirmación inválida.', requestId);
      return;
    }

    // AI-suggested disambiguation candidate -> route back through full hybrid validation!
    if (answerId.startsWith('ai_cand_')) {
      room.pendingClarifications.delete(player.id);
      room.pendingFeedback.delete(player.id);
      await this.handleSubmitAnswer(room, player, ws, candidate.label, requestId);
      return;
    }

    const answer = room.currentQuestion.answers.find((a) => a.id === answerId);
    if (!answer) {
      this.sendError(ws, 'INVALID_CANDIDATE', 'Opción de confirmación inválida.', requestId);
      return;
    }

    room.pendingClarifications.delete(player.id);
    room.pendingFeedback.delete(player.id);

    this.acceptSubmission(
      room,
      player,
      pending.rawText,
      answer,
      true,
      pending.rawText,
      pending.originalSubmittedAt,
      'LOCAL',
      undefined,
      answer.label,
    );
  }

  private handleCancelClarification(room: InternalRoom, player: InternalPlayer): void {
    room.pendingClarifications.delete(player.id);
    room.pendingFeedback.delete(player.id);
    this.broadcastState(room);
  }

  /**
   * Authoritative, audited host review for PENDING_REVIEW entries on ROUND_REVEAL.
   * Updates scores, ranks, leader, and broadcasts a transparent correction notice to all players!
   */
  private handleHostReviewAnswer(
    room: InternalRoom,
    player: InternalPlayer,
    ws: WebSocket,
    msg: Extract<RarisimoClientMessage, { type: 'HOST_REVIEW_ANSWER' }>,
  ): void {
    if (player.id !== room.hostId) {
      this.sendError(ws, 'NOT_HOST', 'Solo el anfitrión puede resolver respuestas pendientes.', msg.requestId);
      return;
    }
    const reveal = room.revealHistory.get(msg.round) ?? (room.lastReveal?.round === msg.round ? room.lastReveal : null);
    if (!reveal) {
      this.sendError(ws, 'ROUND_NOT_FOUND', 'No se encontró esa ronda para revisar.', msg.requestId);
      return;
    }
    const entry = reveal.entries.find((e) => e.playerId === msg.targetPlayerId);
    const targetPlayer = room.players.get(msg.targetPlayerId);
    if (!entry || !targetPlayer || (entry.status !== 'PENDING_REVIEW' && entry.status !== 'HOST_REJECTED' && !entry.reviewedByHost)) {
      this.sendError(ws, 'NOT_REVIEWABLE', 'Esa respuesta no admite revisión.', msg.requestId);
      return;
    }

    const oldPoints = entry.points;
    let newPoints = 0;
    let nextTier: RarisimoTierId | undefined;

    if (msg.decision === 'APPROVE') {
      const requested = msg.tier && HOST_REVIEW_TIER_OPTIONS.includes(msg.tier) ? msg.tier : 'CURIOSA';
      nextTier = requested;
      newPoints = RARISIMO_TIERS[requested].points;
    }

    const delta = newPoints - oldPoints;
    if (entry.status === 'VALID' && entry.tier) {
      targetPlayer.rarityHits[entry.tier] = Math.max(0, (targetPlayer.rarityHits[entry.tier] ?? 0) - 1);
      targetPlayer.validCount = Math.max(0, targetPlayer.validCount - 1);
    }

    targetPlayer.score = Math.max(0, targetPlayer.score + delta);

    if (msg.decision === 'APPROVE' && nextTier) {
      entry.status = 'VALID';
      entry.acceptedLabel = entry.rawText;
      entry.tier = nextTier;
      entry.points = newPoints;
      entry.validationSource = 'HOST_APPROVED';
      entry.reviewedByHost = true;
      entry.reviewReason = msg.note ? String(msg.note).trim().slice(0, 120) : 'Aprobada en revisión.';
      targetPlayer.validCount += 1;
      targetPlayer.rarityHits[nextTier] = (targetPlayer.rarityHits[nextTier] ?? 0) + 1;
      if (tierRank(nextTier) > tierRank(targetPlayer.bestTier)) {
        targetPlayer.bestTier = nextTier;
        targetPlayer.bestPoints = newPoints;
      }
    } else {
      entry.status = 'HOST_REJECTED';
      entry.acceptedLabel = null;
      entry.tier = null;
      entry.points = 0;
      entry.reviewedByHost = true;
      entry.reviewReason = msg.note ? String(msg.note).trim().slice(0, 120) : 'Rechazada en revisión.';
    }

    entry.newTotalScore = targetPlayer.score;

    const audit: RarisimoReviewAuditRecord = {
      id: randomUUID(),
      round: msg.round,
      playerId: targetPlayer.id,
      playerName: targetPlayer.name,
      rawText: entry.rawText,
      decision: msg.decision,
      tier: nextTier,
      pointsDelta: delta,
      note: entry.reviewReason,
      reviewedBy: player.name,
      reviewedAt: Date.now(),
    };
    room.correctionLog.push(audit);
    reveal.corrections = [...(reveal.corrections ?? []), audit];
    reveal.pendingReviewCount = reveal.entries.filter((e) => e.status === 'PENDING_REVIEW').length;

    // Recalculate authoritative leaderboard cleanly while preserving laneIndex!
    const roundPts = new Map<string, number>();
    const prevScores = new Map<string, number>();
    for (const row of reveal.leaderboard) {
      const rp = reveal.entries.find((e) => e.playerId === row.playerId)?.points ?? 0;
      roundPts.set(row.playerId, rp);
      prevScores.set(row.playerId, row.previousScore);
    }
    reveal.leaderboard = this.buildLeaderboard(room, roundPts, undefined, prevScores);
    if (room.phase === 'FINAL_RESULTS') {
      room.finalLeaderboard = this.buildLeaderboard(room, new Map());
    }

    const noticeText =
      msg.decision === 'APPROVE'
        ? `Revisión aplicada: «${entry.rawText}» de ${targetPlayer.name} aprobada (+${newPoints} m).`
        : `Revisión aplicada: «${entry.rawText}» de ${targetPlayer.name} rechazada.`;
    this.setNotice(room, noticeText, 'info');
    this.broadcastState(room);
  }

  private handleReportMissingAnswer(
    room: InternalRoom,
    player: InternalPlayer,
    text: string,
    note?: string,
  ): void {
    const cleaned = String(text || '').trim().slice(0, 80);
    if (!cleaned || !room.currentQuestion) return;

    const report: RarisimoMissingAnswerReport = {
      id: randomUUID(),
      playerId: player.id,
      playerName: player.name,
      round: room.round,
      questionId: room.currentQuestion.id,
      questionPrompt: room.currentQuestion.prompt,
      rawText: cleaned,
      note: note ? String(note).trim().slice(0, 140) : undefined,
      reportedAt: Date.now(),
    };
    room.missingAnswerReports.push(report);
    if (room.missingAnswerReports.length > 200) {
      room.missingAnswerReports.shift();
    }

    room.reportConfirmations.set(player.id, {
      text: `Reporte guardado: «${cleaned}» se revisará sin alterar esta partida.`,
      at: Date.now(),
    });
    this.broadcastState(room);
  }

  private acceptSubmission(
    room: InternalRoom,
    player: InternalPlayer,
    rawText: string,
    answer: RarisimoAnswerOption,
    autoCorrected: boolean,
    correctedFrom: string | undefined,
    submittedAt: number,
    validationSource: RarisimoValidationSource = 'LOCAL',
    sitelinksCount?: number,
    interpretedEntity?: string,
    evidenceSummary?: string,
  ): void {
    room.submissions.set(player.id, {
      playerId: player.id,
      rawText,
      answer,
      autoCorrected,
      correctedFrom,
      submittedAt,
      validationSource,
      sitelinksCount,
      interpretedEntity,
      evidenceSummary,
    });
    player.hasSubmitted = true;

    const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
    const allSubmitted =
      connectedPlayers.length > 0 &&
      connectedPlayers.every((p) => room.submissions.has(p.id) || room.provisionalSubmissions.has(p.id));

    if (allSubmitted) {
      void this.resolveRoundWhenReady(room);
    } else {
      this.broadcastState(room);
    }
  }

  private computeRanks(players: InternalPlayer[]): Map<string, number> {
    const sorted = [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.bestPoints !== a.bestPoints) return b.bestPoints - a.bestPoints;
      if (b.validCount !== a.validCount) return b.validCount - a.validCount;
      return a.name.localeCompare(b.name, 'es');
    });
    const map = new Map<string, number>();
    let currentRank = 1;
    sorted.forEach((p, idx) => {
      if (idx > 0 && p.score < sorted[idx - 1].score) {
        currentRank = idx + 1;
      }
      map.set(p.id, currentRank);
    });
    return map;
  }

  private buildLeaderboard(
    room: InternalRoom,
    roundPointsByPlayer: Map<string, number>,
    previousRanks?: Map<string, number>,
    previousScores?: Map<string, number>,
    previousLeaderIds?: Set<string>,
  ): RarisimoLeaderboardRow[] {
    const rows: RarisimoLeaderboardRow[] = Array.from(room.players.values()).map((p) => {
      const prevScore = previousScores?.get(p.id) ?? p.score;
      return {
        rank: 0,
        previousRank: previousRanks?.get(p.id) ?? 1,
        rankDelta: 0,
        playerId: p.id,
        playerName: p.name,
        playerAvatar: p.avatar,
        comet: { ...p.comet },
        laneIndex: p.laneIndex,
        score: p.score,
        previousScore: prevScore,
        roundPoints: roundPointsByPlayer.get(p.id) ?? 0,
        connected: p.connected,
        rarityHits: { ...p.rarityHits },
        validCount: p.validCount,
        bestTier: p.bestTier,
        bestPoints: p.bestPoints,
        isLeader: false,
        isNewLeader: false,
        overtookCount: 0,
      };
    });

    rows.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.bestPoints !== a.bestPoints) return b.bestPoints - a.bestPoints;
      if (b.validCount !== a.validCount) return b.validCount - a.validCount;
      return a.playerName.localeCompare(b.playerName, 'es');
    });

    let currentRank = 1;
    rows.forEach((row, idx) => {
      if (idx > 0 && row.score < rows[idx - 1].score) {
        currentRank = idx + 1;
      }
      row.rank = currentRank;
      const prevRank = previousRanks?.get(row.playerId) ?? currentRank;
      row.previousRank = prevRank;
      row.rankDelta = prevRank - currentRank;
      row.isLeader = currentRank === 1 && row.score > 0;
      row.isNewLeader =
        row.isLeader &&
        !!previousLeaderIds &&
        previousLeaderIds.size > 0 &&
        !previousLeaderIds.has(row.playerId);
    });

    // Count how many opponents each player genuinely overtook (higher prevRank -> strictly lower new rank)
    if (previousRanks && previousScores) {
      for (const row of rows) {
        let overtook = 0;
        const myPrevRank = previousRanks.get(row.playerId) ?? row.rank;
        const myPrevScore = previousScores.get(row.playerId) ?? row.score;
        for (const other of rows) {
          if (other.playerId === row.playerId) continue;
          const otherPrevRank = previousRanks.get(other.playerId) ?? other.rank;
          const otherPrevScore = previousScores.get(other.playerId) ?? other.score;
          if (myPrevScore < otherPrevScore && row.score > other.score) {
            overtook += 1;
          } else if (myPrevRank > otherPrevRank && row.rank < other.rank) {
            overtook += 1;
          }
        }
        row.overtookCount = overtook;
      }
    }

    return rows;
  }

  private resolveRound(room: InternalRoom): void {
    if (room.roundResolved || !room.currentQuestion) return;
    room.resolvingRound = true;
    room.roundResolved = true;
    room.advancingRound = false;
    room.validatingPlayerIds.clear();

    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }

    const question = room.currentQuestion;
    const allPlayers = Array.from(room.players.values());

    // Capture standings BEFORE applying round points so the track can animate movement & overtakes
    const previousRanks = this.computeRanks(allPlayers);
    const previousScores = new Map<string, number>();
    const previousLeaderIds = new Set<string>();
    const prevTopScore = allPlayers.reduce((m, p) => Math.max(m, p.score), 0);
    for (const p of allPlayers) {
      previousScores.set(p.id, p.score);
      if (prevTopScore > 0 && p.score === prevTopScore) {
        previousLeaderIds.add(p.id);
      }
    }
    const previousLeaderId =
      previousLeaderIds.size > 0 ? Array.from(previousLeaderIds)[0] : null;

    // Count how many players gave each canonical entity (including cross-language synonyms!).
    // IMPORTANT: Identical valid answers are allowed and BOTH earn their FULL rarity score!
    const canonicalCounts = new Map<string, number>();
    for (const sub of room.submissions.values()) {
      const key = getCanonicalConceptKey(sub.answer.label);
      canonicalCounts.set(key, (canonicalCounts.get(key) ?? 0) + 1);
    }

    const roundPointsByPlayer = new Map<string, number>();
    const entries: RarisimoRevealEntry[] = [];

    for (const p of allPlayers) {
      const sub = room.submissions.get(p.id);
      const prov = room.provisionalSubmissions.get(p.id);
      if (sub) {
        const pts = sub.answer.points; // FULL rarity points — NEVER cancelled by duplicates!
        p.score += pts;
        p.validCount += 1;
        p.rarityHits[sub.answer.tier] = (p.rarityHits[sub.answer.tier] ?? 0) + 1;
        if (tierRank(sub.answer.tier) > tierRank(p.bestTier)) {
          p.bestTier = sub.answer.tier;
          p.bestPoints = pts;
        }
        roundPointsByPlayer.set(p.id, pts);
        const dupKey = getCanonicalConceptKey(sub.answer.label);

        entries.push({
          playerId: p.id,
          playerName: p.name,
          playerAvatar: p.avatar,
          comet: { ...p.comet },
          rawText: sub.rawText,
          acceptedLabel: sub.answer.label,
          autoCorrected: sub.autoCorrected,
          correctedFrom: sub.correctedFrom,
          status: 'VALID',
          tier: sub.answer.tier,
          points: pts,
          newTotalScore: p.score,
          submittedAt: sub.submittedAt,
          sameAnswerCount: canonicalCounts.get(dupKey) ?? 1,
          validationSource: sub.validationSource ?? 'LOCAL',
          sitelinksCount: sub.sitelinksCount,
          interpretedEntity: sub.interpretedEntity,
          evidenceSummary: sub.evidenceSummary,
        });
      } else if (prov) {
        roundPointsByPlayer.set(p.id, 0);
        entries.push({
          playerId: p.id,
          playerName: p.name,
          playerAvatar: p.avatar,
          comet: { ...p.comet },
          rawText: prov.rawText,
          acceptedLabel: prov.rawText,
          autoCorrected: false,
          status: 'PENDING_REVIEW',
          tier: null,
          points: 0,
          newTotalScore: p.score,
          submittedAt: prov.submittedAt,
          sameAnswerCount: 1,
          reviewReason: prov.reason,
          interpretedEntity: prov.interpretedEntity,
        });
      } else {
        roundPointsByPlayer.set(p.id, 0);
        entries.push({
          playerId: p.id,
          playerName: p.name,
          playerAvatar: p.avatar,
          comet: { ...p.comet },
          rawText: '',
          acceptedLabel: null,
          autoCorrected: false,
          status: 'MISSING',
          tier: null,
          points: 0,
          newTotalScore: p.score,
          submittedAt: null,
          sameAnswerCount: 0,
        });
      }
    }

    // Order reveal from common -> rarest for maximum dramatic buildup!
    entries.sort((a, b) => {
      if (a.points !== b.points) return a.points - b.points;
      return (a.submittedAt ?? Infinity) - (b.submittedAt ?? Infinity);
    });

    const rarisimoOptions = question.answers.filter((a) => a.tier === 'RARISIMO');
    const rarisimoOpt = rarisimoOptions[0] ?? question.answers[question.answers.length - 1];
    const extraordinarySamples = question.answers
      .filter((a) => a.tier === 'EXTRAORDINARIA')
      .slice(0, 3)
      .map((a) => ({ label: a.label, points: a.points }));
    const commonSamples = question.answers
      .filter((a) => a.tier === 'EVIDENTE' || a.tier === 'CONOCIDA')
      .slice(0, 3)
      .map((a) => ({ label: a.label, points: a.points }));

    const leaderboard = this.buildLeaderboard(
      room,
      roundPointsByPlayer,
      previousRanks,
      previousScores,
      previousLeaderIds,
    );
    const newLeaderRow = leaderboard.find((r) => r.rank === 1 && r.score > 0);
    const newLeaderId = newLeaderRow?.playerId ?? null;
    const leaderChanged =
      !!newLeaderId &&
      previousLeaderIds.size > 0 &&
      !previousLeaderIds.has(newLeaderId);
    const pendingReviewCount = entries.filter((e) => e.status === 'PENDING_REVIEW').length;

    room.lastReveal = {
      round: room.round,
      question: toPublicQuestion(question),
      entries,
      rarisimoAnswer: {
        label: rarisimoOpt.label,
        points: rarisimoOpt.points,
        note: rarisimoOpt.note,
      },
      rarisimoAnswers: rarisimoOptions.map((o) => ({
        label: o.label,
        points: o.points,
        note: o.note,
      })),
      rareAnswerCount: rarisimoOptions.length,
      extraordinarySamples,
      commonSamples,
      totalValidAnswersInCatalog: question.answers.length,
      editorialNote: question.editorialNote,
      sourceSummary: question.sourceSummary,
      leaderboard,
      isSoloMode: allPlayers.length === 1,
      previousLeaderId,
      newLeaderId,
      leaderChanged,
      awaitingHostAdvance: false,
      isLastRound: room.round >= room.config.totalRounds,
      pendingReviewCount,
      corrections: [],
    };
    room.revealHistory.set(room.round, room.lastReveal);

    const now = Date.now();
    // Synchronized 3-second ascent cinematic before revealing complete player results!
    room.phase = 'ROUND_ASCENT';
    room.phaseStartedAt = now;
    room.phaseEndsAt = now + RARISIMO_ASCENT_MS;
    room.pendingFeedback.clear();
    room.pendingClarifications.clear();
    room.resolvingRound = false;
    this.broadcastState(room);

    room.phaseTimer = setTimeout(() => {
      this.enterRoundReveal(room);
    }, RARISIMO_ASCENT_MS);
    room.phaseTimer.unref?.();
  }

  private enterRoundReveal(room: InternalRoom): void {
    if (room.phase !== 'ROUND_ASCENT') return;
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    const now = Date.now();
    room.phase = 'ROUND_REVEAL';
    room.phaseStartedAt = now;
    // HOST-CONTROLLED PROGRESSION: Never auto-advance from ROUND_REVEAL!
    room.phaseEndsAt = 0;
    if (room.lastReveal) {
      room.lastReveal.awaitingHostAdvance = true;
    }
    this.broadcastState(room);
  }

  private advanceAfterReveal(room: InternalRoom): void {
    if (room.phase !== 'ROUND_REVEAL' || room.advancingRound) return;
    room.advancingRound = true;
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }

    if (room.round >= room.config.totalRounds) {
      this.enterPlanetImpact(room);
    } else {
      this.startNextRound(room);
    }
  }

  private enterPlanetImpact(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    const now = Date.now();
    // Precompute authoritative leaderboard WITHOUT altering scores or standings!
    room.finalLeaderboard = this.buildLeaderboard(room, new Map());
    room.phase = 'PLANET_IMPACT';
    room.phaseStartedAt = now;
    room.phaseEndsAt = now + RARISIMO_IMPACT_MS;
    room.advancingRound = false;
    this.broadcastState(room);

    room.phaseTimer = setTimeout(() => {
      this.enterFinalResults(room);
    }, RARISIMO_IMPACT_MS);
    room.phaseTimer.unref?.();
  }

  private enterFinalResults(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    const now = Date.now();
    room.phase = 'FINAL_RESULTS';
    room.phaseStartedAt = now;
    room.phaseEndsAt = 0;
    room.finalLeaderboard = this.buildLeaderboard(room, new Map());
    this.broadcastState(room);
  }

  private handlePlayAgain(room: InternalRoom, ws: WebSocket, requestId?: string): void {
    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    if (connectedCount < RARISIMO_MIN_PLAYERS) {
      this.sendError(
        ws,
        'NOT_ENOUGH_PLAYERS',
        `Se necesitan al menos ${RARISIMO_MIN_PLAYERS} jugadores para la revancha.`,
        requestId,
      );
      return;
    }
    this.resetMatchScores(room);
    this.startNextRound(room);
  }

  private handleReturnToLobby(room: InternalRoom): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    this.resetMatchScores(room);
    room.currentQuestion = null;
    room.phase = 'LOBBY';
    room.phaseStartedAt = Date.now();
    room.phaseEndsAt = 0;
    this.setNotice(room, 'De vuelta en la sala de espera.', 'info');
    this.broadcastState(room);
  }

  private handleLeaveRoom(ws: WebSocket, room: InternalRoom, player: InternalPlayer): void {
    this.socketMeta.delete(ws);
    room.players.delete(player.id);
    roomSessionStore.revokePlayer(room.roomCode, player.id);
    room.submissions.delete(player.id);
    room.pendingClarifications.delete(player.id);
    room.pendingFeedback.delete(player.id);
    room.validatingPlayerIds.delete(player.id);

    if (room.hostId === player.id) {
      const nextHost = Array.from(room.players.values())
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .find((p) => p.connected) ?? Array.from(room.players.values())[0];
      room.hostId = nextHost ? nextHost.id : '';
      if (nextHost) {
        this.setNotice(room, `${nextHost.name} es ahora el anfitrión.`, 'info');
      }
    }

    if (room.players.size === 0) {
      this.scheduleEmptyCleanup(room);
      return;
    }

    if (room.phase === 'QUESTION_ACTIVE') {
      const connected = Array.from(room.players.values()).filter((p) => p.connected);
      if (connected.length > 0 && connected.every((p) => room.submissions.has(p.id))) {
        this.resolveRound(room);
        return;
      }
    }

    this.broadcastState(room);
  }

  private handleClose(ws: WebSocket): void {
    const meta = this.socketMeta.get(ws);
    if (!meta) return;
    this.socketMeta.delete(ws);

    const room = this.rooms.get(meta.roomCode);
    if (!room) return;

    const player = room.players.get(meta.playerId);
    if (!player || player.ws !== ws) return;

    // Never randomly remove players — preserve their identity & score for reconnect!
    player.ws = null;
    player.connected = false;
    player.lastSeenAt = Date.now();

    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected) {
      this.scheduleEmptyCleanup(room);
      return;
    }

    if (player.id === room.hostId) {
      if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = setTimeout(() => {
        const currentHost = room.players.get(room.hostId);
        if (currentHost && !currentHost.connected) {
          const replacement = Array.from(room.players.values())
            .sort((a, b) => a.joinedAt - b.joinedAt)
            .find((p) => p.connected);
          if (replacement) {
            room.hostId = replacement.id;
            this.setNotice(room, `${replacement.name} asumió el control como anfitrión.`, 'info');
            this.broadcastState(room);
          }
        }
      }, HOST_DISCONNECT_GRACE_MS);
      room.hostTransferTimer.unref?.();
    }

    this.broadcastState(room);
  }
}
