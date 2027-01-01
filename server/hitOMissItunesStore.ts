import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { HOM_METADATA_BY_ID } from '../src/data/hitOMiss/catalog';
import {
  HomItunesBrowserPlaybackResult,
  HomItunesBrowserPlaybackStatus,
  HomItunesCandidate,
  HomItunesImportResult,
  HomItunesMatchRecord,
  HomItunesPersistenceStatus,
  HomItunesPreviewStatus,
  HomItunesPreviewValidationResult,
  HomItunesPreviewValidationStatus,
  HomItunesReviewStatus,
} from '../src/types/hitOMissItunes';

export interface PersistedItunesStoreV2 {
  schemaVersion: 2;
  revision: number;
  updatedAt: string;
  recordCount: number;
  checksumSha256: string;
  source: string;
  matches: Record<string, HomItunesMatchRecord>;
}

interface PersistedItunesStoreV1 {
  version?: 1;
  updatedAt?: string;
  matches?: Record<string, unknown>;
}

/**
 * Pluggable persistence backend interface so an external database
 * (e.g., Cloud Firestore or PostgreSQL) can replace local storage as the
 * authoritative source without modifying matching or game logic.
 */
export interface HitOMissItunesPersistenceBackend {
  readonly id: 'versioned-local-json' | 'external-db';
  readonly durableCloudConfigured: boolean;
  loadAll(): {
    matches: Map<string, HomItunesMatchRecord>;
    revision: number;
    updatedAt: string | null;
    checksumSha256: string | null;
    checksumOk: boolean;
    recoveredFrom: 'primary' | 'mirror' | 'backup' | 'empty';
    migratedFromV1: boolean;
  };
  saveAll(
    matches: Map<string, HomItunesMatchRecord>,
    options?: {
      source?: string;
      allowShrink?: boolean;
      createBackupReason?: string | null;
    }
  ): {
    revision: number;
    updatedAt: string;
    checksumSha256: string;
    backupFileName: string | null;
  };
  getStatus(): HomItunesPersistenceStatus;
  exportPayload(matches: Map<string, HomItunesMatchRecord>): PersistedItunesStoreV2;
  createBackup(reason: string): string | null;
}

const VALID_PREVIEW_STATUSES: ReadonlySet<HomItunesPreviewStatus> = new Set([
  'MATCHED_WITH_PREVIEW',
  'MATCHED_NO_PREVIEW',
  'NO_MATCH',
]);

const VALID_REVIEW_STATUSES: ReadonlySet<HomItunesReviewStatus> = new Set([
  'VERIFIED',
  'AMBIGUOUS',
  'MANUAL_OVERRIDE',
  'UNMATCHED',
]);

const VALID_VALIDATION_STATUSES: ReadonlySet<HomItunesPreviewValidationStatus> = new Set([
  'NOT_TESTED',
  'VALIDATED_OK',
  'PLAYBACK_ERROR',
]);

const VALID_BROWSER_STATUSES: ReadonlySet<HomItunesBrowserPlaybackStatus> = new Set([
  'NOT_TESTED',
  'SUPPORTED',
  'UNSUPPORTED',
  'ERROR',
]);

const MAX_RECENT_BACKUPS = 12;
const BACKUP_COUNT_STEP = 50;

function isSafeAppleHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'itunes.apple.com' ||
      host.endsWith('.itunes.apple.com') ||
      host === 'music.apple.com' ||
      host.endsWith('.music.apple.com') ||
      host.endsWith('.mzstatic.com')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function canonicalMatchesJson(matches: Record<string, HomItunesMatchRecord>): string {
  const sorted: Record<string, HomItunesMatchRecord> = {};
  for (const key of Object.keys(matches).sort()) {
    sorted[key] = matches[key];
  }
  return JSON.stringify(sorted);
}

export function computeItunesStoreChecksum(matches: Record<string, HomItunesMatchRecord>): string {
  return crypto.createHash('sha256').update(canonicalMatchesJson(matches), 'utf8').digest('hex');
}

