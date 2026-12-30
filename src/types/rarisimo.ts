export const RARISIMO_GAME_TYPE = 'rarisimo' as const;
export const RARISIMO_GAME_NAME = 'RARÍSIMO';
export const RARISIMO_TAGLINE = 'Piensa diferente. Gana a todos.';
export const RARISIMO_WS_PATH = '/ws/rarisimo';

export const RARISIMO_MIN_PLAYERS = 1;
export const RARISIMO_MAX_PLAYERS = 10;

export const RARISIMO_ROUND_PRESETS = [5, 7, 10, 15, 20] as const;
export const RARISIMO_TIMER_PRESETS = [15, 20, 25, 30, 45, 60] as const;

export const RARISIMO_DEFAULT_ROUNDS = 10;
export const RARISIMO_DEFAULT_TIMER_SECONDS = 30;
export const RARISIMO_COUNTDOWN_SECONDS = 3;
export const RARISIMO_ASCENT_MS = 3000;
export const RARISIMO_UNIT = 'm' as const;

export function formatMeters(value: number): string {
  return `${Math.round(value)} m`;
}

export const RARISIMO_EMOJI_CATEGORIES = [
  {
    id: 'fantasia',
    label: 'Fantasía',
    emojis: ['⚡', '💎', '🔮', '🪐', '🐉', '🦄', '🧙', '🧚', '👑', '⚔️', '🛡️', '✨', '🔥', '🌟', '🎭', '🗝️'],
  },
  {
    id: 'animales',
    label: 'Animales',
    emojis: ['🦊', '🦉', '🐙', '🐺', '🦁', '🐼', '🐸', '🦋', '🐬', '🐧', '🦅', '🐲', '🦈', '🐯', '🦩', '🐝'],
  },
  {
    id: 'espacio',
    label: 'Espacio',
    emojis: ['🚀', '🌙', '☀️', '⭐', '☄️', '🌌', '🛸', '🌈', '❄️', '🌪️', '🌊', '🌋'],
  },
  {
    id: 'juego',
    label: 'Juego',
    emojis: ['🎮', '🎲', '🎯', '🏆', '🎨', '🎵', '🎸', '🧩', '📚', '💡', '🍀', '❤️'],
  },
] as const;

export const RARISIMO_AVATARS: readonly string[] = RARISIMO_EMOJI_CATEGORIES.flatMap((c) => [...c.emojis]);

export type RarisimoCategoryId =
  | 'geografia'
  | 'historia'
  | 'animales-naturaleza'
  | 'cine-tv'
  | 'musica'
  | 'videojuegos'
  | 'deportes'
  | 'ciencia'
  | 'tecnologia'
  | 'literatura'
  | 'arte'
  | 'mitologia'
  | 'comida'
  | 'cultura'
  | 'conocimiento-general';

export interface RarisimoCategoryMeta {
  id: RarisimoCategoryId;
  label: string;
  shortLabel: string;
  icon: string;
  accent: string;
}

