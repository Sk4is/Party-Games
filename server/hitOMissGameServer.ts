import crypto from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import {
  HOM_DEFAULT_CONFIG,
  HOM_EXCERPT_MAX_SECONDS,
  HOM_GAME_TYPE,
  HOM_MAX_PLAYERS,
  HOM_MAX_TEAMS,
  HOM_MIN_PLAYERS,
  HOM_MIN_TEAMS,
  HOM_TEAM_COLORS,
  HomActiveRoundPublic,
  HomClientMessage,
  HomConfig,
  HomFinalStandings,
  HomGuessFeedbackEvent,
  HomMatchSessionMode,
  HomMyRoundProgress,
  HomPlayer,
  HomPlayerPayload,
  HomPlayerRoundResult,
  HomRoomState,
  HomRoundReveal,
  HomServerMessage,
  HomSongMetadata,
  HomTeam,
} from '../src/types/hitOMiss';
import { buildDemoClue } from '../src/data/hitOMiss/catalog';
import {
  computeFinalWinners,
  evaluateSkipPenalty,
  evaluateSongGuess,
  normalizeHomConfig,
  selectBalancedSongs,
} from '../src/data/hitOMiss/engine';
import { hitOMissAudioProvider } from './hitOMissAudioProvider';
import { roomRegistry } from './roomRegistry';
import { SESSION_STABILITY_POLICY, roomSessionStore } from './roomSessionStore';

const HOST_TRANSFER_GRACE_MS = SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS;
const EMPTY_ROOM_CLEANUP_MS = SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS;
const MAX_PROCESSED_REQUEST_IDS = 600;
const MAX_GUESS_LENGTH = 100;
const COUNTDOWN_DURATION_MS = 3000;
const MANUAL_AVATARS = ['🎧', '🎤', '🎸', '🎹', '🥁', '🎷', '🎺', '🎻', '💿', '⚡'];

interface PlayerRoundProgressInternal {
  artistCorrect: boolean;
  titleCorrect: boolean;
  skipped: boolean;
  pointsEarned: number;
  excerptListened: boolean;
  excerptStartedAt: number | null;
  excerptEndsAt: number | null;
  wrongAttempts: number;
  artistSubmitted: string | null;
  titleSubmitted: string | null;
  audioErrorProtected: boolean;
  audioErrorRetries: number;
  completed: boolean;
}

interface ActiveRoundInternal {
  roundId: string;
  roundNumber: number;
  song: HomSongMetadata;
  sessionMode: HomMatchSessionMode;
  audioStreamToken: string | null;
  audioAvailable: boolean;
  audioUnavailableReason: string | null;
  answerTimerSeconds: number;
  countdownEndsAt: number | null;
  startedAt: number | null;
  endsAt: number | null;
  /** Per-player secret progress (never exposed in full before reveal). */
  progressByPlayer: Map<string, PlayerRoundProgressInternal>;
  /** SHARED mode turn management: each player gets a fresh song! */
  sharedTurnOrder: string[];
  sharedTurnIndex: number;
  sharedCompletedPlayerIds: Set<string>;
  sharedTurnSongHistory: HomSongMetadata[];
  resolvedEmitted: boolean;
}

interface ServerRoom {
  code: string;
  hostId: string;
  phase: HomRoomState['phase'];
  stateVersion: number;
  config: HomConfig;
  sessionMode: HomMatchSessionMode;
  players: Map<string, HomPlayer>;
  teams: HomTeam[];
  currentRound: number;
  selectedSongs: HomSongMetadata[];
  usedSongIds: Set<string>;
  recentSongIds: string[];
  activeRound: ActiveRoundInternal | null;
  lastReveal: HomRoundReveal | null;
  finalStandings: HomFinalStandings | null;
  processedRequestIds: string[];
  processedRequestSet: Set<string>;
  countdownTimer: NodeJS.Timeout | null;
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

function emptyProgress(): PlayerRoundProgressInternal {
  return {
    artistCorrect: false,
    titleCorrect: false,
    skipped: false,
    pointsEarned: 0,
    excerptListened: false,
    excerptStartedAt: null,
    excerptEndsAt: null,
    wrongAttempts: 0,
    artistSubmitted: null,
    titleSubmitted: null,
    audioErrorProtected: false,
    audioErrorRetries: 0,
    completed: false,
  };
}

export class HitOMissServer {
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

  private sanitizeName(raw: string | undefined, fallback: string): string {
    const clean = String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24);
    return clean || fallback;
  }

