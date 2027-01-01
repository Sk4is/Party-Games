/**
 * Shared types and constants for "LA RESPUESTA POPULAR" inside FAM2PLAY.
 */

export const T5I_GAME_TYPE = 'top-5-imposible' as const;
export const T5I_GAME_NAME = 'La Respuesta Popular';
export const T5I_WS_PATH = '/ws/top-5-imposible';

export type T5iGameMode = 'INDIVIDUAL' | 'TEAM';
export type T5iDeviceMode = 'MULTI' | 'SHARED';

export type T5iPhase =
  | 'LOBBY'
  | 'QUESTION_ACTIVE'
  | 'SHARED_HANDOFF'
  | 'ROUND_REVEAL'
  | 'FINAL_RESULTS';

export type T5iCategoryId =
  | 'vida-cotidiana'
  | 'situaciones-sociales'
  | 'familia-celebraciones'
  | 'viajes-vacaciones'
  | 'tecnologia'
  | 'cultura-entretenimiento'
  | 'situaciones-inesperadas'
  | 'habitos-errores'
  | 'comida-cocina'
  | 'deportes-ocio'
  | 'naturaleza-ciencia'
  | 'trabajo-estudios';

export interface T5iCategoryMeta {
  id: T5iCategoryId;
  label: string;
  description: string;
  emoji: string;
}

export const T5I_CATEGORIES: T5iCategoryMeta[] = [
  { id: 'vida-cotidiana', label: 'Vida cotidiana', description: 'Casa, rutinas y objetos de diario', emoji: '🏠' },
  { id: 'comida-cocina', label: 'Comida y cocina', description: 'Platos, sabores, postres y recetas', emoji: '🍳' },
  { id: 'cultura-entretenimiento', label: 'Cultura y ocio', description: 'Cine, TV, música y ficción', emoji: '🎬' },
  { id: 'deportes-ocio', label: 'Deportes y juego', description: 'Deportes, videojuegos y aficiones', emoji: '⚽' },
  { id: 'tecnologia', label: 'Tecnología e internet', description: 'Móviles, apps, redes y oficina', emoji: '💻' },
  { id: 'viajes-vacaciones', label: 'Viajes y transporte', description: 'Aeropuertos, playa, rutas y hoteles', emoji: '✈️' },
  { id: 'naturaleza-ciencia', label: 'Naturaleza y ciencia', description: 'Animales, geografía, espacio e inventos', emoji: '🌍' },
  { id: 'trabajo-estudios', label: 'Trabajo y estudios', description: 'Oficios, colegio, historia y saber', emoji: '🎓' },
  { id: 'familia-celebraciones', label: 'Familia y fiestas', description: 'Bodas, Navidad, infancia y regalos', emoji: '🎉' },
  { id: 'situaciones-sociales', label: 'Situaciones sociales', description: 'Amigos, convivencia y etiqueta', emoji: '🤝' },
  { id: 'situaciones-inesperadas', label: 'Imprevistos', description: 'Miedos, sorpresas y ocurrencias', emoji: '⚡' },
  { id: 'habitos-errores', label: 'Hábitos y despistes', description: 'Manías, olvidos y excusas', emoji: '😅' },
];

export const T5I_TEAM_COLORS = [
  { id: 'sky', name: 'Azul', hex: '#38bdf8' },
  { id: 'rose', name: 'Coral', hex: '#fb7185' },
  { id: 'emerald', name: 'Esmeralda', hex: '#34d399' },
  { id: 'amber', name: 'Ámbar', hex: '#fbbf24' },
  { id: 'violet', name: 'Violeta', hex: '#a78bfa' },
] as const;

export const T5I_MIN_PLAYERS = 2;
export const T5I_MAX_PLAYERS = 10;
export const T5I_MIN_TEAMS = 2;
export const T5I_MAX_TEAMS = 5;
export const T5I_MIN_ROUNDS = 1;
export const T5I_MAX_ROUNDS = 30;
export const T5I_PRESET_ROUNDS = [5, 10, 15, 20] as const;
export const T5I_PRESET_TIMERS = [15, 30, 45, 60] as const;
export const T5I_MIN_TIMER_SECONDS = 10;
export const T5I_MAX_TIMER_SECONDS = 120;

export type T5iVerificationStatus = 'verified_protoqa' | 'editorial_ranking' | 'estimated_unverified';