function sanitizeCandidate(raw: unknown): HomItunesCandidate | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const trackId = Number(c.trackId);
  if (!Number.isFinite(trackId) || trackId <= 0) return null;
  const trackName = typeof c.trackName === 'string' ? c.trackName.slice(0, 300) : '';
  const artistName = typeof c.artistName === 'string' ? c.artistName.slice(0, 300) : '';
  if (!trackName || !artistName) return null;
  const previewUrl = isSafeAppleHttpsUrl(c.previewUrl);
  return {
    trackId: Math.floor(trackId),
    trackName,
    artistName,
    collectionName: typeof c.collectionName === 'string' ? c.collectionName.slice(0, 300) : '',
    releaseDate: typeof c.releaseDate === 'string' ? c.releaseDate.slice(0, 40) : null,
    releaseYear:
      typeof c.releaseYear === 'number' && Number.isFinite(c.releaseYear) ? Math.floor(c.releaseYear) : null,
    trackTimeMillis:
      typeof c.trackTimeMillis === 'number' && Number.isFinite(c.trackTimeMillis)
        ? Math.floor(c.trackTimeMillis)
        : null,
    artworkUrl100: isSafeAppleHttpsUrl(c.artworkUrl100),
    trackViewUrl: isSafeAppleHttpsUrl(c.trackViewUrl),
    previewUrl,
    hasPreviewUrl: Boolean(previewUrl),
    confidence:
      typeof c.confidence === 'number' && Number.isFinite(c.confidence)
        ? Math.max(0, Math.min(100, Math.round(c.confidence)))
        : 0,
    reasons: Array.isArray(c.reasons)
      ? c.reasons.filter((r): r is string => typeof r === 'string').slice(0, 20)
      : [],
    disqualifiedReason:
      typeof c.disqualifiedReason === 'string' ? c.disqualifiedReason.slice(0, 200) : null,
    reissueDetected: Boolean(c.reissueDetected),
  };
}

function sanitizePreviewValidation(raw: unknown): HomItunesPreviewValidationResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const status = String(v.status || '') as HomItunesPreviewValidationStatus;
  if (!VALID_VALIDATION_STATUSES.has(status)) return null;
  return {
    status,
    httpStatus:
      typeof v.httpStatus === 'number' && Number.isFinite(v.httpStatus) ? Math.floor(v.httpStatus) : null,
    contentType: typeof v.contentType === 'string' ? v.contentType.slice(0, 120) : null,
    contentLength:
      typeof v.contentLength === 'number' && Number.isFinite(v.contentLength) && v.contentLength >= 0
        ? Math.floor(v.contentLength)
        : null,
    acceptRanges: typeof v.acceptRanges === 'string' ? v.acceptRanges.slice(0, 60) : null,
    corsAllowOrigin: typeof v.corsAllowOrigin === 'string' ? v.corsAllowOrigin.slice(0, 200) : null,
    rangeSupported: Boolean(v.rangeSupported),
    supportsTenSecExcerpt: Boolean(v.supportsTenSecExcerpt),
    note: typeof v.note === 'string' ? v.note.slice(0, 400) : '',
    checkedAt: typeof v.checkedAt === 'string' ? v.checkedAt.slice(0, 64) : new Date().toISOString(),
  };
}

function sanitizeBrowserTest(raw: unknown): HomItunesBrowserPlaybackResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const status = String(b.status || '') as HomItunesBrowserPlaybackStatus;
  if (!VALID_BROWSER_STATUSES.has(status)) return null;
  return {
    status,
    canPlayType: typeof b.canPlayType === 'string' ? b.canPlayType.slice(0, 120) : null,
    durationSec:
      typeof b.durationSec === 'number' && Number.isFinite(b.durationSec) && b.durationSec >= 0
        ? Math.round(b.durationSec * 100) / 100
        : null,
    mediaErrorCode:
      typeof b.mediaErrorCode === 'number' && Number.isInteger(b.mediaErrorCode)
        ? b.mediaErrorCode
        : null,
    errorDetail: typeof b.errorDetail === 'string' ? b.errorDetail.slice(0, 300) : null,
    userAgent: typeof b.userAgent === 'string' ? b.userAgent.slice(0, 260) : null,
    testedAt: typeof b.testedAt === 'string' ? b.testedAt.slice(0, 64) : new Date().toISOString(),
  };
}

/**
 * Validates and normalizes an untrusted/persisted record against the canonical catalog.
 * ALWAYS forces authorizedForTriviaPlayback = false so iTunes previews never leak into gameplay.
 */
