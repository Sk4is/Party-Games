/**
 * Shared types and constants for "HIT O MISS" inside FAM2PLAY.
 */

export const HOM_GAME_TYPE = 'hit-o-miss' as const;
export const HOM_GAME_NAME = 'HIT O MISS';
export const HOM_SUBTITLE = '¿Reconoces la canción?';
export const HOM_WS_PATH = '/ws/hit-o-miss';

/** Fixed maximum audio excerpt duration in seconds (non-configurable). */
export const HOM_EXCERPT_MAX_SECONDS = 10;

export const HOM_MIN_PLAYERS = 1;
export const HOM_MAX_PLAYERS = 10;
export const HOM_MIN_TEAMS = 2;
export const HOM_MAX_TEAMS = 5;

export const HOM_PRESET_ROUNDS = [5, 10, 15, 20, 30, 50] as const;
export const HOM_PRESET_TIMERS = [15, 20, 30, 45, 60] as const;
export const HOM_PRESET_SKIP_PENALTIES = [-1, -2, -3] as const;

export const HOM_POINTS_ARTIST = 1;
export const HOM_POINTS_TITLE = 5;
export const HOM_POINTS_BOTH = 6;

export type HomDecadeId = '1980s' | '1990s' | '2000s' | '2010s' | '2020s';

export interface HomDecadeMeta {
  id: HomDecadeId;
  label: string;
  shortLabel: string;
  minYear: number;
  maxYear: number;
}

export const HOM_DECADES: HomDecadeMeta[] = [
  { id: '1980s', label: '1980–1989', shortLabel: '80s', minYear: 1980, maxYear: 1989 },
  { id: '1990s', label: '1990–1999', shortLabel: '90s', minYear: 1990, maxYear: 1999 },
  { id: '2000s', label: '2000–2009', shortLabel: '00s', minYear: 2000, maxYear: 2009 },
  { id: '2010s', label: '2010–2019', shortLabel: '10s', minYear: 2010, maxYear: 2019 },
  { id: '2020s', label: '2020–2026', shortLabel: '20s', minYear: 2020, maxYear: 2026 },
];

export const HOM_ALL_DECADE_IDS: HomDecadeId[] = HOM_DECADES.map((d) => d.id);

export const HOM_TEAM_COLORS = [
  { id: 'cyan', name: 'Neón Cian', hex: '#22d3ee' },
  { id: 'violet', name: 'Púrpura', hex: '#a855f7' },
  { id: 'pink', name: 'Magenta', hex: '#ec4899' },
  { id: 'amber', name: 'Ámbar', hex: '#f59e0b' },
  { id: 'emerald', name: 'Esmeralda', hex: '#10b981' },
] as const;

export type HomGameMode = 'INDIVIDUAL' | 'TEAM';
export type HomDeviceMode = 'MULTI' | 'SHARED';
export type HomSkipPenalty = -1 | -2 | -3;
export type HomMatchSessionMode = 'AUTHORIZED_AUDIO' | 'DEMO_NO_AUDIO';

export type HomPhase =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'SHARED_HANDOFF'
  | 'ROUND_ACTIVE'
  | 'ROUND_REVEAL'
  | 'FINAL_RESULTS';

export type HomPlaybackAvailability =
  | 'VERIFIED_PLAYABLE'
  | 'REQUIRES_AUTHORIZED_SOURCE'
  | 'UNAVAILABLE'
  | 'TEMPORARILY_FAILED';

export interface HomArtworkRef {
  /** Authorized artwork URL when configured by the provider (never fabricated). */
  url: string | null;
  /** Safe descriptive credit/source note. */
  source: 'provider_authorized' | 'catalog_reference' | 'generated_cover';
  /** Curated palette pair for the resilient vinyl/album fallback cover. */
  accentFrom: string;
  accentTo: string;
  /** Two-character emblem or decade mark rendered on fallback covers. */
  motif: string;
}

export interface HomSongMetadata {
  id: string;
  title: string;
  artist: string;
  featuredArtists: string[];
  year: number;
  decade: HomDecadeId;
  genre: string;
  country: string;
  titleAliases: string[];
  artistAliases: string[];
  artwork: HomArtworkRef;
  /** Authorized playback source identifier (null when unconfigured). */
  playbackSource: string | null;
  playbackAvailability: HomPlaybackAvailability;
  /** Recognizable excerpt offset in seconds (strictly end - start <= 10). */
  excerptStartSec: number;
  excerptEndSec: number;
  /** Subtle non-spoiler editorial metadata for demo-no-audio inspection mode. */
  albumRef?: string;
}

export interface HomAudioCatalogStatus {
  totalMetadataSongs: number;
  playableSongsCount: number;
  commercialMetadataSongsCount: number;
  commercialPlayableCount: number;
  freePlayableCatalogCount: number;
  unavailableSongsCount: number;
  byDecadeMetadata: Record<HomDecadeId, number>;
  byDecadePlayable: Record<HomDecadeId, number>;
  providerName: string;
  providerMode: 'unconfigured' | 'manifest' | 'local' | 'jamendo' | 'hybrid';
  hasAuthorizedAudio: boolean;
  licensingNote: string;
}

