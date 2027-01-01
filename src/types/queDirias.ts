/**
 * Shared types, constants, and WebSocket protocol contracts for ¿QUÉ DIRÍAS?
 * Fast, modern 2-choice competitive trivia game (SÍ/NO & MAYOR/MENOR) for 1–10 players.
 * All authoritative state (question, deadline, locked submissions, correctness,
 * scores, and phase transitions) lives strictly on the server.
 */

export const QD_GAME_TYPE = 'que-dirias' as const;
export const QD_WS_PATH = '/ws/que-dirias' as const;

export const QD_MIN_PLAYERS = 1;
export const QD_MAX_PLAYERS = 10;

export const QD_BASE_POINTS = 100;
export const QD_MAX_SPEED_BONUS = 50;

export const QD_QUESTION_PRESETS = [5, 10, 15, 20, 30] as const;
export const QD_MIN_CUSTOM_QUESTIONS = 1;
export const QD_MAX_CUSTOM_QUESTIONS = 50;

export const QD_TIME_PRESETS = [5, 10, 15, 20, 30] as const;
export const QD_MIN_CUSTOM_TIME = 5;
export const QD_MAX_CUSTOM_TIME = 60;

export type QdQuestionType = 'yes_no' | 'higher_lower';
export type QdQuestionTypeConfig = 'mixed' | QdQuestionType;

export type QdDifficulty = 'easy' | 'normal' | 'hard';
export type QdDifficultyConfig = 'easy' | 'normal' | 'hard' | 'mixed';

export type QdCategoryId =
  | 'animals_nature'
  | 'everyday_life'
  | 'human_body'
  | 'science'
  | 'geography'
  | 'movies_tv'
  | 'music'
  | 'video_games'
  | 'sports'
  | 'food_drinks'
  | 'technology'
  | 'internet_pop'
  | 'space'
  | 'famous_people'
  | 'comparisons';

export interface QdCategoryMeta {
  id: QdCategoryId;
  label: string;
  shortLabel: string;
  accentColor: string;
}

export const QD_CATEGORIES: QdCategoryMeta[] = [
  { id: 'animals_nature', label: 'Animales y naturaleza', shortLabel: 'Animales', accentColor: '#4ade80' },
  { id: 'everyday_life', label: 'Vida cotidiana', shortLabel: 'Cotidiano', accentColor: '#2dd4bf' },
  { id: 'human_body', label: 'Cuerpo humano', shortLabel: 'Cuerpo', accentColor: '#fb7185' },
  { id: 'science', label: 'Curiosidades científicas', shortLabel: 'Ciencia', accentColor: '#38bdf8' },
  { id: 'geography', label: 'Geografía', shortLabel: 'Geografía', accentColor: '#22d3ee' },
  { id: 'movies_tv', label: 'Cine y TV', shortLabel: 'Cine y TV', accentColor: '#e879f9' },
  { id: 'music', label: 'Música', shortLabel: 'Música', accentColor: '#a855f7' },
  { id: 'video_games', label: 'Videojuegos', shortLabel: 'Videojuegos', accentColor: '#818cf8' },
  { id: 'sports', label: 'Deportes', shortLabel: 'Deportes', accentColor: '#34d399' },
  { id: 'food_drinks', label: 'Comida y bebida', shortLabel: 'Comida', accentColor: '#fb923c' },
  { id: 'technology', label: 'Tecnología', shortLabel: 'Tecnología', accentColor: '#60a5fa' },
  { id: 'internet_pop', label: 'Internet y cultura pop', shortLabel: 'Cultura pop', accentColor: '#f472b6' },
  { id: 'space', label: 'Espacio', shortLabel: 'Espacio', accentColor: '#c084fc' },
  { id: 'famous_people', label: 'Personas famosas', shortLabel: 'Famosos', accentColor: '#fbbf24' },
  { id: 'comparisons', label: 'Comparaciones sorprendentes', shortLabel: 'Comparaciones', accentColor: '#facc15' },
];

export const QD_CATEGORY_MAP = new Map<QdCategoryId, QdCategoryMeta>(
  QD_CATEGORIES.map((c) => [c.id, c])
);

export const QD_DIFFICULTY_LABELS: Record<QdDifficultyConfig, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
  mixed: 'Variada',
};

export const QD_TYPE_LABELS: Record<QdQuestionTypeConfig, string> = {
  mixed: 'Mixto',
  yes_no: 'SÍ o NO',
  higher_lower: 'MAYOR o MENOR',
};

export const QD_BUTTON_LABELS: Record<QdQuestionType, [string, string]> = {
  yes_no: ['SÍ', 'NO'],
  higher_lower: ['MAYOR', 'MENOR'],
};

export interface QdQuestion {
  id: string;
  question: string;
  type: QdQuestionType;
  /** For yes_no: 0 = SÍ, 1 = NO. For higher_lower: 0 = MAYOR, 1 = MENOR. */
  correctAnswer: 0 | 1;
  explanation: string;
  category: QdCategoryId;
  difficulty: QdDifficulty;
  /** Verified factual basis / authoritative source summary */
  verifiedBasis: string;
  /** Optional deduplication fingerprint for comparison questions */
  comparisonKey?: string;
}