export const RARISIMO_CATEGORIES: RarisimoCategoryMeta[] = [
  { id: 'geografia', label: 'Geografía', shortLabel: 'Geografía', icon: 'Globe', accent: '#38bdf8' },
  { id: 'historia', label: 'Historia', shortLabel: 'Historia', icon: 'Landmark', accent: '#fbbf24' },
  { id: 'animales-naturaleza', label: 'Animales y Naturaleza', shortLabel: 'Naturaleza', icon: 'PawPrint', accent: '#34d399' },
  { id: 'cine-tv', label: 'Cine y TV', shortLabel: 'Cine/TV', icon: 'Clapperboard', accent: '#f472b6' },
  { id: 'musica', label: 'Música', shortLabel: 'Música', icon: 'Music2', accent: '#c084fc' },
  { id: 'videojuegos', label: 'Videojuegos', shortLabel: 'Juegos', icon: 'Gamepad2', accent: '#818cf8' },
  { id: 'deportes', label: 'Deportes', shortLabel: 'Deportes', icon: 'Trophy', accent: '#fb923c' },
  { id: 'ciencia', label: 'Ciencia', shortLabel: 'Ciencia', icon: 'Atom', accent: '#22d3ee' },
  { id: 'tecnologia', label: 'Tecnología', shortLabel: 'Tecnología', icon: 'Cpu', accent: '#60a5fa' },
  { id: 'literatura', label: 'Literatura', shortLabel: 'Literatura', icon: 'BookOpen', accent: '#fcd34d' },
  { id: 'arte', label: 'Arte', shortLabel: 'Arte', icon: 'Palette', accent: '#fb7185' },
  { id: 'mitologia', label: 'Mitología', shortLabel: 'Mitología', icon: 'Sparkles', accent: '#d8b4fe' },
  { id: 'comida', label: 'Comida', shortLabel: 'Comida', icon: 'Utensils', accent: '#facc15' },
  { id: 'cultura', label: 'Cultura', shortLabel: 'Cultura', icon: 'Compass', accent: '#e879f9' },
  { id: 'conocimiento-general', label: 'Conocimiento General', shortLabel: 'General', icon: 'Lightbulb', accent: '#a78bfa' },
];

export const RARISIMO_CATEGORY_MAP: Record<RarisimoCategoryId, RarisimoCategoryMeta> =
  RARISIMO_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat.id] = cat;
      return acc;
    },
    {} as Record<RarisimoCategoryId, RarisimoCategoryMeta>,
  );

export type RarisimoTierId =
  | 'EVIDENTE'
  | 'CONOCIDA'
  | 'CURIOSA'
  | 'INUSUAL'
  | 'EXTRAORDINARIA'
  | 'RARISIMO';

export interface RarisimoTierMeta {
  id: RarisimoTierId;
  label: string;
  points: number;
  description: string;
  rank: number; // 1 (most common) .. 6 (rarest)
  color: string;
  glow: string;
  badgeBg: string;
}

export const RARISIMO_TIERS: Record<RarisimoTierId, RarisimoTierMeta> = {
  EVIDENTE: {
    id: 'EVIDENTE',
    label: 'EVIDENTE',
    points: 10,
    description: 'Muy común y rápida de pensar',
    rank: 1,
    color: '#94a3b8',
    glow: 'rgba(148,163,184,0.35)',
    badgeBg: 'rgba(148,163,184,0.16)',
  },
  CONOCIDA: {
    id: 'CONOCIDA',
    label: 'CONOCIDA',
    points: 20,
    description: 'Respuesta popular y reconocible',
    rank: 2,
    color: '#38bdf8',
    glow: 'rgba(56,189,248,0.4)',
    badgeBg: 'rgba(56,189,248,0.16)',
  },
  CURIOSA: {
    id: 'CURIOSA',
    label: 'CURIOSA',
    points: 35,
    description: 'Un paso fuera de lo típico',
    rank: 3,
    color: '#34d399',
    glow: 'rgba(52,211,153,0.42)',
    badgeBg: 'rgba(52,211,153,0.16)',
  },
  INUSUAL: {
    id: 'INUSUAL',
    label: 'INUSUAL',
    points: 55,
    description: 'Pocos la habrían recordado',
    rank: 4,
    color: '#a855f7',
    glow: 'rgba(168,85,247,0.5)',
    badgeBg: 'rgba(168,85,247,0.2)',
  },
  EXTRAORDINARIA: {
    id: 'EXTRAORDINARIA',
    label: 'EXTRAORDINARIA',
    points: 80,
    description: 'Hallazgo brillante y muy poco frecuente',
    rank: 5,
    color: '#f472b6',
    glow: 'rgba(244,114,182,0.55)',
    badgeBg: 'rgba(244,114,182,0.22)',
  },
  RARISIMO: {
    id: 'RARISIMO',
    label: 'RARÍSIMO',
    points: 100,
    description: 'La joya única editorial de esta pregunta',
    rank: 6,
    color: '#fbbf24',
    glow: 'rgba(251,191,36,0.75)',
    badgeBg: 'rgba(251,191,36,0.24)',
  },
};

