/**
 * Shared types, constants, and WebSocket message contracts for ALTO EL LÁPIZ.
 * All authoritative game state, STOP locking, validation, voting, and scoring
 * live strictly on the server.
 */

export const ALTO_GAME_TYPE = 'alto-el-lapiz' as const;
export const ALTO_WS_PATH = '/ws/alto-el-lapiz' as const;
export const ALTO_MIN_PLAYERS = 2;
export const ALTO_MAX_PLAYERS = 10;
export const ALTO_CATEGORIES_PER_MATCH = 10;
export const ALTO_MAX_ANSWER_LENGTH = 60;
export const ALTO_MIN_CUSTOM_ROUNDS = 1;
export const ALTO_MAX_CUSTOM_ROUNDS = 50;

export const ALTO_SCORE_UNIQUE = 10;
export const ALTO_SCORE_DUPLICATE = 5;
export const ALTO_SCORE_INVALID = 0;
export const ALTO_SCORE_BLANK = 0;

/** Letters explicitly excluded from random letter selection */
export const ALTO_EXCLUDED_LETTERS = ['W', 'X', 'Ñ'] as const;

/** Candidate Spanish alphabet excluding W, X, and Ñ (further filtered per match by feasibility) */
export const ALTO_BASE_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'Y', 'Z',
] as const;

export type AltoRoundMode = 'FIXED' | 'UNLIMITED';

export type AltoRoomPhase =
  | 'LOBBY'
  | 'PLAYING'
  | 'CHECKING'
  | 'CORRECTION'
  | 'FINISHED';

export type AltoAnswerStatus =
  | 'VALID_UNIQUE'
  | 'VALID_DUPLICATE'
  | 'INVALID'
  | 'BLANK'
  | 'NEEDS_REVIEW';

export type AltoValidationSource =
  | 'LOCAL'
  | 'SPANISH_DICT'
  | 'WIKIDATA'
  | 'HEURISTIC'
  | 'CHALLENGE'
  | 'HOST';

export type AltoEntityMode = 'dictionary' | 'named_entity' | 'descriptive';

export type AltoThemeGroup =
  | 'names'
  | 'places'
  | 'nature'
  | 'food'
  | 'objects'
  | 'entertainment';

export interface AltoCategoryDef {
  id: string;
  label: string;
  shortLabel: string;
  hint: string;
  themeGroup?: AltoThemeGroup;
  conflictGroup?: string;
  entityMode: AltoEntityMode;
  wikidataTypes?: string[];
  allowAnySpanishWordFallback?: boolean;
}

export interface AltoConfig {
  roundMode: AltoRoundMode;
  totalRounds: number; // ignored when roundMode === 'UNLIMITED'
}

export const ALTO_DEFAULT_CONFIG: AltoConfig = {
  roundMode: 'FIXED',
  totalRounds: 5,
};

export interface AltoPlayerPayload {
  id: string;
  name: string;
  avatar?: string;
  color?: string;
}

export interface AltoPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  uniqueCount: number;
  duplicateCount: number;
  invalidCount: number;
  blankCount: number;
  roundsWon: number;
  stopsTriggered: number;
  isHost: boolean;
  isConnected: boolean;
  hasDraftAnswer: boolean;
  filledCount: number;
}

export interface AltoAnswerEvaluation {
  playerId: string;
  categoryId: string;
  rawText: string;
  normalizedText: string;
  canonicalKey: string;
  status: AltoAnswerStatus;
  autoStatus: AltoAnswerStatus; // Original automatic verdict preserved for tie-breaks
  points: number;
  reason: string;
  validationSource: AltoValidationSource;
  duplicateGroupSize: number;
  overriddenBy?: 'CHALLENGE' | 'HOST' | null;
}

export interface AltoChallenge {
  id: string;
  roundNumber: number;
  categoryId: string;
  targetPlayerId: string;
  challengerPlayerId: string;
  challengerName: string;
  targetPlayerName: string;
  categoryLabel: string;
  answerText: string;
  reason?: string;
  eligibleVoterIds: string[];
  votes: Record<string, 'VALID' | 'INVALID'>; // voterId -> verdict
  status: 'OPEN' | 'RESOLVED_VALID' | 'RESOLVED_INVALID' | 'RESOLVED_TIE_KEEP' | 'RESOLVED_HOST';
  resolutionNote?: string;
  createdAt: number;
  resolvedAt?: number;
}