export interface HomConfig {
  totalRounds: number;
  answerTimerSeconds: number;
  gameMode: HomGameMode;
  deviceMode: HomDeviceMode;
  skipPenalty: HomSkipPenalty;
  enabledDecades: HomDecadeId[];
  soundEffectsEnabled: boolean;
  /** Explicitly chosen by host when no authorized audio provider is configured. */
  allowDemoWithoutAudio: boolean;
}

export const HOM_DEFAULT_CONFIG: HomConfig = {
  totalRounds: 20,
  answerTimerSeconds: 30,
  gameMode: 'INDIVIDUAL',
  deviceMode: 'MULTI',
  skipPenalty: -2,
  enabledDecades: [...HOM_ALL_DECADE_IDS],
  soundEffectsEnabled: true,
  allowDemoWithoutAudio: false,
};

export interface HomPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  teamId: string | null;
  score: number;
  artistHits: number;
  titleHits: number;
  perfectHits: number;
  skipsCount: number;
  isHost: boolean;
  isConnected: boolean;
  isManual: boolean;
}

export interface HomTeam {
  id: string;
  name: string;
  color: string;
  score: number;
  artistHits: number;
  titleHits: number;
  perfectHits: number;
  skipsCount: number;
}

export interface HomMyRoundProgress {
  artistCorrect: boolean;
  titleCorrect: boolean;
  /** Only populated once the viewer themselves correctly guessed the artist. */
  matchedArtistLabel: string | null;
  /** Only populated once the viewer themselves correctly guessed the title. */
  matchedTitleLabel: string | null;
  /** Only populated once the viewer themselves correctly guessed the title. */
  matchedArtwork: HomArtworkRef | null;
  skipped: boolean;
  /** Total points earned so far in this round by this viewer (negative if skipped). */
  pointsEarned: number;
  /** Whether the viewer already consumed their single 10s excerpt listen. */
  excerptListened: boolean;
  /** Number of wrong attempts submitted (never reveals correct answer). */
  wrongAttempts: number;
  /** Whether this viewer is finished for this round (both guessed or skipped). */
  completed: boolean;
}

export interface HomActiveRoundPublic {
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  sessionMode: HomMatchSessionMode;
  countdownEndsAt: number | null;
  startedAt: number | null;
  endsAt: number | null;
  answerTimerSeconds: number;
  excerptMaxSeconds: number;
  /** True only when a real authorized audio source is ready for this round. */
  audioAvailable: boolean;
  /** Opaque round-scoped proxy path (never contains song title/artist). */
  audioStreamPath: string | null;
  /** Exact excerpt window metadata (offsets only; never contains song identity). */
  excerptStartSec: number;
  excerptEndSec: number;
  /** Non-identifying technical reason when audio is unavailable (zero penalty). */
  audioUnavailableReason: string | null;
  /** Shown ONLY when sessionMode === 'DEMO_NO_AUDIO' (strictly omits era, year, genre & country). */
  demoClue: {
    artistInitials: string;
    titleWordLengths: number[];
  } | null;
  /** Player IDs who finished this round (guessed both or skipped). */
  finishedPlayerIds: string[];
  /** Player IDs who consumed playback in this round. */
  listenedPlayerIds: string[];
  /** Only sent privately to the viewer (in SHARED mode, reset per active turn). */
  myProgress: HomMyRoundProgress;
  /** SHARED mode turn tracking. */
  sharedTurnIndex: number;
  sharedTurnOrder: string[];
  sharedActivePlayerId: string | null;
  sharedCompletedPlayerIds: string[];
}

export interface HomPlayerRoundResult {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  teamId: string | null;
  teamName: string | null;
  teamColor: string | null;
  artistCorrect: boolean;
  titleCorrect: boolean;
  skipped: boolean;
  pointsAwarded: number;
  artistSubmitted: string | null;
  titleSubmitted: string | null;
  audioErrorProtected: boolean;
}

export interface HomRoundReveal {
  roundId: string;
  roundNumber: number;
  songId: string;
  title: string;
  artist: string;
  featuredArtists: string[];
  year: number;
  decade: HomDecadeId;
  genre: string;
  country: string;
  albumRef: string | null;
  artwork: HomArtworkRef;
  audioWasAvailable: boolean;
  playbackSource: string | null;
  licenseLabel?: string | null;
  attributionUrl?: string | null;
  playerResults: HomPlayerRoundResult[];
  teamRoundPoints: Record<string, number>;
  revealedAt: number;
}

export interface HomFinalStandings {
  winningPlayerIds: string[];
  winningTeamIds: string[];
  isTie: boolean;
  totalRoundsPlayed: number;
  poolNotice: string | null;
}

