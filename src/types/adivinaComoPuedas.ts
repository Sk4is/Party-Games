/**
 * Shared types and constants for "Adivina Como Puedas" (temporary name).
 * Changing ACP_GAME_NAME updates the player-facing name everywhere.
 */

export const ACP_GAME_TYPE = 'adivina-como-puedas' as const;
export const ACP_GAME_NAME = 'Adivina Como Puedas';
export const ACP_WS_PATH = '/ws/adivina-como-puedas';

export type AcpDeviceMode = 'SHARED' | 'MULTI';

export type AcpClueModeConfig = 'DESCRIBIR' | 'MIMICA' | 'ONOMATOPEYAS' | 'ALEATORIO';
export type AcpActiveClueMode = 'DESCRIBIR' | 'MIMICA' | 'ONOMATOPEYAS';

export type AcpBuzzerTarget = 'ALL_DEVICES' | 'CLUE_GIVER_ONLY';

export type AcpPhase =
  | 'LOBBY'
  | 'TURN_PREPARATION'
  | 'TURN_ACTIVE'
  | 'TURN_RESULTS'
  | 'FINAL_RESULTS';

export type AcpCategoryId =
  | 'peliculas'
  | 'series'
  | 'videojuegos'
  | 'artistas-musicales'
  | 'famosos'
  | 'personajes-ficticios'
  | 'animales'
  | 'objetos'
  | 'deportes';

export interface AcpCategoryMeta {
  id: AcpCategoryId;
  label: string;
  description: string;
  emoji: string;
}

export const ACP_CATEGORIES: AcpCategoryMeta[] = [
  { id: 'peliculas', label: 'Películas', description: 'Clásicos y éxitos de taquilla', emoji: '🎬' },
  { id: 'series', label: 'Series', description: 'Series de TV y streaming', emoji: '📺' },
  { id: 'videojuegos', label: 'Videojuegos', description: 'Consolas, PC e indies míticos', emoji: '🎮' },
  { id: 'artistas-musicales', label: 'Artistas musicales', description: 'Cantantes y bandas famosas', emoji: '🎤' },
  { id: 'famosos', label: 'Famosos', description: 'Celebridades, creadores y deportistas', emoji: '🌟' },
  { id: 'personajes-ficticios', label: 'Personajes ficticios', description: 'Héroes, villanos e iconos pop', emoji: '🦸' },
  { id: 'animales', label: 'Animales', description: 'Fauna salvaje, doméstica y exótica', emoji: '🦁' },
  { id: 'objetos', label: 'Objetos', description: 'Cosas cotidianas y curiosas', emoji: '📦' },
  { id: 'deportes', label: 'Deportes', description: 'Disciplinas olímpicas y populares', emoji: '⚽' },
];

export const ACP_CLUE_MODE_META: Record<
  AcpActiveClueMode,
  { label: string; shortRule: string; icon: string; color: string; bgClass: string; borderClass: string }
> = {
  DESCRIBIR: {
    label: 'Describir',
    shortRule: 'Explica con palabras sin decir la palabra ni derivados evidentes.',
    icon: '🗣️',
    color: '#38bdf8',
    bgClass: 'bg-sky-500/15',
    borderClass: 'border-sky-400/50',
  },
  MIMICA: {
    label: 'Mímica',
    shortRule: 'Solo gestos y expresión corporal. Prohibido hablar o hacer sonidos.',
    icon: '🤸',
    color: '#a78bfa',
    bgClass: 'bg-violet-500/15',
    borderClass: 'border-violet-400/50',
  },
  ONOMATOPEYAS: {
    label: 'Onomatopeyas',
    shortRule: 'Solo efectos sonoros, imitaciones y ruidos. Sin describir con palabras.',
    icon: '🔊',
    color: '#fb923c',
    bgClass: 'bg-orange-500/15',
    borderClass: 'border-orange-400/50',
  },
};

export interface AcpTeamColorOption {
  id: string;
  name: string;
  hex: string;
}