export interface QdConfig {
  totalQuestions: number;
  timePerQuestionSec: number;
  difficulty: QdDifficultyConfig;
  questionType: QdQuestionTypeConfig;
}

export const QD_DEFAULT_CONFIG: QdConfig = {
  totalQuestions: 10,
  timePerQuestionSec: 15,
  difficulty: 'normal',
  questionType: 'mixed',
};

export type QdPhase = 'LOBBY' | 'QUESTION' | 'REVEAL' | 'FINISHED';

export interface QdPlayerPayload {
  id: string;
  name: string;
  avatar?: string;
  color?: string;
}

export interface QdPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  previousRank: number;
  currentRank: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalResponseTimeMs: number;
  answeredCount: number;
  isHost: boolean;
  isConnected: boolean;
  hasSubmitted: boolean;
}

/** Public question view sent during QUESTION phase — strictly omits correctAnswer and explanation! */
export interface QdQuestionPublic {
  id: string;
  question: string;
  type: QdQuestionType;
  options: [string, string];
  category: QdCategoryId;
  categoryLabel: string;
  difficulty: QdDifficulty;
}

export interface QdPlayerRevealResult {
  playerId: string;
  name: string;
  selectedIndex: number | null;
  isCorrect: boolean;
  pointsAwarded: number;
  speedBonus: number;
  responseTimeMs: number | null;
  totalScore: number;
  previousRank: number;
  newRank: number;
  rankDelta: number;
}

export interface QdRevealPublic {
  roundNumber: number;
  questionId: string;
  question: string;
  type: QdQuestionType;
  options: [string, string];
  category: QdCategoryId;
  categoryLabel: string;
  difficulty: QdDifficulty;
  correctAnswer: 0 | 1;
  explanation: string;
  /** Option index (0 | 1) -> ordered playerIds who selected it */
  optionSelections: [string[], string[]];
  /** Players who did NOT submit before deadline */
  unansweredPlayerIds: string[];
  playerResults: Record<string, QdPlayerRevealResult>;
  topScorerIds: string[];
  isLastQuestion: boolean;
}

export interface QdFinalPlayerStat {
  playerId: string;
  name: string;
  avatar: string;
  color: string;
  rank: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  averageResponseTimeMs: number | null;
}

export interface QdFinalStandings {
  winnerIds: string[];
  isTie: boolean;
  totalQuestionsPlayed: number;
  stats: QdFinalPlayerStat[];
}

export interface QdPoolInfo {
  eligibleCount: number;
  requestedCount: number;
  actualCount: number;
  shortageNotice: string | null;
}

export interface QdRoomState {
  code: string;
  gameType: typeof QD_GAME_TYPE;
  phase: QdPhase;
  stateVersion: number;
  hostId: string;
  config: QdConfig;
  poolInfo: QdPoolInfo;
  players: QdPlayer[];
  currentRound: number;
  totalRounds: number;
  currentQuestion: QdQuestionPublic | null;
  questionStartedAt: number | null;
  questionDeadlineAt: number | null;
  questionDurationMs: number;
  submittedCount: number;
  /** Strictly private to the requesting client; null if not yet answered */
  mySubmittedChoice: number | null;
  reveal: QdRevealPublic | null;
  finalStandings: QdFinalStandings | null;
  serverTime: number;
  canStart: boolean;
  startBlockedReason: string | null;
}

export type QdClientMessage =
  | {
      type: 'JOIN_ROOM';
      code: string;
      player: QdPlayerPayload;
      reconnectToken?: string;
      requestId?: string;
    }
  | {
      type: 'UPDATE_CONFIG';
      config: Partial<QdConfig>;
      requestId?: string;
    }
  | {
      type: 'START_GAME';
      requestId?: string;
    }
  | {
      type: 'SUBMIT_ANSWER';
      roundNumber: number;
      optionIndex: number;
      requestId?: string;
    }
  | {
      type: 'NEXT_QUESTION';
      roundNumber: number;
      requestId?: string;
    }
  | {
      type: 'RESTART_MATCH';
      requestId?: string;
    }
  | {
      type: 'RETURN_TO_LOBBY';
      requestId?: string;
    }
  | {
      type: 'LEAVE_ROOM';
    }
  | {
      type: 'PING';
      ts?: number;
    };

export type QdServerMessage =
  | {
      type: 'STATE_SYNC';
      state: QdRoomState;
      reconnectToken?: string;
    }
  | {
      type: 'ANSWER_ACK';
      roundNumber: number;
      optionIndex: number;
      receivedAt: number;
    }
  | {
      type: 'NOTIFICATION';
      id: string;
      text: string;
      variant: 'info' | 'warning' | 'success';
    }
  | {
      type: 'ERROR';
      code: string;
      message: string;
    }
  | {
      type: 'PONG';
      ts?: number;
      serverTime: number;
    };