export function sanitizeItunesMatchRecord(
  songId: string,
  raw: unknown
): HomItunesMatchRecord | null {
  const song = HOM_METADATA_BY_ID.get(songId);
  if (!song || !raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const rawStatus = String(r.status || 'NO_MATCH') as HomItunesPreviewStatus;
  const status: HomItunesPreviewStatus = VALID_PREVIEW_STATUSES.has(rawStatus)
    ? rawStatus
    : 'NO_MATCH';

  const rawReview = String(r.reviewStatus || 'UNMATCHED') as HomItunesReviewStatus;
  const reviewStatus: HomItunesReviewStatus = VALID_REVIEW_STATUSES.has(rawReview)
    ? rawReview
    : 'UNMATCHED';

  const previewUrl = isSafeAppleHttpsUrl(r.previewUrl);
  const trackIdNum = Number(r.trackId);
  const trackId = Number.isFinite(trackIdNum) && trackIdNum > 0 ? Math.floor(trackIdNum) : null;

  // Never keep MATCHED_WITH_PREVIEW if URL is missing or rejected
  const effectiveStatus: HomItunesPreviewStatus =
    status === 'MATCHED_WITH_PREVIEW' && !previewUrl ? 'MATCHED_NO_PREVIEW' : status;

  const candidates = Array.isArray(r.candidates)
    ? r.candidates
        .map((c) => sanitizeCandidate(c))
        .filter((c): c is HomItunesCandidate => Boolean(c))
        .slice(0, 5)
    : [];

  return {
    songId: song.id,
    catalogTitle: song.title,
    catalogArtist: song.artist,
    catalogYear: song.year,
    catalogDecade: song.decade,
    status: effectiveStatus,
    reviewStatus,
    trackId,
    matchedTrackName: typeof r.matchedTrackName === 'string' ? r.matchedTrackName.slice(0, 300) : null,
    matchedArtistName:
      typeof r.matchedArtistName === 'string' ? r.matchedArtistName.slice(0, 300) : null,
    matchedCollectionName:
      typeof r.matchedCollectionName === 'string' ? r.matchedCollectionName.slice(0, 300) : null,
    itunesReleaseDate:
      typeof r.itunesReleaseDate === 'string' ? r.itunesReleaseDate.slice(0, 40) : null,
    itunesReleaseYear:
      typeof r.itunesReleaseYear === 'number' && Number.isFinite(r.itunesReleaseYear)
        ? Math.floor(r.itunesReleaseYear)
        : null,
    reissueDetected: Boolean(r.reissueDetected),
    artworkUrl100: isSafeAppleHttpsUrl(r.artworkUrl100),
    trackViewUrl: isSafeAppleHttpsUrl(r.trackViewUrl),
    previewUrlPresent: Boolean(previewUrl),
    previewUrl,
    confidence:
      typeof r.confidence === 'number' && Number.isFinite(r.confidence)
        ? Math.max(0, Math.min(100, Math.round(r.confidence)))
        : 0,
    matchReasons: Array.isArray(r.matchReasons)
      ? r.matchReasons.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : [],
    authorizedForTriviaPlayback: false,
    searchTerm:
      typeof r.searchTerm === 'string' && r.searchTerm.trim()
        ? r.searchTerm.slice(0, 160)
        : `${song.artist} ${song.title}`,
    storefront: typeof r.storefront === 'string' ? r.storefront.slice(0, 16) : undefined,
    searchStrategy:
      typeof r.searchStrategy === 'string' ? r.searchStrategy.slice(0, 200) : undefined,
    unresolvedReason:
      typeof r.unresolvedReason === 'string' ? r.unresolvedReason.slice(0, 500) : null,
    previewValidation: sanitizePreviewValidation(r.previewValidation),
    browserPlaybackTest: sanitizeBrowserTest(r.browserPlaybackTest),
    attempts:
      typeof r.attempts === 'number' && Number.isFinite(r.attempts) && r.attempts >= 0
        ? Math.floor(r.attempts)
        : 1,
    lastError: typeof r.lastError === 'string' ? r.lastError.slice(0, 300) : null,
    checkedAt:
      typeof r.checkedAt === 'string' && r.checkedAt.trim()
        ? r.checkedAt.slice(0, 64)
        : new Date().toISOString(),
    updatedBy: r.updatedBy === 'manual' ? 'manual' : 'auto',
    candidates,
  };
}

function qualityRank(rec: HomItunesMatchRecord): number {
  let rank = 0;
  if (rec.reviewStatus === 'MANUAL_OVERRIDE') rank += 1000;
  if (rec.status === 'MATCHED_WITH_PREVIEW') rank += 400;
  else if (rec.status === 'MATCHED_NO_PREVIEW') rank += 250;
  if (rec.reviewStatus === 'VERIFIED') rank += 100;
  if (rec.previewValidation?.status === 'VALIDATED_OK') rank += 60;
  if (rec.browserPlaybackTest?.status === 'SUPPORTED') rank += 20;
  if (rec.lastError) rank -= 50;
  return rank + rec.confidence * 0.1;
}

function parseTimestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Safe non-destructive merge of an incoming record into an existing record.
 * Returns { winner, changed } without ever losing validation or manual overrides.
 */
export function mergeItunesRecord(
  existing: HomItunesMatchRecord | undefined,
  incoming: HomItunesMatchRecord,
  allowOverwriteManual = false
): { winner: HomItunesMatchRecord; changed: boolean } {
  if (!existing) {
    return { winner: { ...incoming, authorizedForTriviaPlayback: false }, changed: true };
  }

  // Never overwrite a manual override with an automated record
  if (existing.reviewStatus === 'MANUAL_OVERRIDE' && incoming.reviewStatus !== 'MANUAL_OVERRIDE' && !allowOverwriteManual) {
    return { winner: existing, changed: false };
  }

  const existingRank = qualityRank(existing);
  const incomingRank = qualityRank(incoming);
  const existingTs = parseTimestampMs(existing.checkedAt);
  const incomingTs = parseTimestampMs(incoming.checkedAt);

  // Pick stronger base record; break ties by newer checkedAt timestamp
  const incomingWins =
    incomingRank > existingRank || (incomingRank === existingRank && incomingTs > existingTs);

  const base = incomingWins ? incoming : existing;
  const other = incomingWins ? existing : incoming;

  // Preserve valid HTTP preview validation if the winning record lacks one
  let previewValidation = base.previewValidation ?? null;
  if (
    base.previewUrl &&
    base.previewUrl === other.previewUrl &&
    other.previewValidation &&
    (!previewValidation ||
      (previewValidation.status !== 'VALIDATED_OK' && other.previewValidation.status === 'VALIDATED_OK') ||
      parseTimestampMs(other.previewValidation.checkedAt) > parseTimestampMs(previewValidation.checkedAt))
  ) {
    previewValidation = other.previewValidation;
  }

  // Always keep the most recent real browser playback test for the same preview URL
  let browserPlaybackTest = base.browserPlaybackTest ?? null;
  if (
    base.previewUrl &&
    base.previewUrl === other.previewUrl &&
    other.browserPlaybackTest &&
    (!browserPlaybackTest ||
      parseTimestampMs(other.browserPlaybackTest.testedAt) > parseTimestampMs(browserPlaybackTest.testedAt))
  ) {
    browserPlaybackTest = other.browserPlaybackTest;
  }

  const merged: HomItunesMatchRecord = {
    ...base,
    previewValidation,
    browserPlaybackTest,
    attempts: Math.max(existing.attempts || 0, incoming.attempts || 0),
    candidates: base.candidates.length > 0 ? base.candidates : other.candidates,
    authorizedForTriviaPlayback: false,
  };

  const changed =
    merged.status !== existing.status ||
    merged.reviewStatus !== existing.reviewStatus ||
    merged.trackId !== existing.trackId ||
    merged.previewUrl !== existing.previewUrl ||
    merged.confidence !== existing.confidence ||
    merged.previewValidation?.status !== existing.previewValidation?.status ||
    merged.previewValidation?.checkedAt !== existing.previewValidation?.checkedAt ||
    merged.browserPlaybackTest?.status !== existing.browserPlaybackTest?.status ||
    merged.browserPlaybackTest?.testedAt !== existing.browserPlaybackTest?.testedAt;

  return { winner: merged, changed };
}

interface ParsedSnapshot {
  sourceKind: 'primary' | 'mirror' | 'backup';
  filePath: string;
  schemaVersion: 1 | 2;
  revision: number;
  updatedAt: string | null;
  checksumSha256: string | null;
  checksumOk: boolean;
  matches: Map<string, HomItunesMatchRecord>;
  matchedCount: number;
}

function readAndValidateSnapshot(
  filePath: string,
  sourceKind: 'primary' | 'mirror' | 'backup'
): ParsedSnapshot | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedItunesStoreV2 & PersistedItunesStoreV1>;
    if (!parsed || typeof parsed !== 'object' || !parsed.matches || typeof parsed.matches !== 'object') {
      return null;
    }

    const matches = new Map<string, HomItunesMatchRecord>();
    let matchedCount = 0;
    for (const [id, rec] of Object.entries(parsed.matches)) {
      const clean = sanitizeItunesMatchRecord(id, rec);
      if (clean) {
        matches.set(clean.songId, clean);
        if (clean.status === 'MATCHED_WITH_PREVIEW' || clean.status === 'MATCHED_NO_PREVIEW') {
          matchedCount += 1;
        }
      }
    }

    const isV2 = parsed.schemaVersion === 2;
    let checksumOk = true;
    let checksumSha256: string | null = null;
    if (isV2 && typeof parsed.checksumSha256 === 'string') {
      checksumSha256 = parsed.checksumSha256;
      const computed = computeItunesStoreChecksum(Object.fromEntries(matches.entries()));
      checksumOk = computed === parsed.checksumSha256;
      if (!checksumOk) {
        // Check against raw parsed matches too (in case a future catalog change dropped an ID)
        const rawObj = parsed.matches as Record<string, HomItunesMatchRecord>;
        checksumOk = computeItunesStoreChecksum(rawObj) === parsed.checksumSha256;
      }
      if (!checksumOk) {
        return null;
      }
    }

    return {
      sourceKind,
      filePath,
      schemaVersion: isV2 ? 2 : 1,
      revision: typeof parsed.revision === 'number' && Number.isFinite(parsed.revision) ? Math.floor(parsed.revision) : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      checksumSha256,
      checksumOk,
      matches,
      matchedCount,
    };
  } catch {
    return null;
  }
}