export const ACP_TEAM_COLORS: AcpTeamColorOption[] = [
  { id: 'blue', name: 'Azul', hex: '#3b82f6' },
  { id: 'red', name: 'Rojo', hex: '#ef4444' },
  { id: 'emerald', name: 'Verde', hex: '#10b981' },
  { id: 'amber', name: 'Amarillo', hex: '#f59e0b' },
  { id: 'violet', name: 'Violeta', hex: '#8b5cf6' },
  { id: 'pink', name: 'Rosa', hex: '#ec4899' },
  { id: 'cyan', name: 'Cian', hex: '#06b6d4' },
  { id: 'orange', name: 'Naranja', hex: '#f97316' },
];

export const ACP_MIN_TEAMS = 2;
export const ACP_MAX_TEAMS = 8;
export const ACP_MIN_TURN_DURATION = 10;
export const ACP_MAX_TURN_DURATION = 300;
export const ACP_DEFAULT_TURN_DURATIONS = [30, 45, 60, 90, 120] as const;

export interface AcpWordEntry {
  id: string;
  text: string;
  category: AcpCategoryId;
  /** Optional explicit whitelist of clue modes suitable for this word. Defaults to all 3. */
  allowedModes?: AcpActiveClueMode[];
}

export interface AcpConfig {
  selectedCategories: AcpCategoryId[];
  clueMode: AcpClueModeConfig;
  teamCount: number;
  totalRounds: number;
  turnDurationSeconds: number;
  deviceMode: AcpDeviceMode;
  pointsPerCorrect: number;
  skipPenalty: number;
  soundEnabled: boolean;
  buzzerVolume: number; // 0.0 to 1.0
  buzzerTarget: AcpBuzzerTarget;
}

export const ACP_DEFAULT_CONFIG: AcpConfig = {
  selectedCategories: ['peliculas', 'videojuegos', 'animales', 'objetos', 'famosos'],
  clueMode: 'ALEATORIO',
  teamCount: 2,
  totalRounds: 5,
  turnDurationSeconds: 60,
  deviceMode: 'SHARED',
  pointsPerCorrect: 100,
  skipPenalty: 0,
  soundEnabled: true,
  buzzerVolume: 0.85,
  buzzerTarget: 'ALL_DEVICES',
};

export interface AcpPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  teamId: string | null;
  isHost: boolean;
  isConnected: boolean;
  isManual: boolean; // True when added by host in SHARED device mode
}

export interface AcpTeam {
  id: string;
  name: string;
  color: string;
  score: number;
  correctTotal: number;
  skippedTotal: number;
  /** Player IDs who have already given clues in the current rotation cycle */
  usedClueGiverIds: string[];
  turnsCompleted: number;
}

export interface AcpTurnWordOutcome {
  wordId: string;
  word: string;
  category: AcpCategoryId;
  clueMode: AcpActiveClueMode;
  outcome: 'CORRECT' | 'SKIPPED';
  pointsDelta: number;
  timestamp: number;
}

export interface AcpCurrentTurnPublic {
  turnId: string;
  roundNumber: number;
  turnNumberInMatch: number; // 1-based global turn index
  totalTurnsInMatch: number;
  teamId: string;
  clueGiverId: string;
  clueGiverName: string;
  clueGiverAvatar: string;
  nextTeamId: string | null;
  nextTeamName: string | null;
  durationSeconds: number;
  startedAt: number | null; // Server timestamp ms
  endsAt: number | null; // Server authoritative deadline ms
  correctCount: number;
  skippedCount: number;
  turnScore: number;
  lastActionFeedback?: {
    id: string;
    outcome: 'CORRECT' | 'SKIPPED';
    pointsDelta: number;
    clueMode: AcpActiveClueMode;
    timestamp: number;
  } | null;
  /** Only populated for authorized viewer during TURN_ACTIVE — never leaked to others */
  secretWord?: {
    id: string;
    text: string;
    category: AcpCategoryId;
    categoryLabel: string;
    clueMode: AcpActiveClueMode;
  } | null;
  /** True only when the current viewer is authorized to see the word & submit actions */
  isAuthorizedClueGiver?: boolean;
  /** True if the active clue giver disconnected while in MULTI mode */
  clueGiverDisconnected?: boolean;
  /** Current clue mode visible to all ONLY once TURN_ACTIVE starts (or to clue giver) */
  activeClueMode?: AcpActiveClueMode | null;
  /** Category visible to spectators during active turn? Only general hint category label */
  activeCategoryLabel?: string | null;
}