export interface T5iRankedAnswer {
  id: string;
  /** Canonical Spanish display label shown during reveal */
  label: string;
  /** Normalized original English label from ProtoQA cluster (empty for editorial rankings) */
  originalLabelEn: string;
  /** Exact raw count from ProtoQA dataset cluster (0 for editorial rankings — never fabricated) */
  originalCount: number;
  /** Exact share of respondents within included ProtoQA clusters (0 for editorial rankings) */
  percentage: number;
  /** Deterministic game points */
  points: number;
  /** 1-based rank (1 = most popular) */
  rank: number;
  /** Accepted Spanish & Spain/LatAm regional synonyms */
  synonyms: string[];
  /** True if this answer was added editorially to reach 10 ranked answers (no survey count/percentage invented) */
  isEstimatedSupplement?: boolean;
}

export interface T5iQuestion {
  id: string;
  prompt: string;
  originalQuestionEn: string;
  category: T5iCategoryId;
  familyFriendly: boolean;
  verificationStatus: T5iVerificationStatus;
  sourceId: string;
  sourceName: string;
  sourceDataset: 'train.jsonl' | 'dev.scraped.jsonl' | 'dev.crowdsourced.jsonl' | 'editorial_curated';
  sourceUrl: string;
  license: string;
  /** Sum of originalCount across all included ranked answers (0 for editorial rankings) */
  totalResponses: number;
  /** Answers ordered from most popular (rank 1) to least popular (strictly 10 ranked answers) */
  answers: T5iRankedAnswer[];
  /** True when a ProtoQA question keeps its original survey clusters plus clearly marked editorial supplements to reach 10 answers */
  hasEstimatedSupplements?: boolean;
}

export interface T5iConfig {
  gameMode: T5iGameMode;
  deviceMode: T5iDeviceMode;
  totalRounds: number;
  answerTimerSeconds: number;
  selectedCategories: T5iCategoryId[];
  familyFriendlyOnly: boolean;
  soundEnabled: boolean;
}

export const T5I_DEFAULT_CONFIG: T5iConfig = {
  gameMode: 'INDIVIDUAL',
  deviceMode: 'MULTI',
  totalRounds: 10,
  answerTimerSeconds: 30,
  selectedCategories: T5I_CATEGORIES.map((c) => c.id),
  familyFriendlyOnly: true,
  soundEnabled: true,
};

export interface T5iPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  teamId: string | null;
  score: number;
  validUniqueCount: number;
  duplicateCount: number;
  outsideRankingCount: number;
  missingCount: number;
  roundBestCount: number;
  isHost: boolean;
  isConnected: boolean;
  isManual: boolean;
}

export interface T5iTeam {
  id: string;
  name: string;
  color: string;
  score: number;
  validUniqueCount: number;
  duplicateCount: number;
  roundBestCount: number;
}

export type T5iSubmissionOutcome =
  | 'VALID_UNIQUE'
  | 'DUPLICATE'
  | 'OUTSIDE_RANKING'
  | 'NO_ANSWER';

export interface T5iSubmissionResult {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  teamId: string | null;
  teamName: string | null;
  teamColor: string | null;
  rawText: string;
  canonicalAnswerId: string | null;
  canonicalLabel: string | null;
  rank: number | null;
  originalCount: number | null;
  percentage: number | null;
  /** True if matched via conservative typo correction */
  matchedByTypo: boolean;
  /** True if the raw text was genuinely ambiguous between two ranked answers */
  wasAmbiguous: boolean;
  /** Outcome classification */
  outcome: T5iSubmissionOutcome;
  /** Player IDs who collided on this same canonical answer (includes self when DUPLICATE) */
  collidedWithPlayerIds: string[];
  /** Points actually awarded to this player (0 for duplicate, outside ranking, no answer) */
  pointsAwarded: number;
  /** Potential points the answer was worth before duplicate cancellation */
  basePoints: number;
  /** True if this is the highest-scoring valid unique answer of the round */
  isRoundBest: boolean;
  /** Whether a teammate also picked this exact canonical answer */
  teammateCollision: boolean;
}

export interface T5iRoundRevealAnswer {
  id: string;
  label: string;
  rank: number;
  originalCount: number;
  percentage: number;
  points: number;
  pickedByPlayerIds: string[];
  status: 'UNPICKED' | 'UNIQUE_VALID' | 'DUPLICATE_CANCELLED';
  isRoundBest: boolean;
  isEstimatedSupplement?: boolean;
}