export interface HomRoomState {
  code: string;
  gameType: typeof HOM_GAME_TYPE;
  hostId: string;
  phase: HomPhase;
  stateVersion: number;
  serverNow: number;
  config: HomConfig;
  players: HomPlayer[];
  teams: HomTeam[];
  currentRound: number;
  activeRound: HomActiveRoundPublic | null;
  lastReveal: HomRoundReveal | null;
  finalStandings: HomFinalStandings | null;
  catalogStatus: HomAudioCatalogStatus;
  sessionMode: HomMatchSessionMode;
  notification?: {
    id: string;
    text: string;
    variant: 'info' | 'warning' | 'success';
  } | null;
}

export type HomGuessFeedbackKind =
  | 'ARTIST_ONLY'
  | 'TITLE_ONLY'
  | 'BOTH_CORRECT'
  | 'WRONG'
  | 'ALREADY_LOCKED'
  | 'SKIPPED';

/**
 * Private personal feedback sent ONLY to the submitting socket.
 * For ARTIST_ONLY: artwork and title MUST always be null (zero spoilers).
 */
export interface HomGuessFeedbackEvent {
  eventId: string;
  roundId: string;
  kind: HomGuessFeedbackKind;
  pointsAwarded: number;
  totalRoundPoints: number;
  submittedArtistText: string | null;
  submittedTitleText: string | null;
  officialArtist: string | null;
  officialTitle: string | null;
  artwork: HomArtworkRef | null;
  featuredArtists: string[] | null;
  reason?: string;
}

export interface HomPlayerPayload {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

export type HomClientMessage =
  | { type: 'JOIN_ROOM'; code: string; player: HomPlayerPayload }
  | { type: 'RECONNECT'; code: string; playerId: string; reconnectToken?: string }
  | { type: 'PING'; clientSentAt?: number }
  | { type: 'UPDATE_CONFIG'; config: Partial<HomConfig>; requestId?: string }
  | { type: 'ADD_MANUAL_PLAYER'; name: string; teamId?: string; avatar?: string; requestId?: string }
  | { type: 'REMOVE_PLAYER'; playerId: string; requestId?: string }
  | { type: 'RENAME_PLAYER'; playerId: string; name: string; requestId?: string }
  | { type: 'ASSIGN_PLAYER_TEAM'; playerId: string; teamId: string | null; requestId?: string }
  | { type: 'CREATE_TEAM'; name?: string; color?: string; requestId?: string }
  | { type: 'DELETE_TEAM'; teamId: string; requestId?: string }
  | { type: 'UPDATE_TEAM'; teamId: string; name?: string; color?: string; requestId?: string }
  | { type: 'BALANCE_TEAMS'; requestId?: string }
  | { type: 'TRANSFER_HOST'; targetPlayerId: string; requestId?: string }
  | { type: 'START_GAME'; mode?: HomMatchSessionMode; requestId?: string }
  | { type: 'BEGIN_SHARED_TURN'; roundId: string; playerId: string; requestId?: string }
  | { type: 'REGISTER_EXCERPT_PLAY'; roundId: string; requestId?: string }
  | { type: 'REPORT_AUDIO_ERROR'; roundId: string; reason?: string; requestId?: string }
  | {
      type: 'SUBMIT_GUESS';
      roundId: string;
      artistText?: string;
      titleText?: string;
      forPlayerId?: string;
      requestId?: string;
    }
  | { type: 'SKIP_ROUND'; roundId: string; forPlayerId?: string; requestId?: string }
  | { type: 'NEXT_ROUND'; requestId?: string }
  | { type: 'END_MATCH'; requestId?: string }
  | { type: 'PLAY_AGAIN'; requestId?: string }
  | { type: 'RETURN_TO_LOBBY'; requestId?: string }
  | { type: 'LEAVE_ROOM' };

export type HomServerMessage =
  | { type: 'ROOM_STATE'; state: HomRoomState; serverNow: number }
  | { type: 'SESSION_TOKEN'; code: string; playerId: string; token: string }
  | { type: 'GUESS_FEEDBACK'; feedback: HomGuessFeedbackEvent; requestId?: string }
  | {
      type: 'PLAYBACK_GRANTED';
      roundId: string;
      startedAt: number;
      endsAt: number;
      excerptStartSec: number;
      excerptEndSec: number;
      requestId?: string;
    }
  | { type: 'ERROR'; message: string; code?: string; requestId?: string }
  | { type: 'NOTIFICATION'; id: string; text: string; variant: 'info' | 'warning' | 'success' }
  | { type: 'PONG'; clientSentAt?: number; serverNow: number };

/** Compact internal tuple format used to keep the 600-song real catalog clean and readable. */
export type HomCompactSongTuple = [
  title: string,
  artist: string,
  year: number,
  genre: string,
  country: string,
  excerptStartSec: number,
  featuredArtists?: string[],
  titleAliases?: string[],
  artistAliases?: string[],
  albumRef?: string,
];
