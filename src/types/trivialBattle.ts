/**
 * Shared types, constants, and WebSocket protocol contracts for TRIVIAL BATTLE.
 * All authoritative state (question, deadline, locked submissions, correctness,
 * scores, and phase transitions) lives strictly on the server.
 */

export const TRIVIAL_GAME_TYPE = 'trivial-battle' as const;
export const TRIVIAL_WS_PATH = '/ws/trivial-battle' as const;

export const TRIVIAL_MIN_PLAYERS = 2;
export const TRIVIAL_MAX_PLAYERS = 10;

export const TRIVIAL_BASE_POINTS = 100;
export const TRIVIAL_MAX_SPEED_BONUS = 50;

export const TRIVIAL_QUESTION_PRESETS = [5, 10, 15, 20, 30] as const;
export const TRIVIAL_MIN_CUSTOM_QUESTIONS = 1;
export const TRIVIAL_MAX_CUSTOM_QUESTIONS = 50;

export const TRIVIAL_TIME_PRESETS = [5, 10, 15, 20, 30, 60] as const;
export const TRIVIAL_MIN_CUSTOM_TIME = 5;
export const TRIVIAL_MAX_CUSTOM_TIME = 90;

export const TRIVIAL_AUTO_ADVANCE_OPTIONS = [null, 4, 6, 8, 10] as const;

export const TRIVIAL_OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export type TrivialConcreteCategoryId =
  | 'geography'
  | 'history'
  | 'science'
  | 'movies_tv'
  | 'music'
  | 'video_games'
  | 'sports'
  | 'animals_nature'
  | 'food'
  | 'art_culture'
  | 'technology'
  | 'everyday_life'
  | 'fun_facts';

export type TrivialCategorySelectionId = 'general' | TrivialConcreteCategoryId;

export type TrivialDifficulty = 'easy' | 'normal' | 'hard';
export type TrivialDifficultyConfig = 'easy' | 'normal' | 'hard' | 'mixed';

export interface TrivialCategoryMeta {
  id: TrivialConcreteCategoryId;
  label: string;
  shortLabel: string;
  accentColor: string;
}

export const TRIVIAL_CATEGORIES: TrivialCategoryMeta[] = [
  { id: 'geography', label: 'Geografía', shortLabel: 'Geografía', accentColor: '#22d3ee' },
  { id: 'history', label: 'Historia', shortLabel: 'Historia', accentColor: '#f59e0b' },
  { id: 'science', label: 'Ciencia', shortLabel: 'Ciencia', accentColor: '#38bdf8' },
  { id: 'movies_tv', label: 'Cine y TV', shortLabel: 'Cine/TV', accentColor: '#e879f9' },
  { id: 'music', label: 'Música', shortLabel: 'Música', accentColor: '#a855f7' },
  { id: 'video_games', label: 'Videojuegos', shortLabel: 'Juegos', accentColor: '#818cf8' },
  { id: 'sports', label: 'Deportes', shortLabel: 'Deportes', accentColor: '#34d399' },
  { id: 'animals_nature', label: 'Animales y naturaleza', shortLabel: 'Naturaleza', accentColor: '#4ade80' },
  { id: 'food', label: 'Gastronomía', shortLabel: 'Comida', accentColor: '#fb923c' },
  { id: 'art_culture', label: 'Arte y cultura', shortLabel: 'Arte', accentColor: '#f472b6' },
  { id: 'technology', label: 'Tecnología', shortLabel: 'Tech', accentColor: '#60a5fa' },
  { id: 'everyday_life', label: 'Vida cotidiana', shortLabel: 'Cotidiano', accentColor: '#2dd4bf' },
  { id: 'fun_facts', label: 'Curiosidades', shortLabel: 'Curiosidades', accentColor: '#c084fc' },
];

export const TRIVIAL_CATEGORY_MAP = new Map<TrivialConcreteCategoryId, TrivialCategoryMeta>(
  TRIVIAL_CATEGORIES.map((c) => [c.id, c])
);