export interface T5iRoundReveal {
  roundNumber: number;
  questionId: string;
  prompt: string;
  originalQuestionEn: string;
  category: T5iCategoryId;
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  verificationStatus: T5iVerificationStatus;
  hasEstimatedSupplements?: boolean;
  totalResponses: number;
  /** All ranked answers (revealed only during ROUND_REVEAL!) */
  rankedAnswers: T5iRoundRevealAnswer[];
  /** Every player's resolved submission */
  submissions: T5iSubmissionResult[];
  /** Sum of points awarded to each team in this round */
  teamRoundPoints: Record<string, number>;
  /** Player IDs tied for highest valid unique answer in this round (empty if none) */
  roundBestPlayerIds: string[];
  /** Current reveal step index for synchronized animation / host skip */
  animationSkipped: boolean;
  revealedAt: number;
}

export interface T5iCurrentRoundPublic {
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  questionId: string;
  prompt: string;
  category: T5iCategoryId;
  categoryLabel: string;
  categoryEmoji: string;
  sourceName: string;
  verificationStatus: T5iVerificationStatus;
  answerTimerSeconds: number;
  startedAt: number | null;
  endsAt: number | null;
  /** Only player IDs who have locked in an answer (never exposes text or match!) */
  submittedPlayerIds: string[];
  /** Only set for the viewer themselves in MULTI mode so they know they locked in */
  mySubmissionLocked: boolean;
  mySubmittedText: string | null;
  /** SHARED device pass-and-play turn tracking */
  sharedTurnIndex: number;
  sharedTurnOrder: string[];
  sharedActivePlayerId: string | null;
  sharedCompletedPlayerIds: string[];
}

export interface T5iFinalStandings {
  winningPlayerIds: string[];
  winningTeamIds: string[];
  isTie: boolean;
  totalRoundsPlayed: number;
  poolExhausted: boolean;
  poolExhaustedMessage: string | null;
}

export interface T5iRoomState {
  code: string;
  gameType: typeof T5I_GAME_TYPE;
  hostId: string;
  phase: T5iPhase;
  stateVersion: number;
  serverNow: number;
  config: T5iConfig;
  players: T5iPlayer[];
  teams: T5iTeam[];
  currentRound: number;
  activeRound: T5iCurrentRoundPublic | null;
  lastReveal: T5iRoundReveal | null;
  finalStandings: T5iFinalStandings | null;
  usedQuestionsCount: number;
  eligibleQuestionsCount: number;
  remainingQuestionsCount: number;
  poolExhausted: boolean;
  poolExhaustedMessage: string | null;
  roundHistoryCount: number;
  notification?: {
    id: string;
    text: string;
    variant: 'info' | 'warning' | 'success';
  } | null;
}

export interface T5iPlayerPayload {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

export type T5iClientMessage =
  | { type: 'JOIN_ROOM'; code: string; player: T5iPlayerPayload }
  | { type: 'RECONNECT'; code: string; playerId: string; reconnectToken?: string }
  | { type: 'PING'; clientSentAt?: number }
  | { type: 'UPDATE_CONFIG'; config: Partial<T5iConfig>; requestId?: string }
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
  | { type: 'SUBMIT_ANSWER'; roundId: string; text: string; forPlayerId?: string; requestId?: string }
  | { type: 'BEGIN_SHARED_TURN'; roundId: string; playerId: string; requestId?: string }
  | { type: 'SKIP_REVEAL_ANIMATION'; roundId: string; requestId?: string }
  | { type: 'NEXT_ROUND'; requestId?: string }
  | { type: 'END_MATCH'; requestId?: string }
  | { type: 'PLAY_AGAIN'; requestId?: string }
  | { type: 'RETURN_TO_LOBBY'; requestId?: string }
  | { type: 'LEAVE_ROOM' };

export type T5iServerMessage =
  | { type: 'ROOM_STATE'; state: T5iRoomState; serverNow: number }
  | { type: 'SESSION_TOKEN'; code: string; playerId: string; token: string }
  | { type: 'ANSWER_ACK'; roundId: string; accepted: boolean; reason?: string; requestId?: string }
  | { type: 'ERROR'; message: string; code?: string; requestId?: string }
  | { type: 'NOTIFICATION'; id: string; text: string; variant: 'info' | 'warning' | 'success' }
  | { type: 'PONG'; clientSentAt?: number; serverNow: number };