function compareSnapshots(a: ParsedSnapshot, b: ParsedSnapshot): number {
  if (a.matches.size !== b.matches.size) return a.matches.size - b.matches.size;
  if (a.matchedCount !== b.matchedCount) return a.matchedCount - b.matchedCount;
  if (a.revision !== b.revision) return a.revision - b.revision;
  return parseTimestampMs(a.updatedAt) - parseTimestampMs(b.updatedAt);
}

function fsyncWriteAtomic(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const fd = fs.openSync(tmpFile, 'w', 0o644);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

  // Read-back verification before atomic replace
  const checkRaw = fs.readFileSync(tmpFile, 'utf8');
  JSON.parse(checkRaw);

  fs.renameSync(tmpFile, filePath);

  // Best-effort directory fsync for crash durability on POSIX filesystems
  try {
    const dirFd = fs.openSync(dir, 'r');
    try {
      fs.fsyncSync(dirFd);
    } finally {
      fs.closeSync(dirFd);
    }
  } catch {
    // Non-fatal on filesystems that disallow directory fsync
  }
}

export class VersionedLocalItunesStore implements HitOMissItunesPersistenceBackend {
  public readonly id = 'versioned-local-json' as const;
  public readonly durableCloudConfigured = false;

  private readonly dataDir: string;
  private readonly primaryFile: string;
  private readonly mirrorFile: string;
  private readonly backupsDir: string;