export interface AcpTurnSummary {
  turnId: string;
  roundNumber: number;
  teamId: string;
  teamName: string;
  teamColor: string;
  clueGiverId: string;
  clueGiverName: string;
  pointsEarned: number;
  correctCount: number;
  skippedCount: number;
  words: AcpTurnWordOutcome[];
  endedReason: 'TIMEOUT' | 'HOST_ENDED';
  endedAt: number;
  nextTeamId: string | null;
  nextTeamName: string | null;
  isLastTurnOfMatch: boolean;
}

export interface AcpRoomState {
  code: string;
  gameType: typeof ACP_GAME_TYPE;
  hostId: string;
  phase: AcpPhase;
  stateVersion: number;
  serverNow: number;
  config: AcpConfig;
  players: AcpPlayer[];
  teams: AcpTeam[];
  currentRound: number;
  currentTurnTeamIndex: number;
  currentTurn: AcpCurrentTurnPublic | null;
  lastTurnSummary: AcpTurnSummary | null;
  usedWordsCount: number;
  totalPoolWordsCount: number;
  remainingPoolWordsCount: number;
  poolResetsCount: number;
  poolExhausted?: boolean;
  poolExhaustedMessage?: string | null;
  winningTeamIds: string[];
  winnerTeamName: string | null;
  notification?: {
    id: string;
    text: string;
    variant: 'info' | 'warning' | 'success';
  } | null;
}

export interface AcpPlayerPayload {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

export type AcpClientMessage =
  | { type: 'JOIN_ROOM'; code: string; player: AcpPlayerPayload }
  | { type: 'RECONNECT'; code: string; playerId: string }
  | { type: 'PING'; clientSentAt?: number }
  | { type: 'UPDATE_CONFIG'; config: Partial<AcpConfig>; requestId?: string }
  | { type: 'ADD_MANUAL_PLAYER'; name: string; teamId?: string; avatar?: string; requestId?: string }
  | { type: 'REMOVE_PLAYER'; playerId: string; requestId?: string }
  | { type: 'RENAME_PLAYER'; playerId: string; name: string; requestId?: string }
  | { type: 'ASSIGN_PLAYER_TEAM'; playerId: string; teamId: string | null; requestId?: string }
  | { type: 'CREATE_TEAM'; name?: string; color?: string; requestId?: string }
  | { type: 'DELETE_TEAM'; teamId: string; requestId?: string }
  | { type: 'UPDATE_TEAM'; teamId: string; name?: string; color?: string; requestId?: string }
  | { type: 'BALANCE_TEAMS'; requestId?: string }
  | { type: 'TRANSFER_HOST'; targetPlayerId: string; requestId?: string }
  | { type: 'START_GAME'; requestId?: string }
  | { type: 'START_TURN'; turnId: string; requestId?: string }
  | { type: 'MARK_CORRECT'; turnId: string; wordId: string; requestId?: string }
  | { type: 'SKIP_WORD'; turnId: string; wordId: string; requestId?: string }
  | { type: 'REPLACE_CLUE_GIVER'; turnId: string; targetPlayerId?: string; requestId?: string }
  | { type: 'FORCE_END_TURN'; turnId: string; requestId?: string }
  | { type: 'NEXT_TURN'; turnId: string; requestId?: string }
  | { type: 'END_MATCH'; requestId?: string }
  | { type: 'PLAY_AGAIN'; requestId?: string }
  | { type: 'RETURN_TO_LOBBY'; requestId?: string }
  | { type: 'LEAVE_ROOM' };

export type AcpServerMessage =
  | { type: 'ROOM_STATE'; state: AcpRoomState; serverNow: number }
  | {
      type: 'TURN_ENDED';
      turnId: string;
      teamId: string;
      clueGiverId: string;
      endedAt: number;
      buzzerTarget: AcpBuzzerTarget;
      soundEnabled: boolean;
      buzzerVolume: number;
      deviceMode: AcpDeviceMode;
    }
  | { type: 'ERROR'; message: string; code?: string; requestId?: string }
  | { type: 'NOTIFICATION'; id: string; text: string; variant: 'info' | 'warning' | 'success' }
  | { type: 'PONG'; clientSentAt?: number; serverNow: number };