export const TRIVIAL_DIFFICULTY_LABELS: Record<TrivialDifficultyConfig, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
  mixed: 'Variada',
};

export interface TrivialQuestion {
  id: string;
  category: TrivialConcreteCategoryId;
  difficulty: TrivialDifficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  source?: string;
}

export interface TrivialConfig {
  totalQuestions: number;
  timePerQuestionSec: number;
  difficulty: TrivialDifficultyConfig;
  /** 'general' means all 13 concrete categories; otherwise a non-empty list of concrete category IDs */
  categories: TrivialConcreteCategoryId[];
  useAllCategories: boolean;
  /** Seconds before auto-advancing from REVEAL to next question, or null for manual host control */
  autoAdvanceSec: number | null;
}

export const TRIVIAL_DEFAULT_CONFIG: TrivialConfig = {
  totalQuestions: 10,
  timePerQuestionSec: 15,
  difficulty: 'normal',
  categories: TRIVIAL_CATEGORIES.map((c) => c.id),
  useAllCategories: true,
  autoAdvanceSec: null,
};

export type TrivialPhase = 'LOBBY' | 'QUESTION' | 'REVEAL' | 'FINISHED';

export interface TrivialPlayerPayload {
  id: string;
  name: string;
  avatar?: string;
  color?: string;
}

export interface TrivialPlayer {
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

/** Public question view sent during QUESTION phase — strictly omits correctIndex and explanation! */
export interface TrivialQuestionPublic {
  id: string;
  category: TrivialConcreteCategoryId;
  categoryLabel: string;
  difficulty: TrivialDifficulty;
  question: string;
  options: [string, string, string, string];
}

export interface TrivialPlayerRevealResult {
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
  rankDelta: number; // positive = moved up
}

export interface TrivialRevealPublic {
  roundNumber: number;
  questionId: string;
  category: TrivialConcreteCategoryId;
  categoryLabel: string;
  difficulty: TrivialDifficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  source?: string;
  /** Option index (0..3) -> ordered playerIds who selected it */
  optionSelections: [string[], string[], string[], string[]];
  /** Players who did NOT submit before deadline */
  unansweredPlayerIds: string[];
  playerResults: Record<string, TrivialPlayerRevealResult>;
  topScorerIds: string[];
  autoAdvanceDeadlineAt: number | null;
  isLastQuestion: boolean;
}

export interface TrivialFinalPlayerStat {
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

export interface TrivialFinalStandings {
  winnerIds: string[];
  isTie: boolean;
  totalQuestionsPlayed: number;
  stats: TrivialFinalPlayerStat[];
}

export interface TrivialPoolInfo {
  eligibleCount: number;
  requestedCount: number;
  actualCount: number;
  shortageNotice: string | null;
}

export interface TrivialRoomState {
  code: string;
  gameType: typeof TRIVIAL_GAME_TYPE;
  phase: TrivialPhase;
  stateVersion: number;
  hostId: string;
  config: TrivialConfig;
  poolInfo: TrivialPoolInfo;
  players: TrivialPlayer[];
  currentRound: number;
  totalRounds: number;
  currentQuestion: TrivialQuestionPublic | null;
  questionStartedAt: number | null;
  questionDeadlineAt: number | null;
  questionDurationMs: number;
  submittedCount: number;
  /** Strictly private to the requesting client; null if not yet answered */
  mySubmittedChoice: number | null;
  reveal: TrivialRevealPublic | null;
  finalStandings: TrivialFinalStandings | null;
  serverTime: number;
  canStart: boolean;
  startBlockedReason: string | null;
}

export type TrivialClientMessage =
  | {
      type: 'JOIN_ROOM';
      code: string;
      player: TrivialPlayerPayload;
      reconnectToken?: string;
      requestId?: string;
    }
  | {
      type: 'UPDATE_CONFIG';
      config: Partial<TrivialConfig>;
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

export type TrivialServerMessage =
  | {
      type: 'STATE_SYNC';
      state: TrivialRoomState;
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