  private revision = 0;
  private updatedAt: string | null = null;
  private checksumSha256: string | null = null;
  private checksumOk = true;
  private recoveredFrom: 'primary' | 'mirror' | 'backup' | 'empty' = 'empty';
  private migratedFromV1 = false;
  private lastBackupAt: string | null = null;
  private lastBackedUpCount = 0;
  private currentCount = 0;

  constructor(baseDir: string = path.resolve(process.cwd(), 'data')) {
    this.dataDir = path.resolve(baseDir);
    this.primaryFile = path.resolve(this.dataDir, 'hit_o_miss_itunes_matches.json');
    this.mirrorFile = path.resolve(this.dataDir, 'hit_o_miss_itunes_matches.mirror.json');
    this.backupsDir = path.resolve(this.dataDir, 'backups');
  }

  private ensureDirs(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.backupsDir, { recursive: true });
  }

  private isSafeBackupName(name: string): boolean {
    return /^[a-zA-Z0-9._-]+\.json$/.test(name);
  }

  private listBackups(): Array<{ name: string; fullPath: string; mtimeMs: number; count: number }> {
    try {
      if (!fs.existsSync(this.backupsDir)) return [];
      const entries = fs.readdirSync(this.backupsDir).filter((n) => this.isSafeBackupName(n));
      const out: Array<{ name: string; fullPath: string; mtimeMs: number; count: number }> = [];
      for (const name of entries) {
        const fullPath = path.resolve(this.backupsDir, name);
        if (!fullPath.startsWith(`${this.backupsDir}${path.sep}`)) continue;
        try {
          const stat = fs.statSync(fullPath);
          const snap = readAndValidateSnapshot(fullPath, 'backup');
          out.push({
            name,
            fullPath,
            mtimeMs: stat.mtimeMs,
            count: snap?.matches.size ?? 0,
          });
        } catch {
          // Ignore unreadable backup entries
        }
      }
      return out.sort((a, b) => b.mtimeMs - a.mtimeMs);
    } catch {
      return [];
    }
  }

  private pruneBackups(): void {
    const backups = this.listBackups();
    if (backups.length <= MAX_RECENT_BACKUPS) return;

    const keep = new Set<string>();
    // Always preserve pre-migration backups
    for (const b of backups) {
      if (b.name.startsWith('pre-migration-')) keep.add(b.name);
    }
    // Always preserve the largest valid snapshot(s)
    const maxCount = Math.max(...backups.map((b) => b.count));
    for (const b of backups) {
      if (b.count === maxCount && maxCount > 0) {
        keep.add(b.name);
        break;
      }
    }
    // Keep the most recent snapshots
    for (const b of backups.slice(0, MAX_RECENT_BACKUPS)) {
      keep.add(b.name);
    }

    for (const b of backups) {
      if (!keep.has(b.name)) {
        try {
          fs.unlinkSync(b.fullPath);
        } catch {
          // Best-effort cleanup
        }
      }
    }
  }

  public createBackup(reason: string): string | null {
    try {
      if (!fs.existsSync(this.primaryFile)) return null;
      this.ensureDirs();
      const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'manual';
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `${safeReason}-${stamp}.json`;
      const target = path.resolve(this.backupsDir, fileName);
      if (!target.startsWith(`${this.backupsDir}${path.sep}`)) return null;
      const content = fs.readFileSync(this.primaryFile, 'utf8');
      fsyncWriteAtomic(target, content);
      this.lastBackupAt = new Date().toISOString();
      this.pruneBackups();
      return fileName;
    } catch {
      return null;
    }
  }

  public exportPayload(matches: Map<string, HomItunesMatchRecord>): PersistedItunesStoreV2 {
    const obj: Record<string, HomItunesMatchRecord> = {};
    for (const [id, rec] of matches.entries()) {
      obj[id] = { ...rec, authorizedForTriviaPlayback: false };
    }
    const now = this.updatedAt ?? new Date().toISOString();
    return {
      schemaVersion: 2,
      revision: this.revision,
      updatedAt: now,
      recordCount: matches.size,
      checksumSha256: computeItunesStoreChecksum(obj),
      source: 'hit-o-miss-export',
      matches: obj,
    };
  }

  public loadAll() {
    this.ensureDirs();
    const candidates: ParsedSnapshot[] = [];

    const primary = readAndValidateSnapshot(this.primaryFile, 'primary');
    if (primary) candidates.push(primary);

    const mirror = readAndValidateSnapshot(this.mirrorFile, 'mirror');
    if (mirror) candidates.push(mirror);

    for (const b of this.listBackups()) {
      const snap = readAndValidateSnapshot(b.fullPath, 'backup');
      if (snap) candidates.push(snap);
    }

    if (candidates.length === 0) {
      this.revision = 0;
      this.updatedAt = null;
      this.checksumSha256 = null;
      this.checksumOk = true;
      this.recoveredFrom = 'empty';
      this.migratedFromV1 = false;
      this.currentCount = 0;
      return {
        matches: new Map<string, HomItunesMatchRecord>(),
        revision: 0,
        updatedAt: null,
        checksumSha256: null,
        checksumOk: true,
        recoveredFrom: 'empty' as const,
        migratedFromV1: false,
      };
    }

    // Choose the MOST COMPLETE valid snapshot (anti-rollback protection)
    candidates.sort((a, b) => compareSnapshots(b, a));
    const best = candidates[0];
    this.recoveredFrom = best.sourceKind;
    this.revision = best.revision;
    this.updatedAt = best.updatedAt;
    this.checksumSha256 = best.checksumSha256;
    this.checksumOk = best.checksumOk;
    this.currentCount = best.matches.size;
    this.lastBackedUpCount = best.matches.size;

    const existingBackups = this.listBackups();
    if (existingBackups.length > 0) {
      this.lastBackupAt = new Date(existingBackups[0].mtimeMs).toISOString();
    }

    // Safely migrate v1 -> v2 AFTER creating an immutable raw backup
    if (best.schemaVersion === 1 && best.sourceKind === 'primary') {
      const hasPreMigration = existingBackups.some((b) => b.name.startsWith('pre-migration-v1-'));
      if (!hasPreMigration) {
        this.createBackup('pre-migration-v1');
      }
      this.migratedFromV1 = true;
      this.saveAll(best.matches, {
        source: 'migration-v1-to-v2',
        allowShrink: false,
      });
    } else if (best.sourceKind !== 'primary') {
      // Primary was missing, corrupted, or smaller than mirror/backup — restore safely!
      if (fs.existsSync(this.primaryFile)) {
        this.createBackup('pre-recovery-primary');
      }
      this.saveAll(best.matches, {
        source: `auto-recovered-from-${best.sourceKind}`,
        allowShrink: true,
      });
    } else if (!fs.existsSync(this.mirrorFile)) {
      // Ensure mirror exists immediately for crash redundancy
      this.saveAll(best.matches, {
        source: 'sync-mirror',
        allowShrink: false,
      });
    }

    return {
      matches: best.matches,
      revision: this.revision,
      updatedAt: this.updatedAt,
      checksumSha256: this.checksumSha256,
      checksumOk: this.checksumOk,
      recoveredFrom: this.recoveredFrom,
      migratedFromV1: this.migratedFromV1,
    };
  }

  public saveAll(
    matches: Map<string, HomItunesMatchRecord>,
    options?: {
      source?: string;
      allowShrink?: boolean;
      createBackupReason?: string | null;
    }
  ) {
    this.ensureDirs();
    const allowShrink = Boolean(options?.allowShrink);

    // Anti-rollback / anti-shrink guard against accidental partial overwrites
    if (!allowShrink) {
      const onDisk = readAndValidateSnapshot(this.primaryFile, 'primary');
      if (onDisk && matches.size < onDisk.matches.size) {
        throw new Error(
          `Anti-rollback: se bloqueó una escritura incompleta (${matches.size} registros) sobre un caché más completo (${onDisk.matches.size} registros).`
        );
      }
      const onMirror = readAndValidateSnapshot(this.mirrorFile, 'mirror');
      if (onMirror && matches.size < onMirror.matches.size) {
        throw new Error(
          `Anti-rollback: se bloqueó una escritura incompleta (${matches.size} registros) sobre el espejo (${onMirror.matches.size} registros).`
        );
      }
    }

    let backupFileName: string | null = null;
    if (options?.createBackupReason) {
      backupFileName = this.createBackup(options.createBackupReason);
      this.lastBackedUpCount = matches.size;
    } else if (
      matches.size > this.lastBackedUpCount &&
      (matches.size - this.lastBackedUpCount >= BACKUP_COUNT_STEP || matches.size >= 600)
    ) {
      backupFileName = this.createBackup(`milestone-${matches.size}`);
      this.lastBackedUpCount = matches.size;
    }

    const obj: Record<string, HomItunesMatchRecord> = {};
    for (const [id, rec] of matches.entries()) {
      obj[id] = { ...rec, authorizedForTriviaPlayback: false };
    }
    const now = new Date().toISOString();
    const nextRevision = this.revision + 1;
    const checksumSha256 = computeItunesStoreChecksum(obj);

    const payload: PersistedItunesStoreV2 = {
      schemaVersion: 2,
      revision: nextRevision,
      updatedAt: now,
      recordCount: matches.size,
      checksumSha256,
      source: options?.source ?? 'runtime-update',
      matches: obj,
    };

    const serialized = JSON.stringify(payload, null, 2);
    fsyncWriteAtomic(this.primaryFile, serialized);
    fsyncWriteAtomic(this.mirrorFile, serialized);

    this.revision = nextRevision;
    this.updatedAt = now;
    this.checksumSha256 = checksumSha256;
    this.checksumOk = true;
    this.currentCount = matches.size;

    return {
      revision: nextRevision,
      updatedAt: now,
      checksumSha256,
      backupFileName,
    };
  }

  public getStatus(): HomItunesPersistenceStatus {
    const backups = this.listBackups();
    return {
      schemaVersion: 2,
      revision: this.revision,
      recordCount: this.currentCount,
      checksumSha256: this.checksumSha256,
      checksumOk: this.checksumOk,
      backupCount: backups.length,
      lastBackupAt: this.lastBackupAt ?? (backups[0] ? new Date(backups[0].mtimeMs).toISOString() : null),
      recoveredFrom: this.recoveredFrom,
      migratedFromV1: this.migratedFromV1,
      authoritativeBackend: this.id,
      durableCloudConfigured: this.durableCloudConfigured,
      storageNotice:
        'Almacenamiento local versionado (JSON v2 con checksum SHA-256, espejo y backups). No hay base de datos en la nube conectada aún.',
      updatedAt: this.updatedAt,
    };
  }
}

