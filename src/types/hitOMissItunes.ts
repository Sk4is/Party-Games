import { HomDecadeId } from './hitOMiss';

/**
 * Technical preview availability status from Apple iTunes Search API.
 * NOTE: MATCHED_WITH_PREVIEW means ONLY that a technical previewUrl was returned.
 * It does NOT certify legal authorization or playability inside HIT O MISS trivia gameplay.
 */
export type HomItunesPreviewStatus =
  | 'MATCHED_WITH_PREVIEW'
  | 'MATCHED_NO_PREVIEW'
  | 'NO_MATCH';

export type HomItunesReviewStatus =
  | 'VERIFIED'
  | 'AMBIGUOUS'
  | 'MANUAL_OVERRIDE'
  | 'UNMATCHED';

export interface HomItunesCandidate {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName: string;
  releaseDate: string | null;
  releaseYear: number | null;
  trackTimeMillis: number | null;
  artworkUrl100: string | null;
  trackViewUrl: string | null;
  previewUrl: string | null;
  hasPreviewUrl: boolean;
  confidence: number;
  reasons: string[];
  disqualifiedReason: string | null;
  reissueDetected: boolean;
}

export type HomItunesPreviewValidationStatus =
  | 'NOT_TESTED'
  | 'VALIDATED_OK'
  | 'PLAYBACK_ERROR';

export interface HomItunesPreviewValidationResult {
  status: HomItunesPreviewValidationStatus;
  httpStatus: number | null;
  contentType: string | null;
  contentLength: number | null;
  acceptRanges: string | null;
  corsAllowOrigin: string | null;
  rangeSupported: boolean;
  supportsTenSecExcerpt: boolean;
  note: string;
  checkedAt: string;
}

export type HomItunesBrowserPlaybackStatus =
  | 'NOT_TESTED'
  | 'SUPPORTED'
  | 'UNSUPPORTED'
  | 'ERROR';

export interface HomItunesBrowserPlaybackResult {
  status: HomItunesBrowserPlaybackStatus;
  canPlayType: string | null;
  durationSec: number | null;
  mediaErrorCode: number | null;
  errorDetail: string | null;
  userAgent: string | null;
  testedAt: string;
}

export interface HomItunesMatchRecord {
  songId: string;
  catalogTitle: string;
  catalogArtist: string;
  catalogYear: number;
  catalogDecade: HomDecadeId;
  status: HomItunesPreviewStatus;
  reviewStatus: HomItunesReviewStatus;
  trackId: number | null;
  matchedTrackName: string | null;
  matchedArtistName: string | null;
  matchedCollectionName: string | null;
  itunesReleaseDate: string | null;
  itunesReleaseYear: number | null;
  reissueDetected: boolean;
  artworkUrl100: string | null;
  trackViewUrl: string | null;
  /** Technical previewUrl returned by iTunes Search API — NOT enabled for gameplay. */
  previewUrlPresent: boolean;
  previewUrl: string | null;
  confidence: number;
  matchReasons: string[];
  /** Preserved legal authorization indicator — always false for iTunes promotional previews. */
  authorizedForTriviaPlayback: false;
  searchTerm: string;
  storefront?: string;
  searchStrategy?: string;
  unresolvedReason?: string | null;
  previewValidation?: HomItunesPreviewValidationResult | null;
  browserPlaybackTest?: HomItunesBrowserPlaybackResult | null;
  attempts: number;
  lastError: string | null;
  checkedAt: string;
  updatedBy: 'auto' | 'manual';
  /** Up to 5 runner-up candidates preserved so developers can review/override quickly. */
  candidates: HomItunesCandidate[];
}

export interface HomItunesJobState {
  running: boolean;
  pausedForRateLimit: boolean;
  mode: 'idle' | 'sample' | 'review' | 'all' | 'validate';
  startedAt: string | null;
  finishedAt: string | null;
  totalQueued: number;
  processedInRun: number;
  lastSongId: string | null;
  lastHttpStatus: number | null;
  backoffUntil: string | null;
  consecutiveRateLimits: number;
  lastMessage: string;
  requestsThisMinute: number;
}

export interface HomItunesDiagnosticsSummary {
  totalCatalogSongs: number;
  checkedCount: number;
  pendingCount: number;
  matchedCount: number;
  matchedWithPreviewCount: number;
  matchedWithoutPreviewCount: number;
  validatedPreviewCount: number;
  previewErrorCount: number;
  previewNotTestedCount: number;
  browserPlaybackTestedCount: number;
  browserPlaybackSupportedCount: number;
  browserPlaybackErrorCount: number;
  unmatchedCount: number;
  ambiguousCount: number;
  manualOverrideCount: number;
  reissueDetectedCount: number;
  matchRatePct: number;
  previewRateOfCatalogPct: number;
  previewRateOfMatchedPct: number;
  avgConfidence: number;
  authorizedForGameplayCount: 0;
  licensingDisclaimer: string;
  byDecade: Record<
    HomDecadeId,
    {
      total: number;
      checked: number;
      matchedWithPreview: number;
      matchedWithoutPreview: number;
      unmatched: number;
      ambiguous: number;
    }
  >;
  job: HomItunesJobState;
  updatedAt: string | null;
}

export interface HomItunesPersistenceStatus {
  schemaVersion: 2;
  revision: number;
  recordCount: number;
  checksumSha256: string | null;
  checksumOk: boolean;
  backupCount: number;
  lastBackupAt: string | null;
  recoveredFrom: 'primary' | 'mirror' | 'backup' | 'empty';
  migratedFromV1: boolean;
  authoritativeBackend: 'versioned-local-json' | 'external-db';
  durableCloudConfigured: boolean;
  storageNotice: string;
  updatedAt: string | null;
}

export interface HomItunesImportResult {
  beforeCount: number;
  afterCount: number;
  incomingCount: number;
  addedCount: number;
  updatedCount: number;
  preservedCount: number;
  rejectedCount: number;
  backupFileName: string | null;
  revision: number;
  mode: 'merge' | 'replace';
  antiRollbackTriggered: boolean;
  message: string;
}

export interface HomItunesDiagnosticsPayload {
  summary: HomItunesDiagnosticsSummary;
  records: HomItunesMatchRecord[];
  authStatus: {
    envConfigured: boolean;
    claimed: boolean;
  };
  persistenceStatus: HomItunesPersistenceStatus;
}