export interface AltoRoundCorrectionPublic {
  roundNumber: number;
  letter: string;
  stoppedByPlayerId: string;
  stoppedByName: string;
  stoppedAt: number;
  checkingTimedOut?: boolean;
  /** categoryId -> playerId -> evaluation */
  cells: Record<string, Record<string, AltoAnswerEvaluation>>;
  /** playerId -> round total */
  roundTotals: Record<string, number>;
  roundWinnerIds: string[];
  activeChallenges: AltoChallenge[];
  resolvedChallenges: AltoChallenge[];
  pendingReviewCount: number;
  openChallengesCount: number;
}

export interface AltoRoundHistorySummary {
  roundNumber: number;
  letter: string;
  stoppedByPlayerId: string;
  stoppedByName: string;
  roundTotals: Record<string, number>;
  roundWinnerIds: string[];
}

export interface AltoFinalStandings {
  winnerIds: string[];
  isTie: boolean;
  rankedPlayerIds: string[];
  totalRoundsPlayed: number;
  endedEarly: boolean;
}

export interface AltoRoomState {
  code: string;
  gameType: typeof ALTO_GAME_TYPE;
  phase: AltoRoomPhase;
  stateVersion: number;
  hostId: string;
  config: AltoConfig;
  players: AltoPlayer[];
  /** Exactly 10 categories fixed for the entire match */
  categories: AltoCategoryDef[];
  currentRound: number;
  currentLetter: string | null;
  usedLetters: string[];
  availableLettersCount: number;
  /** Only populated for the requesting player during PLAYING (never other players!) */
  myDraftAnswers: Record<string, string>;
  stoppedByPlayerId: string | null;
  stoppedByName: string | null;
  correction: AltoRoundCorrectionPublic | null;
  roundHistory: AltoRoundHistorySummary[];
  finalStandings: AltoFinalStandings | null;
  serverTime: number;
  /** Informational only: whether match can start */
  canStart: boolean;
  startBlockedReason: string | null;
  recentCategoriesSignature: string | null;
}

export type AltoClientMessage =
  | {
      type: 'JOIN_ROOM';
      code: string;
      player: AltoPlayerPayload;
      reconnectToken?: string;
      requestId?: string;
    }
  | {
      type: 'UPDATE_CONFIG';
      config: Partial<AltoConfig>;
      requestId?: string;
    }
  | {
      type: 'START_GAME';
      requestId?: string;
    }
  | {
      type: 'UPDATE_DRAFT';
      roundNumber: number;
      answers: Record<string, string>;
    }
  | {
      type: 'PRESS_STOP';
      roundNumber: number;
      answersSnapshot?: Record<string, string>;
      requestId?: string;
    }
  | {
      type: 'START_CHALLENGE';
      roundNumber: number;
      categoryId: string;
      targetPlayerId: string;
      reason?: string;
      requestId?: string;
    }
  | {
      type: 'CAST_VOTE';
      challengeId: string;
      verdict: 'VALID' | 'INVALID';
      requestId?: string;
    }
  | {
      type: 'HOST_RESOLVE_CELL';
      roundNumber: number;
      categoryId: string;
      targetPlayerId: string;
      verdict: 'VALID' | 'INVALID';
      requestId?: string;
    }
  | {
      type: 'NEXT_ROUND';
      requestId?: string;
    }
  | {
      type: 'END_MATCH';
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

export type AltoServerMessage =
  | {
      type: 'STATE_SYNC';
      state: AltoRoomState;
      reconnectToken?: string;
    }
  | {
      type: 'DRAFT_ACK';
      roundNumber: number;
      savedCount: number;
      serverTime: number;
    }
  | {
      type: 'ROUND_STOPPED';
      roundNumber: number;
      stoppedByPlayerId: string;
      stoppedByName: string;
      serverTime: number;
    }
  | {
      type: 'CHALLENGE_UPDATED';
      challenge: AltoChallenge;
      serverTime: number;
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