/**
 * Helper to validate and import an external v1/v2 cache JSON payload safely into an in-memory map.
 */
export function buildImportMergePlan(params: {
  existing: Map<string, HomItunesMatchRecord>;
  incomingPayload: unknown;
  mode?: 'merge' | 'replace';
  allowShrink?: boolean;
}): {
  ok: boolean;
  nextMap: Map<string, HomItunesMatchRecord>;
  report: Omit<HomItunesImportResult, 'backupFileName' | 'revision'>;
} {
  const mode = params.mode === 'replace' ? 'replace' : 'merge';
  const beforeCount = params.existing.size;

  const rawObj = params.incomingPayload as { matches?: Record<string, unknown> } | null;
  const sourceMatches =
    rawObj && typeof rawObj === 'object' && rawObj.matches && typeof rawObj.matches === 'object'
      ? rawObj.matches
      : null;

  if (!sourceMatches) {
    return {
      ok: false,
      nextMap: new Map(params.existing),
      report: {
        beforeCount,
        afterCount: beforeCount,
        incomingCount: 0,
        addedCount: 0,
        updatedCount: 0,
        preservedCount: beforeCount,
        rejectedCount: 0,
        mode,
        antiRollbackTriggered: false,
        message: 'Formato inválido: falta el objeto "matches".',
      },
    };
  }

  const sanitizedIncoming = new Map<string, HomItunesMatchRecord>();
  let rejectedCount = 0;
  for (const [id, rec] of Object.entries(sourceMatches)) {
    const clean = sanitizeItunesMatchRecord(id, rec);
    if (clean) sanitizedIncoming.set(clean.songId, clean);
    else rejectedCount += 1;
  }

  if (sanitizedIncoming.size === 0) {
    return {
      ok: false,
      nextMap: new Map(params.existing),
      report: {
        beforeCount,
        afterCount: beforeCount,
        incomingCount: 0,
        addedCount: 0,
        updatedCount: 0,
        preservedCount: beforeCount,
        rejectedCount,
        mode,
        antiRollbackTriggered: false,
        message: 'El archivo no contiene registros válidos del catálogo de 600 canciones.',
      },
    };
  }

  // Block destructive shrink when mode === 'replace' unless explicitly authorized
  if (mode === 'replace' && sanitizedIncoming.size < beforeCount && !params.allowShrink) {
    return {
      ok: false,
      nextMap: new Map(params.existing),
      report: {
        beforeCount,
        afterCount: beforeCount,
        incomingCount: sanitizedIncoming.size,
        addedCount: 0,
        updatedCount: 0,
        preservedCount: beforeCount,
        rejectedCount,
        mode,
        antiRollbackTriggered: true,
        message: `Anti-rollback activado: se rechazó reemplazar ${beforeCount} registros con un archivo incompleto de ${sanitizedIncoming.size}. Usa modo "merge" o aporta la caché completa.`,
      },
    };
  }

  const nextMap = mode === 'replace' ? new Map<string, HomItunesMatchRecord>() : new Map(params.existing);
  let addedCount = 0;
  let updatedCount = 0;
  let preservedCount = 0;

  for (const [songId, incomingRec] of sanitizedIncoming.entries()) {
    const existingRec = params.existing.get(songId);
    if (!existingRec) {
      nextMap.set(songId, incomingRec);
      addedCount += 1;
      continue;
    }
    const { winner, changed } = mergeItunesRecord(existingRec, incomingRec, false);
    nextMap.set(songId, winner);
    if (changed) updatedCount += 1;
    else preservedCount += 1;
  }

  if (mode === 'merge') {
    for (const songId of params.existing.keys()) {
      if (!sanitizedIncoming.has(songId)) preservedCount += 1;
    }
  }

  return {
    ok: true,
    nextMap,
    report: {
      beforeCount,
      afterCount: nextMap.size,
      incomingCount: sanitizedIncoming.size,
      addedCount,
      updatedCount,
      preservedCount,
      rejectedCount,
      mode,
      antiRollbackTriggered: false,
      message: `Importación completada: ${addedCount} añadidos, ${updatedCount} actualizados, ${preservedCount} conservados${rejectedCount > 0 ? `, ${rejectedCount} rechazados` : ''}. Total persistido: ${nextMap.size}.`,
    },
  };
}