export const RARISIMO_TIER_ORDER: RarisimoTierId[] = [
  'EVIDENTE',
  'CONOCIDA',
  'CURIOSA',
  'INUSUAL',
  'EXTRAORDINARIA',
  'RARISIMO',
];

export interface RarisimoAnswerOption {
  id: string;
  label: string;
  aliases: string[];
  tier: RarisimoTierId;
  points: number;
  note?: string;
}

export interface RarisimoQuestionRecord {
  id: string;
  configKey: string;
  templateId: string;
  category: RarisimoCategoryId;
  prompt: string;
  constraintHint: string;
  familyFriendly: boolean;
  answers: RarisimoAnswerOption[];
  sourceSummary: string;
  editorialNote: string;
  rareAnswerCount: number; // Always 1 by default under standard generator rules
  /** True when the answer universe is authoritatively complete (e.g., 50 Spanish provinces, 118 IUPAC elements) */
  isCompleteUniverse: boolean;
  coverageNote: string;
}

/** Public question view sent to clients BEFORE reveal — NEVER contains answer catalog! */
export interface RarisimoPublicQuestion {
  id: string;
  category: RarisimoCategoryId;
  prompt: string;
  constraintHint: string;
  familyFriendly: boolean;
  isCompleteUniverse: boolean;
  coverageNote: string;
  tierGuide: { id: RarisimoTierId; label: string; points: number }[];
}

export type RarisimoMatchStatus = 'VALID' | 'INVALID' | 'NEEDS_CLARIFICATION' | 'UNVERIFIED';

export interface RarisimoClarificationCandidate {
  answerId: string;
  label: string;
}

export type RarisimoValidationSource =
  | 'LOCAL'
  | 'SEMANTIC'
  | 'WIKIDATA'
  | 'AI_VERIFIED'
  | 'HOST_APPROVED';

export interface RarisimoValidationConstraints {
  /** High-level semantic entity class expected by the question */
  entityType: string;
  /** Human-readable required attribute list evaluated by semantic/AI validators */
  requiredAttributes: string[];
  /** Geographic scope restriction (e.g. 'africa', 'espana', 'oceano') if any */
  geoScope?: string;
  /** Historical era restriction (e.g. 'antiguedad', 'edad-media', 'moderna') if any */
  eraScope?: string;
  /** Required starting letter (A-Z / Ñ) if any */
  letterConstraint?: string;
  /** Required animal taxonomic class if any */
  animalClass?: 'mamifero' | 'ave' | 'reptil' | 'anfibio' | 'pez' | 'invertebrado';
  /** True when open-ended real-world entities outside local list must be evaluated */
  acceptsOpenEntities: boolean;
  /** True when common names / regional Spanish aliases / English equivalents are accepted */
  allowsCommonNames: boolean;
  /** Guidance for disambiguating polysemous answers using question context */
  ambiguityHints?: string[];
  /** Scoring rubric version for deterministic rarity evaluation */
  rarityRubricVersion: string;
}

export interface RarisimoMatchResult {
  status: RarisimoMatchStatus;
  answer?: RarisimoAnswerOption;
  autoCorrected: boolean;
  correctedFrom?: string;
  reason?: string;
  candidates?: RarisimoClarificationCandidate[];
  validationSource?: RarisimoValidationSource;
  sitelinksCount?: number;
  canonicalId?: string;
  /** Semantic entity interpretation (e.g. "Leopardo melánico (África)") */
  interpretedEntity?: string;
  /** Known aliases matched/recognized for transparency and duplicate grouping */
  recognizedAliases?: string[];
  /** Calibrated confidence 0..1 when semantic/AI verification ran */
  confidence?: number;
  /** Concise internal evidence summary (never displays raw API names in normal UI) */
  evidence?: string[];
  /** True when a plausible answer may be submitted provisionally for review */
  provisionalAllowed?: boolean;
  /** Versioned scoring rubric identifier */
  scoringVersion?: string;
}