  private sanitizeGuess(raw: string | undefined): string {
    return String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_GUESS_LENGTH);
  }

  private createDefaultTeams(): HomTeam[] {
    return [
      {
        id: 'team_a',
        name: 'Equipo Neón',
        color: HOM_TEAM_COLORS[0].hex,
        score: 0,
        artistHits: 0,
        titleHits: 0,
        perfectHits: 0,
        skipsCount: 0,
      },
      {
        id: 'team_b',
        name: 'Equipo Vinilo',
        color: HOM_TEAM_COLORS[1].hex,
        score: 0,
        artistHits: 0,
        titleHits: 0,
        perfectHits: 0,
        skipsCount: 0,
      },
    ];
  }

  private balancePlayersAcrossTeams(room: ServerRoom): void {
    if (room.teams.length === 0) room.teams = this.createDefaultTeams();
    const list = Array.from(room.players.values());
    list.forEach((player, idx) => {
      player.teamId = room.teams[idx % room.teams.length].id;
    });
  }

  public getRoomInfo(code: string) {
    const clean = (code || '').toUpperCase().trim();
    const room = this.rooms.get(clean);
    if (!room) return null;
    return {
      roomId: room.code,
      roomCode: room.code,
      code: room.code,
      gameType: HOM_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      playersCount: room.players.size,
      maxPlayers: HOM_MAX_PLAYERS,
      isFull: room.players.size >= HOM_MAX_PLAYERS,
      playerIds: Array.from(room.players.keys()),
    };
  }

  public createRoomDirect(hostPlayer: HomPlayerPayload, initialConfig?: Partial<HomConfig>): ServerRoom {
    const code = roomRegistry.generateCode();
    const normalizedConfig = normalizeHomConfig(HOM_DEFAULT_CONFIG, initialConfig ?? {}).config;
    const hostId = hostPlayer.id.trim();

    const host: HomPlayer = {
      id: hostId,
      name: this.sanitizeName(hostPlayer.name, 'Anfitrión'),
      avatar: (hostPlayer.avatar || '🎧').slice(0, 4),
      color: hostPlayer.color || '#22d3ee',
      teamId: 'team_a',
      score: 0,
      artistHits: 0,
      titleHits: 0,
      perfectHits: 0,
      skipsCount: 0,
      isHost: true,
      isConnected: true,
      isManual: false,
    };

    const room: ServerRoom = {
      code,
      hostId,
      phase: 'LOBBY',
      stateVersion: 1,
      config: normalizedConfig,
      sessionMode: hitOMissAudioProvider.getCatalogStatus().hasAuthorizedAudio
        ? 'AUTHORIZED_AUDIO'
        : 'DEMO_NO_AUDIO',
      players: new Map([[hostId, host]]),
      teams: this.createDefaultTeams(),
      currentRound: 0,
      selectedSongs: [],
      usedSongIds: new Set(),
      recentSongIds: [],
      activeRound: null,
      lastReveal: null,
      finalStandings: null,
      processedRequestIds: [],
      processedRequestSet: new Set(),
      countdownTimer: null,
      roundTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      notificationSeq: 0,
    };

    this.rooms.set(code, room);
    roomRegistry.register(code, HOM_GAME_TYPE, 'hit-o-miss');
    return room;
  }

  private clearTimers(room: ServerRoom): void {
    if (room.countdownTimer) {
      clearTimeout(room.countdownTimer);
      room.countdownTimer = null;
    }
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
  }

  private clearLifecycleTimers(room: ServerRoom): void {
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private checkDuplicateRequestId(room: ServerRoom, requestId?: string): boolean {
    if (!requestId || typeof requestId !== 'string') return false;
    const clean = requestId.trim();
    if (!clean) return false;
    if (room.processedRequestSet.has(clean)) return true;
    room.processedRequestSet.add(clean);
    room.processedRequestIds.push(clean);
    if (room.processedRequestIds.length > MAX_PROCESSED_REQUEST_IDS) {
      const oldest = room.processedRequestIds.shift();
      if (oldest) room.processedRequestSet.delete(oldest);
    }
    return false;
  }

  private sendToSocket(ws: WebSocket, msg: HomServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
      } catch {
        // Ignore transient write failures
      }
    }
  }

  private sendToPlayer(roomCode: string, playerId: string, msg: HomServerMessage): void {
    for (const conn of this.connections.values()) {
      if (conn.roomCode === roomCode && conn.playerId === playerId) {
        this.sendToSocket(conn.ws, msg);
      }
    }
  }

  private broadcastNotification(room: ServerRoom, text: string, variant: 'info' | 'warning' | 'success'): void {
    room.notificationSeq += 1;
    const msg: HomServerMessage = {
      type: 'NOTIFICATION',
      id: `hom_notif_${room.code}_${room.notificationSeq}`,
      text,
      variant,
    };
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        this.sendToSocket(conn.ws, msg);
      }
    }
  }

  private buildMyProgressPublic(
    round: ActiveRoundInternal,
    viewerPlayerId: string | null
  ): HomMyRoundProgress {
    const prog = viewerPlayerId ? round.progressByPlayer.get(viewerPlayerId) : undefined;
    if (!prog) {
      return {
        artistCorrect: false,
        titleCorrect: false,
        matchedArtistLabel: null,
        matchedTitleLabel: null,
        matchedArtwork: null,
        skipped: false,
        pointsEarned: 0,
        excerptListened: false,
        wrongAttempts: 0,
        completed: false,
      };
    }

    // STRICT ANTI-LEAK GUARANTEE:
    // - Artist label is revealed privately ONLY if this viewer guessed the artist.
    // - Title label & album artwork are revealed privately ONLY if this viewer guessed the title.
    return {
      artistCorrect: prog.artistCorrect,
      titleCorrect: prog.titleCorrect,
      matchedArtistLabel: prog.artistCorrect ? round.song.artist : null,
      matchedTitleLabel: prog.titleCorrect ? round.song.title : null,
      matchedArtwork: prog.titleCorrect ? round.song.artwork : null,
      skipped: prog.skipped,
      pointsEarned: prog.pointsEarned,
      excerptListened: prog.excerptListened,
      wrongAttempts: prog.wrongAttempts,
      completed: prog.completed,
    };
  }

  /**
   * Builds strictly sanitized per-viewer room state.
   * NEVER exposes unrevealed song title, artist, aliases, or upstream audio URL.
   */
  private buildRoomStateForViewer(room: ServerRoom, viewerPlayerId: string | null): HomRoomState {
    const now = Date.now();
    let activeRoundPublic: HomActiveRoundPublic | null = null;

    if (room.activeRound) {
      const ar = room.activeRound;
      const finishedPlayerIds: string[] = [];
      const listenedPlayerIds: string[] = [];
      for (const [pid, prog] of ar.progressByPlayer.entries()) {
        if (prog.completed) finishedPlayerIds.push(pid);
        if (prog.excerptListened) listenedPlayerIds.push(pid);
      }

      const activeSharedPlayerId =
        room.config.deviceMode === 'SHARED'
          ? ar.sharedTurnOrder[ar.sharedTurnIndex] ?? null
          : null;

      // In SHARED mode, the current turn player's private progress belongs to activeSharedPlayerId
      const effectiveProgressPlayerId =
        room.config.deviceMode === 'SHARED' ? activeSharedPlayerId : viewerPlayerId;

      activeRoundPublic = {
        roundId: ar.roundId,
        roundNumber: ar.roundNumber,
        totalRounds: room.config.totalRounds,
        sessionMode: ar.sessionMode,
        countdownEndsAt: ar.countdownEndsAt,
        startedAt: ar.startedAt,
        endsAt: ar.endsAt,
        answerTimerSeconds: ar.answerTimerSeconds,
        excerptMaxSeconds: HOM_EXCERPT_MAX_SECONDS,
        audioAvailable: ar.audioAvailable,
        audioStreamPath:
          ar.audioAvailable && ar.audioStreamToken
            ? `/api/hit-o-miss/audio/${ar.audioStreamToken}`
            : null,
        excerptStartSec: ar.song.excerptStartSec,
        excerptEndSec: ar.song.excerptEndSec,
        audioUnavailableReason: ar.audioUnavailableReason,
        demoClue:
          ar.sessionMode === 'DEMO_NO_AUDIO' && room.phase === 'ROUND_ACTIVE'
            ? buildDemoClue(ar.song)
            : null,
        finishedPlayerIds,
        listenedPlayerIds,
        myProgress: this.buildMyProgressPublic(ar, effectiveProgressPlayerId),
        sharedTurnIndex: ar.sharedTurnIndex,
        sharedTurnOrder: ar.sharedTurnOrder,
        sharedActivePlayerId: activeSharedPlayerId,
        sharedCompletedPlayerIds: Array.from(ar.sharedCompletedPlayerIds),
      };
    }

    return {
      code: room.code,
      gameType: HOM_GAME_TYPE,
      hostId: room.hostId,
      phase: room.phase,
      stateVersion: room.stateVersion,
      serverNow: now,
      config: room.config,
      players: Array.from(room.players.values()),
      teams: room.teams.map((t) => ({ ...t })),
      currentRound: room.currentRound,
      activeRound: activeRoundPublic,
      lastReveal: room.lastReveal,
      finalStandings: room.finalStandings,
      catalogStatus: hitOMissAudioProvider.getCatalogStatus(),
      sessionMode: room.sessionMode,
    };
  }

  private broadcastState(room: ServerRoom): void {
    room.stateVersion += 1;
    const now = Date.now();
    for (const conn of this.connections.values()) {
      if (conn.roomCode === room.code) {
        const state = this.buildRoomStateForViewer(room, conn.playerId);
        this.sendToSocket(conn.ws, {
          type: 'ROOM_STATE',
          state,
          serverNow: now,
        });
      }
    }
  }

  private handleConnection(ws: WebSocket): void {
    const conn: ClientConnection = { ws, playerId: null, roomCode: null };
    this.connections.set(ws, conn);

    ws.on('message', (data) => {
      try {
        const raw = typeof data === 'string' ? data : data.toString('utf8');
        const msg = JSON.parse(raw) as HomClientMessage;
        this.handleMessage(conn, msg);
      } catch {
        this.sendToSocket(ws, { type: 'ERROR', message: 'Mensaje inválido.' });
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

  private handleDisconnect(conn: ClientConnection): void {
    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;

    // Only mark disconnected if no other live socket represents this same player
    const hasOtherSocket = Array.from(this.connections.values()).some(
      (other) =>
        other !== conn &&
        other.roomCode === conn.roomCode &&
        other.playerId === conn.playerId &&
        other.ws.readyState === WebSocket.OPEN
    );
    if (hasOtherSocket) return;

    const player = room.players.get(conn.playerId);
    if (player) {
      player.isConnected = false;
      this.broadcastState(room);
    }

    // Host transfer grace timer
    if (room.hostId === conn.playerId && !room.hostTransferTimer) {
      room.hostTransferTimer = setTimeout(() => {
        room.hostTransferTimer = null;
        const currentHost = room.players.get(room.hostId);
        if (currentHost && currentHost.isConnected) return;
        const nextHost = Array.from(room.players.values()).find(
          (p) => p.isConnected && !p.isManual
        );
        if (nextHost) {
          this.setHost(room, nextHost.id);
          this.broadcastNotification(room, `${nextHost.name} es ahora el anfitrión.`, 'info');
          this.broadcastState(room);
        }
      }, HOST_TRANSFER_GRACE_MS);
    }

    // Empty room cleanup grace timer
    const anyConnected = Array.from(room.players.values()).some((p) => p.isConnected && !p.isManual);
    if (!anyConnected && !room.cleanupTimer) {
      room.cleanupTimer = setTimeout(() => {
        room.cleanupTimer = null;
        const stillEmpty = !Array.from(room.players.values()).some(
          (p) => p.isConnected && !p.isManual
        );
        if (stillEmpty) {
          this.clearTimers(room);
          hitOMissAudioProvider.revokeRoomTokens(room.code);
          roomSessionStore.clearRoom(room.code);
          roomRegistry.unregister(room.code);
          this.rooms.delete(room.code);
        }
      }, EMPTY_ROOM_CLEANUP_MS);
    }
  }

  private setHost(room: ServerRoom, newHostId: string): void {
    room.hostId = newHostId;
    for (const p of room.players.values()) {
      p.isHost = p.id === newHostId;
    }
  }

  private requireHost(room: ServerRoom, actorId: string | null): boolean {
    return Boolean(actorId && room.hostId === actorId);
  }

  private handleMessage(conn: ClientConnection, msg: HomClientMessage): void {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'PING') {
      this.sendToSocket(conn.ws, {
        type: 'PONG',
        clientSentAt: msg.clientSentAt,
        serverNow: Date.now(),
      });
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      const code = String(msg.code || '').toUpperCase().trim();
      const room = this.rooms.get(code);
      if (!room) {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'ROOM_NOT_FOUND',
          message: 'No se encontró esa sala de HIT O MISS.',
        });
        return;
      }
      const p = msg.player;
      if (!p || !p.id) {
        this.sendToSocket(conn.ws, { type: 'ERROR', message: 'Perfil de jugador inválido.' });
        return;
      }
      const existing = room.players.get(p.id);
      if (!existing && room.players.size >= HOM_MAX_PLAYERS) {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'ROOM_FULL',
          message: 'La sala ya alcanzó el máximo de 10 jugadores.',
        });
        return;
      }
      if (!existing && room.phase !== 'LOBBY') {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'GAME_IN_PROGRESS',
          message: 'La partida ya está en curso.',
        });
        return;
      }

      this.clearLifecycleTimers(room);

      if (existing) {
        existing.isConnected = true;
        existing.name = this.sanitizeName(p.name, existing.name);
        if (p.avatar) existing.avatar = p.avatar.slice(0, 4);
        if (p.color) existing.color = p.color;
      } else {
        const defaultTeamId =
          room.teams.length > 0
            ? room.teams[room.players.size % room.teams.length].id
            : null;
        room.players.set(p.id, {
          id: p.id,
          name: this.sanitizeName(p.name, 'Jugador'),
          avatar: (p.avatar || '🎧').slice(0, 4),
          color: p.color || '#a855f7',
          teamId: defaultTeamId,
          score: 0,
          artistHits: 0,
          titleHits: 0,
          perfectHits: 0,
          skipsCount: 0,
          isHost: p.id === room.hostId,
          isConnected: true,
          isManual: false,
        });
      }

      conn.roomCode = room.code;
      conn.playerId = p.id;
      const token = roomSessionStore.issueToken(room.code, p.id);
      this.sendToSocket(conn.ws, {
        type: 'SESSION_TOKEN',
        code: room.code,
        playerId: p.id,
        token,
      });
      this.broadcastState(room);
      return;
    }

    if (msg.type === 'RECONNECT') {
      const code = String(msg.code || '').toUpperCase().trim();
      const room = this.rooms.get(code);
      if (!room) {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'ROOM_NOT_FOUND',
          message: 'La sala ya no existe.',
        });
        return;
      }
      const player = room.players.get(msg.playerId);
      if (!player) {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'PLAYER_NOT_FOUND',
          message: 'No perteneces a esta sala.',
        });
        return;
      }
      const tokenValid = roomSessionStore.verifyToken(
        room.code,
        msg.playerId,
        msg.reconnectToken,
        true
      );
      if (!tokenValid) {
        this.sendToSocket(conn.ws, {
          type: 'ERROR',
          code: 'INVALID_RECONNECT_TOKEN',
          message: 'Sesión inválida para reconectar.',
        });
        return;
      }
      this.clearLifecycleTimers(room);
      player.isConnected = true;
      conn.roomCode = room.code;
      conn.playerId = player.id;
      const token = roomSessionStore.issueToken(room.code, player.id);
      this.sendToSocket(conn.ws, {
        type: 'SESSION_TOKEN',
        code: room.code,
        playerId: player.id,
        token,
      });
      this.broadcastState(room);
      return;
    }

    if (!conn.roomCode || !conn.playerId) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room) return;

    if (msg.type === 'LEAVE_ROOM') {
      this.handleDisconnect(conn);
      conn.roomCode = null;
      conn.playerId = null;
      return;
    }

    if ('requestId' in msg && this.checkDuplicateRequestId(room, msg.requestId)) {
      return;
    }

    switch (msg.type) {
      case 'UPDATE_CONFIG': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        const { config, warning } = normalizeHomConfig(room.config, msg.config || {});
        room.config = config;
        if (config.gameMode === 'TEAM') {
          if (room.teams.length < HOM_MIN_TEAMS) {
            room.teams = this.createDefaultTeams();
          }
          const anyUnassigned = Array.from(room.players.values()).some((p) => !p.teamId);
          if (anyUnassigned) {
            this.balancePlayersAcrossTeams(room);
          }
        }
        if (warning) {
          this.broadcastNotification(room, warning, 'warning');
        }
        this.broadcastState(room);
        break;
      }

      case 'ADD_MANUAL_PLAYER': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        if (room.players.size >= HOM_MAX_PLAYERS) {
          this.sendToSocket(conn.ws, {
            type: 'ERROR',
            message: 'Máximo 10 jugadores por sala.',
          });
          return;
        }
        const newId = this.nextId('hom_m');
        const avatar = (msg.avatar || MANUAL_AVATARS[room.players.size % MANUAL_AVATARS.length]).slice(0, 4);
        const defaultTeam =
          msg.teamId && room.teams.some((t) => t.id === msg.teamId)
            ? msg.teamId
            : room.teams[room.players.size % room.teams.length]?.id ?? null;
        room.players.set(newId, {
          id: newId,
          name: this.sanitizeName(msg.name, `Jugador ${room.players.size + 1}`),
          avatar,
          color: HOM_TEAM_COLORS[room.players.size % HOM_TEAM_COLORS.length].hex,
          teamId: defaultTeam,
          score: 0,
          artistHits: 0,
          titleHits: 0,
          perfectHits: 0,
          skipsCount: 0,
          isHost: false,
          isConnected: true,
          isManual: true,
        });
        this.broadcastState(room);
        break;
      }

      case 'REMOVE_PLAYER': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        if (msg.playerId === room.hostId) return;
        room.players.delete(msg.playerId);
        this.broadcastState(room);
        break;
      }

      case 'RENAME_PLAYER': {
        if (room.phase !== 'LOBBY') return;
        if (!this.requireHost(room, conn.playerId) && msg.playerId !== conn.playerId) return;
        const target = room.players.get(msg.playerId);
        if (!target) return;
        target.name = this.sanitizeName(msg.name, target.name);
        this.broadcastState(room);
        break;
      }

      case 'ASSIGN_PLAYER_TEAM': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        const target = room.players.get(msg.playerId);
        if (!target) return;
        if (msg.teamId === null || room.teams.some((t) => t.id === msg.teamId)) {
          target.teamId = msg.teamId;
          this.broadcastState(room);
        }
        break;
      }

      case 'CREATE_TEAM': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        if (room.teams.length >= HOM_MAX_TEAMS) return;
        const colorIdx = room.teams.length % HOM_TEAM_COLORS.length;
        room.teams.push({
          id: this.nextId('team'),
          name: this.sanitizeName(msg.name, `Equipo ${room.teams.length + 1}`),
          color: msg.color || HOM_TEAM_COLORS[colorIdx].hex,
          score: 0,
          artistHits: 0,
          titleHits: 0,
          perfectHits: 0,
          skipsCount: 0,
        });
        this.broadcastState(room);
        break;
      }

      case 'DELETE_TEAM': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        if (room.teams.length <= HOM_MIN_TEAMS) return;
        room.teams = room.teams.filter((t) => t.id !== msg.teamId);
        const fallbackTeamId = room.teams[0]?.id ?? null;
        for (const p of room.players.values()) {
          if (p.teamId === msg.teamId) p.teamId = fallbackTeamId;
        }
        this.broadcastState(room);
        break;
      }

      case 'UPDATE_TEAM': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        const team = room.teams.find((t) => t.id === msg.teamId);
        if (!team) return;
        if (msg.name) team.name = this.sanitizeName(msg.name, team.name);
        if (msg.color) team.color = msg.color;
        this.broadcastState(room);
        break;
      }

      case 'BALANCE_TEAMS': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        this.balancePlayersAcrossTeams(room);
        this.broadcastState(room);
        break;
      }

      case 'TRANSFER_HOST': {
        if (!this.requireHost(room, conn.playerId)) return;
        const target = room.players.get(msg.targetPlayerId);
        if (!target || target.isManual) return;
        this.setHost(room, target.id);
        this.broadcastNotification(room, `${target.name} es ahora el anfitrión.`, 'info');
        this.broadcastState(room);
        break;
      }

      case 'START_GAME': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'LOBBY') return;
        this.handleStartGame(room, conn.ws, msg.mode);
        break;
      }

      case 'BEGIN_SHARED_TURN': {
        if (room.config.deviceMode !== 'SHARED' || room.phase !== 'SHARED_HANDOFF') return;
        if (!room.activeRound || room.activeRound.roundId !== msg.roundId) return;
        if (!this.requireHost(room, conn.playerId)) return;
        const expectedPlayer = room.activeRound.sharedTurnOrder[room.activeRound.sharedTurnIndex];
        if (expectedPlayer !== msg.playerId) return;
        this.startActiveCountdownAndPlay(room, room.activeRound);
        break;
      }

      case 'REGISTER_EXCERPT_PLAY': {
        this.handleRegisterExcerptPlay(room, conn, msg.roundId, msg.requestId);
        break;
      }

      case 'REPORT_AUDIO_ERROR': {
        this.handleReportAudioError(room, conn.playerId, msg.roundId, msg.reason);
        break;
      }

      case 'SUBMIT_GUESS': {
        this.handleSubmitGuess(room, conn, msg);
        break;
      }

      case 'SKIP_ROUND': {
        this.handleSkipRound(room, conn, msg.roundId, msg.forPlayerId, msg.requestId);
        break;
      }

      case 'NEXT_ROUND': {
        if (!this.requireHost(room, conn.playerId) || room.phase !== 'ROUND_REVEAL') return;
        this.advanceToNextRoundOrFinish(room);
        break;
      }

      case 'END_MATCH': {
        if (!this.requireHost(room, conn.playerId)) return;
        this.finishMatch(room, null);
        break;
      }

      case 'PLAY_AGAIN': {
        if (!this.requireHost(room, conn.playerId)) return;
        this.resetMatchScores(room);
        this.handleStartGame(room, conn.ws, room.sessionMode);
        break;
      }

      case 'RETURN_TO_LOBBY': {
        if (!this.requireHost(room, conn.playerId)) return;
        this.clearTimers(room);
        hitOMissAudioProvider.revokeRoomTokens(room.code);
        this.resetMatchScores(room);
        room.phase = 'LOBBY';
        room.activeRound = null;
        room.lastReveal = null;
        room.finalStandings = null;
        room.currentRound = 0;
        room.selectedSongs = [];
        room.usedSongIds.clear();
        this.broadcastState(room);
        break;
      }
    }
  }

  private resetMatchScores(room: ServerRoom): void {
    for (const p of room.players.values()) {
      p.score = 0;
      p.artistHits = 0;
      p.titleHits = 0;
      p.perfectHits = 0;
      p.skipsCount = 0;
    }
    for (const t of room.teams) {
      t.score = 0;
      t.artistHits = 0;
      t.titleHits = 0;
      t.perfectHits = 0;
      t.skipsCount = 0;
    }
  }

  private handleStartGame(
    room: ServerRoom,
    ws: WebSocket,
    requestedMode?: HomMatchSessionMode
  ): void {
    if (room.players.size < HOM_MIN_PLAYERS) {
      this.sendToSocket(ws, {
        type: 'ERROR',
        message: 'Se necesita al menos 1 jugador para empezar.',
      });
      return;
    }

    if (room.config.gameMode === 'TEAM') {
      if (room.players.size < 2) {
        this.sendToSocket(ws, {
          type: 'ERROR',
          message: 'El modo por equipos requiere al menos 2 jugadores.',
        });
        return;
      }
      if (room.teams.length < HOM_MIN_TEAMS) {
        room.teams = this.createDefaultTeams();
      }
      const anyUnassigned = Array.from(room.players.values()).some((p) => !p.teamId);
      if (anyUnassigned) this.balancePlayersAcrossTeams(room);
    }

    const catalogStatus = hitOMissAudioProvider.getCatalogStatus();
    const desiredMode: HomMatchSessionMode =
      requestedMode === 'DEMO_NO_AUDIO' || room.config.allowDemoWithoutAudio
        ? catalogStatus.hasAuthorizedAudio && requestedMode !== 'DEMO_NO_AUDIO'
          ? 'AUTHORIZED_AUDIO'
          : 'DEMO_NO_AUDIO'
        : catalogStatus.hasAuthorizedAudio
        ? 'AUTHORIZED_AUDIO'
        : 'DEMO_NO_AUDIO';

    if (desiredMode === 'AUTHORIZED_AUDIO' && !catalogStatus.hasAuthorizedAudio) {
      this.sendToSocket(ws, {
        type: 'ERROR',
        code: 'NO_AUTHORIZED_AUDIO',
        message:
          'No hay canciones con audio autorizado verificado. Configura un proveedor o inicia en Modo Demostración sin audio.',
      });
      return;
    }

    const pool =
      desiredMode === 'AUTHORIZED_AUDIO'
        ? hitOMissAudioProvider
            .getPlayableSongs()
            .filter((song) => hitOMissAudioProvider.hasAuthorizedAudio(song.id))
        : hitOMissAudioProvider.getFullMetadataCatalog();

    // In SHARED mode, every player gets a fresh unused song per round
    const multiplier = room.config.deviceMode === 'SHARED' ? Math.max(1, room.players.size) : 1;
    const totalSongsNeeded = room.config.totalRounds * multiplier;

    const selected = selectBalancedSongs(
      pool,
      room.config.enabledDecades,
      totalSongsNeeded,
      new Set(),
      () => this.secureRandom(),
      new Set(room.recentSongIds)
    );

    if (selected.length === 0) {
      this.sendToSocket(ws, {
        type: 'ERROR',
        code: 'EMPTY_SONG_POOL',
        message: 'No hay canciones disponibles en las épocas seleccionadas.',
      });
      return;
    }

    this.resetMatchScores(room);
    room.sessionMode = desiredMode;
    room.selectedSongs = selected;
    room.usedSongIds.clear();
    room.currentRound = 0;
    room.lastReveal = null;
    room.finalStandings = null;

    this.startNextRound(room);
  }

  private drawFreshSong(room: ServerRoom): HomSongMetadata | null {
    while (room.selectedSongs.length > 0) {
      const next = room.selectedSongs.shift()!;
      if (!room.usedSongIds.has(next.id)) {
        room.usedSongIds.add(next.id);
        if (!room.recentSongIds.includes(next.id)) {
          room.recentSongIds.push(next.id);
          if (room.recentSongIds.length > 150) {
            room.recentSongIds.shift();
          }
        }
        return next;
      }
    }
    return null;
  }

  private startNextRound(room: ServerRoom): void {
    this.clearTimers(room);
    hitOMissAudioProvider.revokeRoomTokens(room.code);

    if (room.currentRound >= room.config.totalRounds) {
      this.finishMatch(room, null);
      return;
    }

    const nextSong = this.drawFreshSong(room);
    if (!nextSong) {
      this.finishMatch(
        room,
        'Se agotó el repertorio disponible en las épocas seleccionadas.'
      );
      return;
    }

    room.currentRound += 1;
    const roundId = this.nextId('hom_r');
    const progressByPlayer = new Map<string, PlayerRoundProgressInternal>();
    for (const pid of room.players.keys()) {
      progressByPlayer.set(pid, emptyProgress());
    }

    const sharedTurnOrder =
      room.config.deviceMode === 'SHARED'
        ? Array.from(room.players.keys())
        : [];

    const audioToken =
      room.sessionMode === 'AUTHORIZED_AUDIO'
        ? hitOMissAudioProvider.issueRoundAudioToken(room.code, roundId, nextSong.id)
        : null;

    const round: ActiveRoundInternal = {
      roundId,
      roundNumber: room.currentRound,
      song: nextSong,
      sessionMode: room.sessionMode,
      audioStreamToken: audioToken,
      audioAvailable: Boolean(audioToken),
      audioUnavailableReason:
        room.sessionMode === 'DEMO_NO_AUDIO'
          ? 'Modo demostración sin audio autorizado configurado.'
          : audioToken
          ? null
          : 'No se pudo obtener una fuente de audio autorizada para esta canción.',
      answerTimerSeconds: room.config.answerTimerSeconds,
      countdownEndsAt: null,
      startedAt: null,
      endsAt: null,
      progressByPlayer,
      sharedTurnOrder,
      sharedTurnIndex: 0,
      sharedCompletedPlayerIds: new Set(),
      sharedTurnSongHistory: [nextSong],
      resolvedEmitted: false,
    };

    room.activeRound = round;
    room.lastReveal = null;

    if (room.config.deviceMode === 'SHARED') {
      room.phase = 'SHARED_HANDOFF';
      this.broadcastState(room);
    } else {
      this.startActiveCountdownAndPlay(room, round);
    }
  }

  private startActiveCountdownAndPlay(room: ServerRoom, round: ActiveRoundInternal): void {
    this.clearTimers(room);
    const now = Date.now();
    round.countdownEndsAt = now + COUNTDOWN_DURATION_MS;
    round.startedAt = null;
    round.endsAt = null;
    room.phase = 'COUNTDOWN';
    this.broadcastState(room);

    room.countdownTimer = setTimeout(() => {
      room.countdownTimer = null;
      if (room.activeRound !== round || room.phase !== 'COUNTDOWN') return;
      const playNow = Date.now();
      round.countdownEndsAt = null;
      round.startedAt = playNow;
      round.endsAt = playNow + round.answerTimerSeconds * 1000;
      room.phase = 'ROUND_ACTIVE';
      this.broadcastState(room);

      room.roundTimer = setTimeout(() => {
        room.roundTimer = null;
        if (room.activeRound !== round || room.phase !== 'ROUND_ACTIVE') return;
        this.onRoundOrSharedTurnExpired(room, round);
      }, round.answerTimerSeconds * 1000);
    }, COUNTDOWN_DURATION_MS);
  }

  private handleRegisterExcerptPlay(
    room: ServerRoom,
    conn: ClientConnection,
    roundId: string,
    requestId?: string
  ): void {
    const round = room.activeRound;
    if (!round || round.roundId !== roundId || room.phase !== 'ROUND_ACTIVE') return;

    const targetId =
      room.config.deviceMode === 'SHARED'
        ? round.sharedTurnOrder[round.sharedTurnIndex]
        : conn.playerId;
    if (!targetId) return;

    const prog = round.progressByPlayer.get(targetId);
    if (!prog || !round.audioAvailable) return;

    // Anti-restart policy: only ONE 10s excerpt listen per player/turn
    if (prog.excerptListened) {
      this.sendToSocket(conn.ws, {
        type: 'ERROR',
        code: 'EXCERPT_ALREADY_PLAYED',
        message: 'Ya has escuchado el fragmento de 10 segundos de esta ronda.',
        requestId,
      });
      return;
    }

    const now = Date.now();
    prog.excerptListened = true;
    prog.excerptStartedAt = now;
    prog.excerptEndsAt = now + HOM_EXCERPT_MAX_SECONDS * 1000;

    this.sendToSocket(conn.ws, {
      type: 'PLAYBACK_GRANTED',
      roundId: round.roundId,
      startedAt: now,
      endsAt: prog.excerptEndsAt,
      excerptStartSec: round.song.excerptStartSec,
      excerptEndSec: Math.min(
        round.song.excerptStartSec + HOM_EXCERPT_MAX_SECONDS,
        round.song.excerptEndSec
      ),
      requestId,
    });
    this.broadcastState(room);
  }

  private handleReportAudioError(
    room: ServerRoom,
    playerId: string | null,
    roundId: string,
    reason?: string
  ): void {
    const round = room.activeRound;
    if (!round || round.roundId !== roundId || !playerId) return;
    const targetId =
      room.config.deviceMode === 'SHARED'
        ? round.sharedTurnOrder[round.sharedTurnIndex]
        : playerId;
    const prog = targetId ? round.progressByPlayer.get(targetId) : undefined;
    if (prog) {
      prog.audioErrorProtected = true;
      // Allow up to 2 safe retries if playback failed due to autoplay/network before listening
      if (prog.audioErrorRetries < 2) {
        prog.audioErrorRetries += 1;
        prog.excerptListened = false;
        prog.excerptStartedAt = null;
        prog.excerptEndsAt = null;
      }
    }
    this.broadcastNotification(
      room,
      reason
        ? `No se pudo reproducir el audio (${reason}). No se aplicará penalización.`
        : 'Problema técnico con el audio. No se aplicará penalización.',
      'warning'
    );
    this.broadcastState(room);
  }

  private applyPointsToPlayerAndTeam(
    room: ServerRoom,
    player: HomPlayer,
    delta: number,
    flags?: { artistHit?: boolean; titleHit?: boolean; perfectHit?: boolean; skipped?: boolean }
  ): void {
    player.score += delta;
    if (flags?.artistHit) player.artistHits += 1;
    if (flags?.titleHit) player.titleHits += 1;
    if (flags?.perfectHit) player.perfectHits += 1;
    if (flags?.skipped) player.skipsCount += 1;

    if (room.config.gameMode === 'TEAM' && player.teamId) {
      const team = room.teams.find((t) => t.id === player.teamId);
      if (team) {
        team.score += delta;
        if (flags?.artistHit) team.artistHits += 1;
        if (flags?.titleHit) team.titleHits += 1;
        if (flags?.perfectHit) team.perfectHits += 1;
        if (flags?.skipped) team.skipsCount += 1;
      }
    }
  }

  private handleSubmitGuess(
    room: ServerRoom,
    conn: ClientConnection,
    msg: Extract<HomClientMessage, { type: 'SUBMIT_GUESS' }>
  ): void {
    const round = room.activeRound;
    if (!round || round.roundId !== msg.roundId || room.phase !== 'ROUND_ACTIVE') {
      this.sendToSocket(conn.ws, {
        type: 'ERROR',
        message: 'La ronda no está activa.',
        requestId: msg.requestId,
      });
      return;
    }

    const activeSharedId =
      room.config.deviceMode === 'SHARED'
        ? round.sharedTurnOrder[round.sharedTurnIndex]
        : null;
    const targetPlayerId =
      room.config.deviceMode === 'SHARED'
        ? msg.forPlayerId && msg.forPlayerId === activeSharedId
          ? msg.forPlayerId
          : activeSharedId
        : conn.playerId;

    if (!targetPlayerId) return;
    if (room.config.deviceMode === 'SHARED' && !this.requireHost(room, conn.playerId)) {
      return;
    }

    const player = room.players.get(targetPlayerId);
    const prog = round.progressByPlayer.get(targetPlayerId);
    if (!player || !prog) return;

    const artistText = this.sanitizeGuess(msg.artistText);
    const titleText = this.sanitizeGuess(msg.titleText);

    if (!artistText && !titleText) return;

    const evalRes = evaluateSongGuess({
      song: round.song,
      artistText: prog.artistCorrect ? undefined : artistText,
      titleText: prog.titleCorrect ? undefined : titleText,
      alreadyArtistCorrect: prog.artistCorrect,
      alreadyTitleCorrect: prog.titleCorrect,
      alreadySkipped: prog.skipped,
      previousPointsEarned: prog.pointsEarned,
    });

    if (evalRes.kind === 'WRONG') {
      prog.wrongAttempts += 1;
    }

    if (artistText && !prog.artistCorrect) prog.artistSubmitted = artistText;
    if (titleText && !prog.titleCorrect) prog.titleSubmitted = titleText;

    if (evalRes.pointsDelta > 0) {
      const becamePerfect =
        !prog.completed && evalRes.artistNowCorrect && evalRes.titleNowCorrect;
      this.applyPointsToPlayerAndTeam(room, player, evalRes.pointsDelta, {
        artistHit: evalRes.artistNewlyMatched,
        titleHit: evalRes.titleNewlyMatched,
        perfectHit: becamePerfect,
      });
    }

    prog.artistCorrect = evalRes.artistNowCorrect;
    prog.titleCorrect = evalRes.titleNowCorrect;
    prog.pointsEarned = evalRes.totalRoundPoints;
    if (prog.artistCorrect && prog.titleCorrect) {
      prog.completed = true;
    }

    // STRICT PRIVACY: build private personal feedback event sent ONLY to the submitting socket.
    // - ARTIST_ONLY: officialTitle and artwork MUST be null!
    // - TITLE_ONLY or BOTH_CORRECT: includes official title, artist, artwork.
    const includeFullReveal =
      evalRes.kind === 'TITLE_ONLY' || evalRes.kind === 'BOTH_CORRECT';
    const feedback: HomGuessFeedbackEvent = {
      eventId: this.nextId('hom_fb'),
      roundId: round.roundId,
      kind: evalRes.kind,
      pointsAwarded: evalRes.pointsDelta,
      totalRoundPoints: evalRes.totalRoundPoints,
      submittedArtistText: artistText || null,
      submittedTitleText: titleText || null,
      officialArtist:
        evalRes.kind === 'ARTIST_ONLY' || includeFullReveal ? round.song.artist : null,
      officialTitle: includeFullReveal ? round.song.title : null,
      artwork: includeFullReveal ? round.song.artwork : null,
      featuredArtists: includeFullReveal ? round.song.featuredArtists : null,
    };

    this.sendToSocket(conn.ws, {
      type: 'GUESS_FEEDBACK',
      feedback,
      requestId: msg.requestId,
    });

    this.checkRoundCompletion(room, round);
  }

  private handleSkipRound(
    room: ServerRoom,
    conn: ClientConnection,
    roundId: string,
    forPlayerId?: string,
    requestId?: string
  ): void {
    const round = room.activeRound;
    if (!round || round.roundId !== roundId || room.phase !== 'ROUND_ACTIVE') return;

    const targetPlayerId =
      room.config.deviceMode === 'SHARED'
        ? forPlayerId && forPlayerId === round.sharedTurnOrder[round.sharedTurnIndex]
          ? forPlayerId
          : round.sharedTurnOrder[round.sharedTurnIndex]
        : conn.playerId;

    if (!targetPlayerId) return;
    if (room.config.deviceMode === 'SHARED' && !this.requireHost(room, conn.playerId)) {
      return;
    }

    const player = room.players.get(targetPlayerId);
    const prog = round.progressByPlayer.get(targetPlayerId);
    if (!player || !prog) return;

    const skipEval = evaluateSkipPenalty({
      configuredPenalty: room.config.skipPenalty,
      alreadySkipped: prog.skipped,
      alreadyCompleted: prog.completed,
      audioErrorOccurred: prog.audioErrorProtected || (round.sessionMode === 'AUTHORIZED_AUDIO' && !round.audioAvailable),
      previousPointsEarned: prog.pointsEarned,
    });

    if (!skipEval.accepted) return;

    prog.skipped = true;
    prog.completed = true;
    prog.pointsEarned = skipEval.totalRoundPoints;

    if (skipEval.pointsDelta !== 0) {
      this.applyPointsToPlayerAndTeam(room, player, skipEval.pointsDelta, {
        skipped: true,
      });
    } else {
      player.skipsCount += 1;
    }

    this.sendToSocket(conn.ws, {
      type: 'GUESS_FEEDBACK',
      feedback: {
        eventId: this.nextId('hom_fb'),
        roundId: round.roundId,
        kind: 'SKIPPED',
        pointsAwarded: skipEval.pointsDelta,
        totalRoundPoints: skipEval.totalRoundPoints,
        submittedArtistText: null,
        submittedTitleText: null,
        officialArtist: null,
        officialTitle: null,
        artwork: null,
        featuredArtists: null,
        reason:
          skipEval.pointsDelta === 0
            ? 'Ronda saltada sin penalización por incidencia técnica.'
            : `Has saltado la canción (${skipEval.pointsDelta} pts).`,
      },
      requestId,
    });

    this.checkRoundCompletion(room, round);
  }

  private checkRoundCompletion(room: ServerRoom, round: ActiveRoundInternal): void {
    if (room.config.deviceMode === 'SHARED') {
      const currentPlayerId = round.sharedTurnOrder[round.sharedTurnIndex];
      const currentProg = currentPlayerId ? round.progressByPlayer.get(currentPlayerId) : null;
      if (currentProg?.completed) {
        this.advanceSharedTurnOrReveal(room, round);
        return;
      }
      this.broadcastState(room);
      return;
    }

    // MULTI mode: end round early only when ALL players have completed (both correct or skipped)
    const allCompleted = Array.from(room.players.keys()).every(
      (pid) => round.progressByPlayer.get(pid)?.completed === true
    );
    if (allCompleted) {
      this.clearTimers(room);
      this.revealRound(room, round);
    } else {
      this.broadcastState(room);
    }
  }

  private onRoundOrSharedTurnExpired(room: ServerRoom, round: ActiveRoundInternal): void {
    if (room.config.deviceMode === 'SHARED') {
      this.advanceSharedTurnOrReveal(room, round);
    } else {
      this.revealRound(room, round);
    }
  }

  private advanceSharedTurnOrReveal(room: ServerRoom, round: ActiveRoundInternal): void {
    this.clearTimers(room);
    const finishedPlayerId = round.sharedTurnOrder[round.sharedTurnIndex];
    if (finishedPlayerId) {
      round.sharedCompletedPlayerIds.add(finishedPlayerId);
      const prog = round.progressByPlayer.get(finishedPlayerId);
      if (prog) prog.completed = true;
    }

    // Build reveal for the finished turn so SHARED players see what their song was
    const revealSnapshot = this.buildRevealPayload(room, round, finishedPlayerId ?? null);

    if (round.sharedTurnIndex + 1 < round.sharedTurnOrder.length) {
      // Prepare fresh unused song for the next player's turn so nobody peeks!
      const freshSong = this.drawFreshSong(room);
      if (freshSong) {
        hitOMissAudioProvider.revokeRoomTokens(room.code);
        round.sharedTurnIndex += 1;
        round.song = freshSong;
        round.sharedTurnSongHistory.push(freshSong);
        const token =
          room.sessionMode === 'AUTHORIZED_AUDIO'
            ? hitOMissAudioProvider.issueRoundAudioToken(room.code, round.roundId, freshSong.id)
            : null;
        round.audioStreamToken = token;
        round.audioAvailable = Boolean(token);
        round.countdownEndsAt = null;
        round.startedAt = null;
        round.endsAt = null;
        room.lastReveal = revealSnapshot;
        room.phase = 'SHARED_HANDOFF';
        this.broadcastState(room);
        return;
      }
    }

    this.revealRound(room, round, finishedPlayerId ?? null);
  }

  private buildRevealPayload(
    room: ServerRoom,
    round: ActiveRoundInternal,
    onlyPlayerId: string | null
  ): HomRoundReveal {
    const teamRoundPoints: Record<string, number> = {};
    for (const t of room.teams) {
      teamRoundPoints[t.id] = 0;
    }

    const playerResults: HomPlayerRoundResult[] = [];
    for (const player of room.players.values()) {
      if (onlyPlayerId && player.id !== onlyPlayerId) continue;
      const prog = round.progressByPlayer.get(player.id) ?? emptyProgress();
      const team = player.teamId ? room.teams.find((t) => t.id === player.teamId) : undefined;
      if (team) {
        teamRoundPoints[team.id] = (teamRoundPoints[team.id] || 0) + prog.pointsEarned;
      }
      playerResults.push({
        playerId: player.id,
        playerName: player.name,
        playerAvatar: player.avatar,
        teamId: player.teamId,
        teamName: team?.name ?? null,
        teamColor: team?.color ?? null,
        artistCorrect: prog.artistCorrect,
        titleCorrect: prog.titleCorrect,
        skipped: prog.skipped,
        pointsAwarded: prog.pointsEarned,
        artistSubmitted: prog.artistSubmitted,
        titleSubmitted: prog.titleSubmitted,
        audioErrorProtected: prog.audioErrorProtected,
      });
    }

    return {
      roundId: round.roundId,
      roundNumber: round.roundNumber,
      songId: round.song.id,
      title: round.song.title,
      artist: round.song.artist,
      featuredArtists: round.song.featuredArtists,
      year: round.song.year,
      decade: round.song.decade,
      genre: round.song.genre,
      country: round.song.country,
      albumRef: round.song.albumRef ?? null,
      artwork: round.song.artwork,
      audioWasAvailable: round.audioAvailable,
      playbackSource: round.song.playbackSource,
      licenseLabel: hitOMissAudioProvider.getLicenseMeta(round.song.id)?.licenseLabel ?? null,
      attributionUrl: hitOMissAudioProvider.getLicenseMeta(round.song.id)?.attributionUrl ?? null,
      playerResults,
      teamRoundPoints,
      revealedAt: Date.now(),
    };
  }

  private revealRound(
    room: ServerRoom,
    round: ActiveRoundInternal,
    onlyPlayerId: string | null = null
  ): void {
    if (round.resolvedEmitted) return;
    round.resolvedEmitted = true;
    this.clearTimers(room);
    hitOMissAudioProvider.revokeRoomTokens(room.code);

    room.lastReveal = this.buildRevealPayload(room, round, onlyPlayerId);
    room.phase = 'ROUND_REVEAL';
    this.broadcastState(room);
  }

  private advanceToNextRoundOrFinish(room: ServerRoom): void {
    if (room.currentRound >= room.config.totalRounds) {
      this.finishMatch(room, null);
      return;
    }
    this.startNextRound(room);
  }

  private finishMatch(room: ServerRoom, poolNotice: string | null): void {
    this.clearTimers(room);
    hitOMissAudioProvider.revokeRoomTokens(room.code);
    const winners = computeFinalWinners(
      room.config.gameMode,
      Array.from(room.players.values()),
      room.teams
    );
    room.finalStandings = {
      winningPlayerIds: winners.winningPlayerIds,
      winningTeamIds: winners.winningTeamIds,
      isTie: winners.isTie,
      totalRoundsPlayed: room.currentRound,
      poolNotice,
    };
    room.phase = 'FINAL_RESULTS';
    this.broadcastState(room);
  }
}