export interface RarisimoConfig {
  totalRounds: number;
  timerSeconds: number;
  categories: RarisimoCategoryId[];
  familyFriendlyOnly: boolean;
}

export const RARISIMO_DEFAULT_CONFIG: RarisimoConfig = {
  totalRounds: RARISIMO_DEFAULT_ROUNDS,
  timerSeconds: RARISIMO_DEFAULT_TIMER_SECONDS,
  categories: RARISIMO_CATEGORIES.map((c) => c.id),
  familyFriendlyOnly: true,
};

export type RarisimoPhase =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'QUESTION_ACTIVE'
  | 'ROUND_ASCENT'
  | 'ROUND_REVEAL'
  | 'FINAL_RESULTS';

export interface RarisimoPlayer {
  id: string;
  name: string;
  avatar: string;
  /** Persistent horizontal tower lane (0..9) assigned once on join and NEVER changed during a match */
  laneIndex: number;
  score: number;
  connected: boolean;
  isHost: boolean;
  joinedAt: number;
  hasSubmitted: boolean;
  rarityHits: Record<RarisimoTierId, number>;
  validCount: number;
  invalidCount: number;
  bestTier: RarisimoTierId | null;
  bestPoints: number;
}

export interface RarisimoPendingFeedback {
  status: 'INVALID' | 'NEEDS_CLARIFICATION' | 'UNVERIFIED';
  rawText: string;
  reason: string;
  candidates?: RarisimoClarificationCandidate[];
  originalSubmittedAt: number;
  provisionalAllowed?: boolean;
  interpretedEntity?: string;
}

export interface RarisimoOwnSubmission {
  rawText: string;
  acceptedLabel: string;
  autoCorrected: boolean;
  correctedFrom?: string;
  submittedAt: number;
  locked: true;
  validationSource?: RarisimoValidationSource;
  sitelinksCount?: number;
  provisional?: boolean;
  pendingStatus?: 'PENDING_ASYNC' | 'HOST_REVIEW';
  interpretedEntity?: string;
}

export interface RarisimoRevealEntry {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  rawText: string;
  acceptedLabel: string | null;
  autoCorrected: boolean;
  correctedFrom?: string;
  status: 'VALID' | 'MISSING' | 'PENDING_REVIEW' | 'HOST_REJECTED';
  tier: RarisimoTierId | null;
  points: number;
  newTotalScore: number;
  submittedAt: number | null;
  sameAnswerCount: number;
  validationSource?: RarisimoValidationSource;
  sitelinksCount?: number;
  reviewReason?: string;
  interpretedEntity?: string;
  reviewedByHost?: boolean;
  evidenceSummary?: string;
}

export interface RarisimoReviewAuditRecord {
  id: string;
  round: number;
  playerId: string;
  playerName: string;
  rawText: string;
  decision: 'APPROVE' | 'REJECT';
  tier?: RarisimoTierId;
  pointsDelta: number;
  note?: string;
  reviewedBy: string;
  reviewedAt: number;
}

export interface RarisimoRevealPayload {
  round: number;
  question: RarisimoPublicQuestion;
  entries: RarisimoRevealEntry[];
  rarisimoAnswer: { label: string; points: number; note?: string };
  extraordinarySamples: { label: string; points: number }[];
  commonSamples: { label: string; points: number }[];
  totalValidAnswersInCatalog: number;
  editorialNote: string;
  sourceSummary: string;
  leaderboard: RarisimoLeaderboardRow[];
  isSoloMode: boolean;
  previousLeaderId: string | null;
  newLeaderId: string | null;
  leaderChanged: boolean;
  awaitingHostAdvance: boolean;
  isLastRound: boolean;
  pendingReviewCount?: number;
  corrections?: RarisimoReviewAuditRecord[];
}

export interface RarisimoLeaderboardRow {
  rank: number;
  previousRank: number;
  rankDelta: number; // positive = climbed positions (overtook), negative = dropped
  playerId: string;
  playerName: string;
  playerAvatar: string;
  /** Persistent horizontal tower lane (0..9) — never recalculated from ranking! */
  laneIndex: number;
  score: number;
  previousScore: number;
  roundPoints: number;
  connected: boolean;
  rarityHits: Record<RarisimoTierId, number>;
  validCount: number;
  bestTier: RarisimoTierId | null;
  bestPoints: number;
  isLeader: boolean;
  isNewLeader: boolean;
  overtookCount: number;
}

export interface RarisimoMissingAnswerReport {
  id: string;
  playerId: string;
  playerName: string;
  round: number;
  questionId: string;
  questionPrompt: string;
  rawText: string;
  note?: string;
  reportedAt: number;
}

export interface RarisimoCatalogStats {
  totalTemplates: number;
  totalValidatedConfigurations: number;
  familyFriendlyConfigurations: number;
  completeUniverseConfigurations: number;
  categoryCounts: Record<RarisimoCategoryId, number>;
  datasetCounts: Record<string, number>;
  standardOneRarisimoPerQuestion: boolean;
}

export interface RarisimoRoomState {
  roomCode: string;
  phase: RarisimoPhase;
  config: RarisimoConfig;
  players: RarisimoPlayer[];
  hostId: string;
  round: number;
  totalRounds: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  serverNow: number;
  currentQuestion: RarisimoPublicQuestion | null;
  ownSubmission: RarisimoOwnSubmission | null;
  pendingFeedback: RarisimoPendingFeedback | null;
  reportConfirmation: { text: string; at: number } | null;
  lastReveal: RarisimoRevealPayload | null;
  finalLeaderboard: RarisimoLeaderboardRow[] | null;
  submittedPlayerIds: string[];
  ownValidating?: boolean;
  awaitingHostAdvance?: boolean;
  availableQuestionCount: number;
  catalogStats: RarisimoCatalogStats;
  notice?: { id: string; text: string; tone: 'info' | 'warn' | 'error' };
  matchId: string;
  aiValidationEnabled?: boolean;
  correctionLog?: RarisimoReviewAuditRecord[];
}

export type RarisimoClientMessage =
  | { type: 'JOIN_ROOM'; roomCode: string; playerId: string; name: string; avatar: string; requestId?: string }
  | { type: 'UPDATE_AVATAR'; avatar: string; requestId?: string }
  | { type: 'UPDATE_CONFIG'; config: Partial<RarisimoConfig>; requestId?: string }
  | { type: 'START_GAME'; requestId?: string }
  | { type: 'SUBMIT_ANSWER'; text: string; requestId?: string }
  | { type: 'SUBMIT_PROVISIONAL'; text: string; requestId?: string }
  | { type: 'CONFIRM_CLARIFICATION'; answerId: string; requestId?: string }
  | { type: 'CANCEL_CLARIFICATION'; requestId?: string }
  | { type: 'REPORT_MISSING_ANSWER'; text: string; note?: string; requestId?: string }
  | {
      type: 'HOST_REVIEW_ANSWER';
      round: number;
      targetPlayerId: string;
      decision: 'APPROVE' | 'REJECT';
      tier?: RarisimoTierId;
      note?: string;
      requestId?: string;
    }
  | { type: 'SKIP_REVEAL'; requestId?: string }
  | { type: 'NEXT_ROUND'; requestId?: string }
  | { type: 'PLAY_AGAIN'; requestId?: string }
  | { type: 'RETURN_TO_LOBBY'; requestId?: string }
  | { type: 'LEAVE_ROOM'; requestId?: string }
  | { type: 'PING' };

export type RarisimoServerMessage =
  | { type: 'ROOM_STATE'; state: RarisimoRoomState }
  | { type: 'ERROR'; code: string; message: string; requestId?: string }
  | { type: 'PONG'; serverNow: number };

export function createEmptyRarityHits(): Record<RarisimoTierId, number> {
  return {
    EVIDENTE: 0,
    CONOCIDA: 0,
    CURIOSA: 0,
    INUSUAL: 0,
    EXTRAORDINARIA: 0,
    RARISIMO: 0,
  };
}
