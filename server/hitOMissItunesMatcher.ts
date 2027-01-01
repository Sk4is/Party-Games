import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { HOM_ALL_DECADE_IDS, HomDecadeId, HomSongMetadata } from '../src/types/hitOMiss';
import {
  HomItunesBrowserPlaybackResult,
  HomItunesBrowserPlaybackStatus,
  HomItunesCandidate,
  HomItunesDiagnosticsSummary,
  HomItunesImportResult,
  HomItunesJobState,
  HomItunesMatchRecord,
  HomItunesPersistenceStatus,
  HomItunesPreviewStatus,
  HomItunesPreviewValidationResult,
  HomItunesReviewStatus,
} from '../src/types/hitOMissItunes';
import {
  buildImportMergePlan,
  HitOMissItunesPersistenceBackend,
  PersistedItunesStoreV2,
  VersionedLocalItunesStore,
} from './hitOMissItunesStore';
import { HOM_METADATA_BY_ID, HOM_METADATA_CATALOG } from '../src/data/hitOMiss/catalog';
import {
  damerauLevenshtein,
  normalizeMusicText,
  stripLeadingArticle,
  stripParentheticalSuffix,
} from '../src/data/hitOMiss/matcher';

const ITUNES_SEARCH_ENDPOINT = 'https://itunes.apple.com/search';
const ITUNES_LOOKUP_ENDPOINT = 'https://itunes.apple.com/lookup';
const ITUNES_COUNTRY = 'ES';
const ITUNES_MEDIA = 'music';
const ITUNES_ENTITY = 'song';
const ITUNES_LIMIT = 10;

export const ITUNES_STOREFRONTS = ['ES', 'US', 'GB', 'MX', 'AR'] as const;
export type ItunesStorefront = (typeof ITUNES_STOREFRONTS)[number];
const FALLBACK_STOREFRONTS: ItunesStorefront[] = ['US', 'GB', 'MX'];
const PREVIEW_VALIDATION_TIMEOUT_MS = 8000;
const MIN_TEN_SEC_AUDIO_BYTES = 50_000;

/**
 * Respect Apple's documented approximate 20 requests/minute limit.
 * 3,200 ms spacing => max ~18.75 req/min.
 */
const MIN_REQUEST_INTERVAL_MS = 3200;
const REQUEST_TIMEOUT_MS = 10000;
const AMBIGUOUS_CONFIDENCE_THRESHOLD = 72;
const MIN_MATCH_CONFIDENCE_THRESHOLD = 52;
const MAX_CANDIDATES_SAVED = 5;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ADMIN_HASH_FILE = path.resolve(DATA_DIR, 'hit_o_miss_admin_hash.json');

interface RawItunesTrack {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  trackViewUrl?: string;
  previewUrl?: string;
}

const STRONG_REJECT_KEYWORDS = [
  'karaoke',
  'tribute',
  'made famous by',
  'in the style of',
  'originally performed by',
  'cover version',
  'piano cover',
  'acoustic cover',
  'guitar cover',
  'instrumental',
  'lullaby',
  'music box',
  '8 bit',
  '8-bit',
  'ringtone',
  'sped up',
  'speed up',
  'slowed',
  'nightcore',
  'parody',
  'soundalike',
  'backing track',
  'vocal version',
  'rehearsal',
  'rehearsals',
  'boombox',
  'demo version',
  '(demo)',
  '[demo]',
];

const LIVE_KEYWORDS = [
  'live at',
  'live from',
  'live in',
  'en vivo',
  'en directo',
  'mtv unplugged',
  'unplugged',
  'concert',
  'bbc session',
  'spotify singles',
  '(live)',
  '[live]',
  '- live',
];

const REMIX_KEYWORDS = [
  'remix',
  'club mix',
  'dub mix',
  'extended mix',
  'mashup',
  'bootleg',
  'vip mix',
  'edit mix',
  'mega mix',
  'megamix',
  'rework',
  'devonshire mix',
  'flip',
];

const COMPILATION_KEYWORDS = [
  'greatest hits',
  'the hits',
  'best of',
  'essentials',
  'essential ',
  'this is it',
  'anthology',
  'collection',
  'hits of the',
  'now that',
  'compilation',
  'exitos',
  'éxitos',
  'grandes exitos',
  'grandes éxitos',
  'gold',
  'ultimate',
  '25th anniversary',
];

const REMASTER_KEYWORDS = [
  'remaster',
  'remastered',
  'anniversary edition',
  'deluxe edition',
  'super deluxe',
  '[deluxe]',
  '(deluxe)',
  'edited version',
  'clean version',
  'single version',
  'radio edit',
];

function safeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseReleaseYear(releaseDate: string | null): number | null {
  if (!releaseDate) return null;
  const m = /^(\d{4})/.exec(releaseDate.trim());
  if (!m) return null;
  const year = Number(m[1]);
  return Number.isFinite(year) && year >= 1950 && year <= 2030 ? year : null;
}

function containsAnyKeyword(haystackLower: string, keywords: string[]): string | null {
  for (const kw of keywords) {
    if (haystackLower.includes(kw)) return kw;
  }
  return null;
}

function computeTextSimilarity(aRaw: string, bRaw: string): number {
  const a = stripLeadingArticle(normalizeMusicText(aRaw));
  const b = stripLeadingArticle(normalizeMusicText(bRaw));
  if (!a || !b) return 0;
  if (a === b) return 1;
  const aCompact = a.replace(/\s+/g, '');
  const bCompact = b.replace(/\s+/g, '');
  if (aCompact === bCompact) return 0.98;
  const dist = damerauLevenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - dist / maxLen);
}

function scoreTitleAgainstSong(candidateTitle: string, song: HomSongMetadata): number {
  const variants = [
    song.title,
    stripParentheticalSuffix(song.title),
    ...song.titleAliases,
    ...song.titleAliases.map(stripParentheticalSuffix),
  ].filter(Boolean);

  const candVariants = [candidateTitle, stripParentheticalSuffix(candidateTitle)].filter(Boolean);
  let best = 0;
  for (const cv of candVariants) {
    const cvNorm = stripLeadingArticle(normalizeMusicText(cv));
    for (const v of variants) {
      const vNorm = stripLeadingArticle(normalizeMusicText(v));
      if (!cvNorm || !vNorm) continue;
      if (cvNorm === vNorm) return 1.0;
      const sim = computeTextSimilarity(cvNorm, vNorm);
      if (sim > best) best = sim;
      // Handle e.g. "Sideline Watching (Hold Up)" vs "Sideline Watching"
      if (
        (cvNorm.startsWith(`${vNorm} `) || vNorm.startsWith(`${cvNorm} `)) &&
        Math.min(cvNorm.length, vNorm.length) >= 4
      ) {
        best = Math.max(best, 0.9);
      }
    }
  }
  return best;
}

function scoreArtistAgainstSong(candidateArtist: string, song: HomSongMetadata): number {
  const candNorm = stripLeadingArticle(normalizeMusicText(candidateArtist));
  if (!candNorm) return 0;

  const artistVariants = [song.artist, ...song.artistAliases].filter(Boolean);
  let best = 0;

  for (const av of artistVariants) {
    const avNorm = stripLeadingArticle(normalizeMusicText(av));
    if (!avNorm) continue;
    if (candNorm === avNorm) return 1.0;
    const sim = computeTextSimilarity(candNorm, avNorm);
    if (sim > best) best = sim;
    // Featured artist credit joined inside artistName ("DJ Snake & Bipolar Sunshine")
    if (candNorm.includes(avNorm) && avNorm.length >= 3) {
      best = Math.max(best, 0.92);
    }
  }

  // Split multi-artist string from iTunes
  const candParts = candNorm
    .split(/\s+(?:feat|and|y|x)\s+|,\s*/g)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of candParts) {
    for (const av of artistVariants) {
      const avNorm = stripLeadingArticle(normalizeMusicText(av));
      if (part === avNorm) {
        best = Math.max(best, 0.94);
      }
    }
  }

  return best;
}

export function scoreItunesCandidate(raw: RawItunesTrack, song: HomSongMetadata): HomItunesCandidate | null {
  if (typeof raw.trackId !== 'number' || !Number.isFinite(raw.trackId)) return null;
  if (raw.kind && raw.kind !== 'song') return null;

  const trackName = String(raw.trackName || '').trim();
  const artistName = String(raw.artistName || '').trim();
  const collectionName = String(raw.collectionName || '').trim();
  if (!trackName || !artistName) return null;

  const releaseDate = typeof raw.releaseDate === 'string' ? raw.releaseDate : null;
  const releaseYear = parseReleaseYear(releaseDate);
  const previewUrl = safeHttpsUrl(raw.previewUrl);
  const artworkUrl100 = safeHttpsUrl(raw.artworkUrl100);
  const trackViewUrl = safeHttpsUrl(raw.trackViewUrl);

  const reasons: string[] = [];
  let disqualifiedReason: string | null = null;

  const titleSim = scoreTitleAgainstSong(trackName, song);
  const artistSim = scoreArtistAgainstSong(artistName, song);

  let score = titleSim * 52 + artistSim * 40;
  reasons.push(`title:${Math.round(titleSim * 100)}%`);
  reasons.push(`artist:${Math.round(artistSim * 100)}%`);

  const catalogTitleLower = `${song.title} ${song.titleAliases.join(' ')}`.toLowerCase();
  const candCombinedLower = `${trackName} ${artistName} ${collectionName}`.toLowerCase();
  const candTrackLower = trackName.toLowerCase();
  const candCollectionLower = collectionName.toLowerCase();

  // Check strong unwanted keywords (karaoke, tribute, cover, instrumental, etc.)
  const rejectHit = containsAnyKeyword(candCombinedLower, STRONG_REJECT_KEYWORDS);
  if (rejectHit && !catalogTitleLower.includes(rejectHit)) {
    score -= 60;
    disqualifiedReason = `Unwanted version (${rejectHit})`;
    reasons.push(`reject:${rejectHit}`);
  }

  // Live recordings
  const liveHit = containsAnyKeyword(`${candTrackLower} ${candCollectionLower}`, LIVE_KEYWORDS);
  if (liveHit && !catalogTitleLower.includes('live') && !catalogTitleLower.includes('vivo')) {
    score -= 32;
    disqualifiedReason = disqualifiedReason ?? `Live version (${liveHit})`;
    reasons.push(`penalty:live`);
  }

  // Remix versions
  const remixHit = containsAnyKeyword(candTrackLower, REMIX_KEYWORDS);
  if (remixHit && !catalogTitleLower.includes('remix') && !catalogTitleLower.includes('mix')) {
    score -= 28;
    disqualifiedReason = disqualifiedReason ?? `Remix version (${remixHit})`;
    reasons.push(`penalty:remix`);
  }

  // Featured artist presence slightly confirms collab songs
  if (song.featuredArtists.length > 0) {
    const hasFeatInTrack = song.featuredArtists.some((f) => {
      const fn = normalizeMusicText(f);
      return fn.length >= 3 && normalizeMusicText(`${artistName} ${trackName}`).includes(fn);
    });
    if (hasFeatInTrack) {
      score += 4;
      reasons.push('bonus:featured');
    }
  }

  // Release year closeness (never overwrites catalog's original year/decade!)
  let reissueDetected = false;
  if (releaseYear !== null) {
    const yearDiff = releaseYear - song.year;
    if (Math.abs(yearDiff) <= 1) {
      score += 8;
      reasons.push('year:exact');
    } else if (Math.abs(yearDiff) <= 3) {
      score += 4;
      reasons.push('year:close');
    } else if (yearDiff > 3) {
      reissueDetected = true;
      score -= 3; // Mild preference for original pressing over later reissue
      reasons.push(`year:reissue(${releaseYear})`);
    } else if (yearDiff < -3) {
      // Unlikely to be released >3 years before the actual original recording
      score -= 10;
      reasons.push(`year:earlier(${releaseYear})`);
    }
  }

  // Prefer original studio album over compilation / greatest hits / remaster / edited
  const compHit = containsAnyKeyword(candCollectionLower, COMPILATION_KEYWORDS);
  if (compHit) {
    score -= 8;
    reissueDetected = true;
    reasons.push('prefer:original_over_compilation');
  }
  const remasterHit = containsAnyKeyword(`${candTrackLower} ${candCollectionLower}`, REMASTER_KEYWORDS);
  if (remasterHit) {
    score -= 5;
    reasons.push('prefer:non_remaster');
  }

  // Reward matching original studio album reference when present
  if (song.albumRef) {
    const albNorm = normalizeMusicText(song.albumRef);
    const candAlbNorm = normalizeMusicText(collectionName);
    if (albNorm && candAlbNorm) {
      if (candAlbNorm === albNorm) {
        score += 10;
        reasons.push('album:exact');
      } else if (candAlbNorm.includes(albNorm) && !compHit && !remasterHit) {
        score += 4;
        reasons.push('album:partial');
      }
    }
  }

  // Penalty for extra parenthetical descriptors when catalog title is clean
  if (
    trackName.includes('(') &&
    !song.title.includes('(') &&
    normalizeMusicText(stripParentheticalSuffix(trackName)) === normalizeMusicText(song.title)
  ) {
    score -= 3;
    reasons.push('prefer:clean_title');
  }

  // Extra strict check: reject unrelated artist or unrelated title
  if (artistSim < 0.55 && titleSim < 0.95) {
    disqualifiedReason = disqualifiedReason ?? 'Artist mismatch';
  }
  if (titleSim < 0.65) {
    disqualifiedReason = disqualifiedReason ?? 'Title mismatch';
  }

  // Tiny bonus if technical previewUrl is present (tie-breaker only among identical official originals)
  if (previewUrl) {
    score += 1;
    reasons.push('has_preview');
  }

  const confidence = Math.max(0, Math.min(100, Math.round(score)));
  const rawTag = `raw:${Math.round(score)}`;
  reasons.push(rawTag);

  return {
    trackId: raw.trackId,
    trackName,
    artistName,
    collectionName,
    releaseDate,
    releaseYear,
    trackTimeMillis: typeof raw.trackTimeMillis === 'number' ? raw.trackTimeMillis : null,
    artworkUrl100,
    trackViewUrl,
    previewUrl,
    hasPreviewUrl: Boolean(previewUrl),
    confidence,
    reasons,
    disqualifiedReason,
    reissueDetected,
  };
}

export function normalizeStorefront(storefront?: string): ItunesStorefront {
  const upper = String(storefront || ITUNES_COUNTRY).trim().toUpperCase();
  return (ITUNES_STOREFRONTS as readonly string[]).includes(upper)
    ? (upper as ItunesStorefront)
    : ITUNES_COUNTRY;
}

export function buildItunesSearchUrl(term: string, storefront: ItunesStorefront = ITUNES_COUNTRY): string {
  const url = new URL(ITUNES_SEARCH_ENDPOINT);
  url.searchParams.set('term', term);
  url.searchParams.set('country', normalizeStorefront(storefront));
  url.searchParams.set('media', ITUNES_MEDIA);
  url.searchParams.set('entity', ITUNES_ENTITY);
  url.searchParams.set('limit', String(ITUNES_LIMIT));
  return url.toString();
}

export function buildItunesLookupUrl(trackId: number, storefront: ItunesStorefront = ITUNES_COUNTRY): string {
  const url = new URL(ITUNES_LOOKUP_ENDPOINT);
  url.searchParams.set('id', String(Math.floor(trackId)));
  url.searchParams.set('country', normalizeStorefront(storefront));
  url.searchParams.set('entity', ITUNES_ENTITY);
  return url.toString();
}

/**
 * Strict SSRF guard for technical preview validation.
 * Allows only HTTPS requests to official Apple iTunes / mzstatic media hosts.
 */
export function isAllowedApplePreviewHost(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || /^[\d.]+$/.test(host) || host.includes(':')) {
    return false;
  }
  return (
    host === 'itunes.apple.com' ||
    host.endsWith('.itunes.apple.com') ||
    host.endsWith('.mzstatic.com')
  );
}

function parseContentRangeTotal(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const match = /\/(\d+)\s*$/.exec(headerVal.trim());
  if (!match) return null;
  const total = Number(match[1]);
  return Number.isFinite(total) && total >= 0 ? total : null;
}

/**
 * Lightweight technical check of an iTunes previewUrl WITHOUT downloading or caching audio.
 * Uses HEAD first; falls back to GET with Range: bytes=0-1023 and immediately cancels the body.
 */
export async function validatePreviewUrl(rawUrl: string): Promise<HomItunesPreviewValidationResult> {
  const checkedAt = new Date().toISOString();
  if (!isAllowedApplePreviewHost(rawUrl)) {
    return {
      status: 'PLAYBACK_ERROR',
      httpStatus: null,
      contentType: null,
      contentLength: null,
      acceptRanges: null,
      corsAllowOrigin: null,
      rangeSupported: false,
      supportsTenSecExcerpt: false,
      note: 'URL rechazada por validación de seguridad (host Apple HTTPS requerido).',
      checkedAt,
    };
  }

  const probe = async (method: 'HEAD' | 'GET'): Promise<globalThis.Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PREVIEW_VALIDATION_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'FAM2PLAY-HitOMiss-PreviewCheck/1.0',
      };
      if (method === 'GET') {
        headers.Range = 'bytes=0-1023';
      }
      const res = await fetch(rawUrl, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers,
      });
      if (res.url && !isAllowedApplePreviewHost(res.url)) {
        await res.body?.cancel().catch(() => {});
        throw new Error('Redirección bloqueada fuera de dominios Apple.');
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await probe('HEAD');
    const headContentType = res.headers.get('content-type');
    const headAcceptRanges = res.headers.get('accept-ranges');
    const needsRangeFallback =
      res.status === 405 ||
      res.status === 403 ||
      res.status === 400 ||
      !headContentType ||
      !headAcceptRanges;

    if (needsRangeFallback) {
      await res.body?.cancel().catch(() => {});
      res = await probe('GET');
    }

    // Never download or cache full audio — release stream immediately after inspecting headers
    await res.body?.cancel().catch(() => {});

    const httpStatus = res.status;
    const contentType = res.headers.get('content-type');
    const acceptRanges = res.headers.get('accept-ranges');
    const corsAllowOrigin = res.headers.get('access-control-allow-origin');
    const rangeTotal = parseContentRangeTotal(res.headers.get('content-range'));
    const rawLen = res.headers.get('content-length');
    const parsedLen = rawLen !== null ? Number(rawLen) : null;
    const contentLength =
      rangeTotal !== null
        ? rangeTotal
        : parsedLen !== null && Number.isFinite(parsedLen) && parsedLen >= 0
        ? parsedLen
        : null;

    const okHttp = httpStatus === 200 || httpStatus === 206;
    const isAudioMime = Boolean(contentType && contentType.toLowerCase().startsWith('audio/'));
    const rangeSupported =
      Boolean(acceptRanges && acceptRanges.toLowerCase().includes('bytes')) || httpStatus === 206;
    const sizeOk = contentLength === null || contentLength >= MIN_TEN_SEC_AUDIO_BYTES;
    const supportsTenSecExcerpt = okHttp && isAudioMime && sizeOk && (rangeSupported || okHttp);

    if (!okHttp) {
      return {
        status: 'PLAYBACK_ERROR',
        httpStatus,
        contentType,
        contentLength,
        acceptRanges,
        corsAllowOrigin,
        rangeSupported,
        supportsTenSecExcerpt: false,
        note: `HTTP ${httpStatus} al verificar previewUrl.`,
        checkedAt,
      };
    }

    if (!isAudioMime) {
      return {
        status: 'PLAYBACK_ERROR',
        httpStatus,
        contentType,
        contentLength,
        acceptRanges,
        corsAllowOrigin,
        rangeSupported,
        supportsTenSecExcerpt: false,
        note: `Content-Type inesperado: ${contentType || 'vacío'}.`,
        checkedAt,
      };
    }

    if (!sizeOk) {
      return {
        status: 'PLAYBACK_ERROR',
        httpStatus,
        contentType,
        contentLength,
        acceptRanges,
        corsAllowOrigin,
        rangeSupported,
        supportsTenSecExcerpt: false,
        note: `Archivo demasiado pequeño (${contentLength} bytes) para extracto de 10 s.`,
        checkedAt,
      };
    }

    const corsNote = corsAllowOrigin
      ? `CORS: ${corsAllowOrigin}`
      : 'Sin cabecera Access-Control-Allow-Origin (puede limitar Web Audio / CORS en navegador)';
    return {
      status: 'VALIDATED_OK',
      httpStatus,
      contentType,
      contentLength,
      acceptRanges,
      corsAllowOrigin,
      rangeSupported,
      supportsTenSecExcerpt,
      note: `OK (${contentType}, ${rangeSupported ? 'range bytes' : 'sin range'}) · ${corsNote}`,
      checkedAt,
    };
  } catch (err: any) {
    return {
      status: 'PLAYBACK_ERROR',
      httpStatus: null,
      contentType: null,
      contentLength: null,
      acceptRanges: null,
      corsAllowOrigin: null,
      rangeSupported: false,
      supportsTenSecExcerpt: false,
      note: err?.name === 'AbortError' ? 'Timeout al verificar previewUrl.' : String(err?.message || 'Error de red'),
      checkedAt,
    };
  }
}

/** Picks 20 representative songs across all 5 decades (4 per decade), including all requested artists. */
export function selectSample20Songs(catalog: HomSongMetadata[]): HomSongMetadata[] {
  const mustInclude: Array<[string, string]> = [
    ['Toxic', 'Britney Spears'],
    ['Lose Yourself', 'Eminem'],
    ['Billie Jean', 'Michael Jackson'],
    ['Circles', 'Post Malone'],
    ['Sideline Watching', 'Lil Uzi Vert'],
    ['Lucid Dreams', 'Juice WRLD'],
    ['Lust', 'Lil Skies'],
  ];

  const picked: HomSongMetadata[] = [];
  const usedIds = new Set<string>();
  const perDecade: Record<HomDecadeId, number> = {
    '1980s': 0,
    '1990s': 0,
    '2000s': 0,
    '2010s': 0,
    '2020s': 0,
  };

  for (const [title, artist] of mustInclude) {
    const found = catalog.find(
      (s) =>
        normalizeMusicText(s.title) === normalizeMusicText(title) &&
        normalizeMusicText(s.artist).includes(normalizeMusicText(artist))
    );
    if (found && !usedIds.has(found.id)) {
      picked.push(found);
      usedIds.add(found.id);
      perDecade[found.decade] += 1;
    }
  }

  for (const decade of HOM_ALL_DECADE_IDS) {
    const decadeSongs = catalog.filter((s) => s.decade === decade && !usedIds.has(s.id));
    for (const song of decadeSongs) {
      if (perDecade[decade] >= 4) break;
      picked.push(song);
      usedIds.add(song.id);
      perDecade[decade] += 1;
    }
  }

  return picked.slice(0, 20);
}

/**
 * Rate-limited background matcher & developer diagnostics store for Apple iTunes Search API.
 * Strictly separated from gameplay audio playback — NEVER authorizes iTunes previews for trivia.
 */
export class HitOMissItunesMatcher {
  private matches = new Map<string, HomItunesMatchRecord>();
  private persistence: HitOMissItunesPersistenceBackend;
  private loaded = false;
  private updatedAt: string | null = null;
  private lastRequestAt = 0;
  private requestTimestamps: number[] = [];
  private stopRequested = false;
  private jobPromise: Promise<void> | null = null;

  // Admin auth tokens stored strictly in server memory (never in localStorage or plaintext files)
  private adminSessions = new Set<string>();
  private claimedHash: string | null = null;
  private claimedSalt: string | null = null;

  private job: HomItunesJobState = {
    running: false,
    pausedForRateLimit: false,
    mode: 'idle',
    startedAt: null,
    finishedAt: null,
    totalQueued: 0,
    processedInRun: 0,
    lastSongId: null,
    lastHttpStatus: null,
    backoffUntil: null,
    consecutiveRateLimits: 0,
    lastMessage: 'Listo para ejecutar emparejamiento (límite ~18 req/min).',
    requestsThisMinute: 0,
  };

  constructor(backend?: HitOMissItunesPersistenceBackend) {
    this.persistence = backend ?? new VersionedLocalItunesStore(DATA_DIR);
    this.ensureLoaded();
    this.loadClaimedAdminHash();
  }

  private ensureDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    const loaded = this.persistence.loadAll();
    this.matches = loaded.matches;
    this.updatedAt = loaded.updatedAt;
  }

  private saveStore(options?: { source?: string; allowShrink?: boolean; createBackupReason?: string | null }): {
    revision: number;
    updatedAt: string;
    checksumSha256: string;
    backupFileName: string | null;
  } {
    const saved = this.persistence.saveAll(this.matches, options);
    this.updatedAt = saved.updatedAt;
    return saved;
  }

  public getPersistenceStatus(): HomItunesPersistenceStatus {
    this.ensureLoaded();
    return this.persistence.getStatus();
  }

  public exportStore(): PersistedItunesStoreV2 {
    this.ensureLoaded();
    return this.persistence.exportPayload(this.matches);
  }

  public importStore(
    incomingPayload: unknown,
    options?: { mode?: 'merge' | 'replace'; allowShrink?: boolean }
  ): { ok: boolean; result: HomItunesImportResult; summary: HomItunesDiagnosticsSummary; persistenceStatus: HomItunesPersistenceStatus } {
    this.ensureLoaded();
    const plan = buildImportMergePlan({
      existing: this.matches,
      incomingPayload,
      mode: options?.mode,
      allowShrink: options?.allowShrink,
    });

    if (!plan.ok) {
      return {
        ok: false,
        result: {
          ...plan.report,
          backupFileName: null,
          revision: this.persistence.getStatus().revision,
        },
        summary: this.getDiagnosticsSummary(),
        persistenceStatus: this.getPersistenceStatus(),
      };
    }

    const previousMap = this.matches;
    this.matches = plan.nextMap;
    try {
      const saved = this.saveStore({
        source: `import-${plan.report.mode}`,
        allowShrink: Boolean(options?.allowShrink),
        createBackupReason: 'pre-import',
      });
      return {
        ok: true,
        result: {
          ...plan.report,
          backupFileName: saved.backupFileName,
          revision: saved.revision,
        },
        summary: this.getDiagnosticsSummary(),
        persistenceStatus: this.getPersistenceStatus(),
      };
    } catch (err: any) {
      this.matches = previousMap;
      return {
        ok: false,
        result: {
          ...plan.report,
          afterCount: previousMap.size,
          antiRollbackTriggered: true,
          backupFileName: null,
          revision: this.persistence.getStatus().revision,
          message: err?.message || 'Error guardando la importación.',
        },
        summary: this.getDiagnosticsSummary(),
        persistenceStatus: this.getPersistenceStatus(),
      };
    }
  }

  private loadClaimedAdminHash(): void {
    try {
      if (!fs.existsSync(ADMIN_HASH_FILE)) return;
      const parsed = JSON.parse(fs.readFileSync(ADMIN_HASH_FILE, 'utf8')) as {
        salt?: string;
        hash?: string;
      };
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        this.claimedSalt = parsed.salt;
        this.claimedHash = parsed.hash;
      }
    } catch {
      // Ignore unreadable admin hash file
    }
  }

  private hashPasscode(passcode: string, saltHex: string): string {
    return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 32).toString('hex');
  }

  private verifyConstantTime(aHex: string, bHex: string): boolean {
    const a = Buffer.from(aHex, 'utf8');
    const b = Buffer.from(bHex, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  public getAuthStatus(): { envConfigured: boolean; claimed: boolean } {
    const envPass = process.env.HITOMISS_ADMIN_PASSCODE?.trim();
    return {
      envConfigured: Boolean(envPass),
      claimed: Boolean(this.claimedHash && this.claimedSalt),
    };
  }

  public handleAdminLogin(req: Request, res: Response): void {
    const rawPass = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const pass = rawPass.trim();
    if (pass.length < 6 || pass.length > 128) {
      res.status(400).json({ error: 'La clave debe tener entre 6 y 128 caracteres.' });
      return;
    }

    const envPass = process.env.HITOMISS_ADMIN_PASSCODE?.trim();
    if (envPass) {
      if (!this.verifyConstantTime(pass, envPass)) {
        res.status(401).json({ error: 'Clave de desarrollador incorrecta.' });
        return;
      }
    } else if (this.claimedHash && this.claimedSalt) {
      const derived = this.hashPasscode(pass, this.claimedSalt);
      if (!this.verifyConstantTime(derived, this.claimedHash)) {
        res.status(401).json({ error: 'Clave de desarrollador incorrecta.' });
        return;
      }
    } else {
      // First-run atomic setup claim when env passcode is unset
      this.ensureDir();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = this.hashPasscode(pass, salt);
      this.claimedSalt = salt;
      this.claimedHash = hash;
      fs.writeFileSync(ADMIN_HASH_FILE, JSON.stringify({ salt, hash }), 'utf8');
    }

    const token = crypto.randomBytes(24).toString('hex');
    this.adminSessions.add(token);
    res.json({ token, authStatus: this.getAuthStatus() });
  }

  public requireAdmin(req: Request, res: Response): boolean {
    const authHeader = String(req.headers.authorization || '');
    const match = /^Bearer\s+([a-f0-9]{48})$/i.exec(authHeader.trim());
    if (!match || !this.adminSessions.has(match[1])) {
      res.status(401).json({ error: 'Acceso restringido a desarrolladores autenticados.' });
      return false;
    }
    return true;
  }

  private async waitForRateSlot(): Promise<void> {
    const now = Date.now();
    this.requestTimestamps = this.requestTimestamps.filter((t) => now - t < 60_000);
    const elapsed = now - this.lastRequestAt;
    const waitMs = Math.max(0, MIN_REQUEST_INTERVAL_MS - elapsed);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    const stamp = Date.now();
    this.lastRequestAt = stamp;
    this.requestTimestamps.push(stamp);
    this.job.requestsThisMinute = this.requestTimestamps.filter((t) => stamp - t < 60_000).length;
  }

  private async fetchItunesJson(url: string): Promise<{ status: number; results: RawItunesTrack[] }> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'itunes.apple.com') {
      throw new Error('Blocked non-iTunes outbound URL');
    }

    await this.waitForRateSlot();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'FAM2PLAY-HitOMiss-CatalogMatcher/1.0',
        },
      });
      this.job.lastHttpStatus = response.status;
      if (!response.ok) {
        return { status: response.status, results: [] };
      }
      const data = (await response.json()) as { results?: RawItunesTrack[] };
      return {
        status: response.status,
        results: Array.isArray(data?.results) ? data.results : [],
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async searchCandidatesForSong(
    song: HomSongMetadata,
    customTerm?: string,
    storefront: ItunesStorefront = ITUNES_COUNTRY
  ): Promise<{ status: number; searchTerm: string; storefront: ItunesStorefront; candidates: HomItunesCandidate[] }> {
    const sf = normalizeStorefront(storefront);
    const term = (customTerm?.trim() || `${song.artist} ${song.title}`).slice(0, 120);
    const url = buildItunesSearchUrl(term, sf);
    const { status, results } = await this.fetchItunesJson(url);
    if (status !== 200) {
      return { status, searchTerm: term, storefront: sf, candidates: [] };
    }
    const rawScoreOf = (c: HomItunesCandidate): number => {
      const tag = c.reasons.find((r) => r.startsWith('raw:'));
      return tag ? Number(tag.slice(4)) : c.confidence;
    };
    const scored = results
      .map((r) => scoreItunesCandidate(r, song))
      .filter((c): c is HomItunesCandidate => Boolean(c))
      .sort((a, b) => rawScoreOf(b) - rawScoreOf(a));
    return { status, searchTerm: term, storefront: sf, candidates: scored };
  }

  public buildRecordFromCandidates(
    song: HomSongMetadata,
    searchTerm: string,
    candidates: HomItunesCandidate[],
    previousAttempts = 0,
    errorNote: string | null = null,
    meta?: {
      storefront?: ItunesStorefront;
      searchStrategy?: string;
      unresolvedReason?: string | null;
      previewValidation?: HomItunesPreviewValidationResult | null;
    }
  ): HomItunesMatchRecord {
    const validCandidates = candidates.filter((c) => !c.disqualifiedReason);
    const best = validCandidates[0] ?? null;
    const second = validCandidates[1] ?? null;

    let status: HomItunesPreviewStatus = 'NO_MATCH';
    let reviewStatus: HomItunesReviewStatus = 'UNMATCHED';
    let unresolvedReason: string | null = meta?.unresolvedReason ?? null;

    if (best && best.confidence >= MIN_MATCH_CONFIDENCE_THRESHOLD) {
      status = best.hasPreviewUrl ? 'MATCHED_WITH_PREVIEW' : 'MATCHED_NO_PREVIEW';
      const bestCleanTitle = stripLeadingArticle(normalizeMusicText(stripParentheticalSuffix(best.trackName)));
      const secondCleanTitle = second
        ? stripLeadingArticle(normalizeMusicText(stripParentheticalSuffix(second.trackName)))
        : '';
      const rawScoreOf = (c: HomItunesCandidate): number => {
        const tag = c.reasons.find((r) => r.startsWith('raw:'));
        return tag ? Number(tag.slice(4)) : c.confidence;
      };
      const differentSongRunnerUp =
        second &&
        secondCleanTitle !== bestCleanTitle &&
        rawScoreOf(best) - rawScoreOf(second) < 8;
      if (best.confidence < AMBIGUOUS_CONFIDENCE_THRESHOLD || differentSongRunnerUp) {
        reviewStatus = 'AMBIGUOUS';
        unresolvedReason =
          unresolvedReason ??
          (differentSongRunnerUp
            ? 'Varios candidatos similares con puntuación muy próxima; requiere revisión manual.'
            : `Confianza insuficiente (${best.confidence}%) para verificación automática.`);
      } else {
        reviewStatus = 'VERIFIED';
        unresolvedReason = null;
      }
    } else if (
      candidates[0] &&
      candidates[0].confidence >= 60 &&
      candidates[0].disqualifiedReason === null
    ) {
      reviewStatus = 'AMBIGUOUS';
      unresolvedReason = unresolvedReason ?? `Candidato límite (${candidates[0].confidence}%); requiere revisión manual.`;
    } else if (!unresolvedReason) {
      const topDisqualified = candidates[0]?.disqualifiedReason;
      if (errorNote) {
        unresolvedReason = `Error de red o API (${errorNote}).`;
      } else if (candidates.length === 0) {
        unresolvedReason = 'Sin resultados en la API de iTunes para las consultas probadas.';
      } else if (topDisqualified) {
        unresolvedReason = `Candidatos descartados por filtro de calidad (ej.: ${topDisqualified}).`;
      } else {
        unresolvedReason = `Ningún candidato superó el umbral mínimo (${MIN_MATCH_CONFIDENCE_THRESHOLD}%).`;
      }
    }

    const accepted = status !== 'NO_MATCH' ? best : null;

    return {
      songId: song.id,
      catalogTitle: song.title,
      catalogArtist: song.artist,
      catalogYear: song.year,
      catalogDecade: song.decade,
      status,
      reviewStatus,
      trackId: accepted?.trackId ?? null,
      matchedTrackName: accepted?.trackName ?? null,
      matchedArtistName: accepted?.artistName ?? null,
      matchedCollectionName: accepted?.collectionName ?? null,
      itunesReleaseDate: accepted?.releaseDate ?? null,
      itunesReleaseYear: accepted?.releaseYear ?? null,
      reissueDetected: accepted?.reissueDetected ?? false,
      artworkUrl100: accepted?.artworkUrl100 ?? null,
      trackViewUrl: accepted?.trackViewUrl ?? null,
      previewUrlPresent: Boolean(accepted?.hasPreviewUrl),
      previewUrl: accepted?.previewUrl ?? null,
      confidence: accepted?.confidence ?? candidates[0]?.confidence ?? 0,
      matchReasons: accepted?.reasons ?? (candidates[0]?.reasons ?? []),
      authorizedForTriviaPlayback: false,
      searchTerm,
      storefront: meta?.storefront ?? ITUNES_COUNTRY,
      searchStrategy: meta?.searchStrategy ?? 'exact',
      unresolvedReason,
      previewValidation: accepted?.hasPreviewUrl ? (meta?.previewValidation ?? null) : null,
      attempts: previousAttempts + 1,
      lastError: errorNote,
      checkedAt: new Date().toISOString(),
      updatedBy: 'auto',
      candidates: candidates.slice(0, MAX_CANDIDATES_SAVED),
    };
  }

  public async matchSingleSong(songId: string, force = false): Promise<HomItunesMatchRecord | null> {
    this.ensureLoaded();
    const song = HOM_METADATA_BY_ID.get(songId);
    if (!song) return null;

    const existing = this.matches.get(songId);
    if (!force && existing && existing.reviewStatus === 'MANUAL_OVERRIDE') {
      return existing;
    }

    const { status, searchTerm, storefront, candidates } = await this.searchCandidatesForSong(song);
    if (status === 429) {
      throw Object.assign(new Error('HTTP 429 rate limited by Apple iTunes Search API'), {
        httpStatus: 429,
      });
    }
    if (status !== 200) {
      const failedRecord = this.buildRecordFromCandidates(
        song,
        searchTerm,
        [],
        existing?.attempts ?? 0,
        `HTTP ${status}`,
        { storefront, searchStrategy: 'exact' }
      );
      this.matches.set(song.id, failedRecord);
      this.saveStore();
      return failedRecord;
    }

    const record = this.buildRecordFromCandidates(
      song,
      searchTerm,
      candidates,
      existing?.attempts ?? 0,
      null,
      { storefront, searchStrategy: 'exact' }
    );
    this.matches.set(song.id, record);
    this.saveStore();
    return record;
  }

  /**
   * Multi-strategy resolver for unmatched and ambiguous catalog songs:
   * 1) exact artist + title (ES)
   * 2) alternative title spellings / aliases (ES)
   * 3) featured-artist variations (ES)
   * 4) artist + album title when available (ES) — still strictly requires title/artist match
   * 5) fallback official iTunes storefronts (US, GB, MX)
   */
  public async resolveSongWithStrategies(
    songId: string,
    force = false
  ): Promise<HomItunesMatchRecord | null> {
    this.ensureLoaded();
    const song = HOM_METADATA_BY_ID.get(songId);
    if (!song) return null;

    const existing = this.matches.get(songId);
    if (!force && existing && existing.reviewStatus === 'MANUAL_OVERRIDE') {
      return existing;
    }

    type StrategyStep = { name: string; term: string; storefront: ItunesStorefront };
    const plan: StrategyStep[] = [];
    const seen = new Set<string>();
    const addStep = (name: string, term: string, storefront: ItunesStorefront) => {
      const cleanTerm = term.trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!cleanTerm) return;
      const key = `${storefront}::${cleanTerm.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      plan.push({ name, term: cleanTerm, storefront });
    };

    // 1. Exact artist + title on ES
    addStep('exact', `${song.artist} ${song.title}`, 'ES');

    // 2. Alternative title spellings / aliases on ES
    const strippedTitle = stripParentheticalSuffix(song.title);
    if (strippedTitle && strippedTitle.toLowerCase() !== song.title.toLowerCase()) {
      addStep('alias', `${song.artist} ${strippedTitle}`, 'ES');
    }
    for (const alias of song.titleAliases) {
      addStep('alias', `${song.artist} ${alias}`, 'ES');
    }

    // 3. Featured-artist variation on ES
    if (song.featuredArtists.length > 0) {
      addStep('featured', `${song.artist} ${song.featuredArtists[0]} ${song.title}`, 'ES');
    }

    // 4. Artist + album title on ES
    if (song.albumRef) {
      addStep('album', `${song.artist} ${song.albumRef}`, 'ES');
    }

    // 5. Other official storefronts when ES has no reliable match
    for (const sf of FALLBACK_STOREFRONTS) {
      addStep(`storefront:${sf}`, `${song.artist} ${song.title}`, sf);
    }
    if (song.titleAliases.length > 0) {
      addStep('storefront:US:alias', `${song.artist} ${song.titleAliases[0]}`, 'US');
      addStep('storefront:GB:alias', `${song.artist} ${song.titleAliases[0]}`, 'GB');
    }

    let attemptsUsed = existing?.attempts ?? 0;
    let bestRecord: HomItunesMatchRecord | null = null;
    const strategiesTried: string[] = [];

    const rankOf = (rec: HomItunesMatchRecord): number => {
      if (rec.reviewStatus === 'VERIFIED' && rec.status === 'MATCHED_WITH_PREVIEW') return 400 + rec.confidence;
      if (rec.reviewStatus === 'VERIFIED' && rec.status === 'MATCHED_NO_PREVIEW') return 300 + rec.confidence;
      if (rec.status !== 'NO_MATCH') return 200 + rec.confidence;
      return rec.confidence;
    };

    for (const step of plan) {
      strategiesTried.push(`${step.name}(${step.storefront})`);
      const { status, searchTerm, storefront, candidates } = await this.searchCandidatesForSong(
        song,
        step.term,
        step.storefront
      );
      if (status === 429) {
        throw Object.assign(new Error('HTTP 429 rate limited by Apple iTunes Search API'), {
          httpStatus: 429,
        });
      }
      attemptsUsed += 1;
      if (status !== 200) {
        continue;
      }

      const candidateRecord = this.buildRecordFromCandidates(
        song,
        searchTerm,
        candidates,
        attemptsUsed - 1,
        null,
        { storefront, searchStrategy: step.name }
      );

      if (!bestRecord || rankOf(candidateRecord) > rankOf(bestRecord)) {
        bestRecord = candidateRecord;
      }

      // Stop immediately once a verified match with preview is secured
      if (
        candidateRecord.reviewStatus === 'VERIFIED' &&
        candidateRecord.status === 'MATCHED_WITH_PREVIEW'
      ) {
        break;
      }
    }

    const finalRecord =
      bestRecord ??
      this.buildRecordFromCandidates(
        song,
        `${song.artist} ${song.title}`,
        [],
        Math.max(0, attemptsUsed - 1),
        null,
        {
          storefront: 'ES',
          searchStrategy: strategiesTried.join(', '),
          unresolvedReason: `No disponible o sin coincidencia confiable tras probar ${strategiesTried.length} estrategias (${strategiesTried.slice(0, 6).join(', ')}).`,
        }
      );

    if (finalRecord.status === 'NO_MATCH' || finalRecord.reviewStatus === 'AMBIGUOUS') {
      finalRecord.unresolvedReason =
        `${finalRecord.unresolvedReason ?? 'Sin coincidencia fiable.'} Estrategias probadas: ${strategiesTried.join(', ')}.`;
    }

    this.matches.set(song.id, finalRecord);
    this.saveStore();
    return finalRecord;
  }

  public async validatePreviewBatch(params?: {
    sampleSize?: number;
    validateAll?: boolean;
    onlyUntested?: boolean;
    onProgress?: (done: number, total: number, rec: HomItunesMatchRecord) => void;
  }): Promise<{ tested: number; validatedOk: number; playbackErrors: number }> {
    this.ensureLoaded();
    const limit = params?.validateAll ? Infinity : Math.max(1, Math.min(600, params?.sampleSize ?? 25));
    const candidates = Array.from(this.matches.values())
      .filter((rec) => rec.status === 'MATCHED_WITH_PREVIEW' && Boolean(rec.previewUrl))
      .filter((rec) => !params?.onlyUntested || !rec.previewValidation)
      .slice(0, limit);

    let tested = 0;
    let validatedOk = 0;
    let playbackErrors = 0;

    for (const rec of candidates) {
      if (this.stopRequested) break;
      const result = await validatePreviewUrl(rec.previewUrl!);
      const updated: HomItunesMatchRecord = {
        ...rec,
        previewValidation: result,
        authorizedForTriviaPlayback: false,
      };
      this.matches.set(rec.songId, updated);
      tested += 1;
      if (result.status === 'VALIDATED_OK') validatedOk += 1;
      else playbackErrors += 1;
      params?.onProgress?.(tested, candidates.length, updated);
    }

    if (tested > 0) {
      this.saveStore();
    }
    return { tested, validatedOk, playbackErrors };
  }

  public recordBrowserPlaybackTest(params: {
    songId: string;
    status: HomItunesBrowserPlaybackStatus;
    canPlayType?: string | null;
    durationSec?: number | null;
    mediaErrorCode?: number | null;
    errorDetail?: string | null;
    userAgent?: string | null;
  }): HomItunesMatchRecord | null {
    this.ensureLoaded();
    const existing = this.matches.get(params.songId);
    if (!existing) return null;

    const allowedStatuses: HomItunesBrowserPlaybackStatus[] = [
      'NOT_TESTED',
      'SUPPORTED',
      'UNSUPPORTED',
      'ERROR',
    ];
    const cleanStatus: HomItunesBrowserPlaybackStatus = allowedStatuses.includes(params.status)
      ? params.status
      : 'ERROR';

    const cleanDuration =
      typeof params.durationSec === 'number' && Number.isFinite(params.durationSec) && params.durationSec >= 0
        ? Math.round(params.durationSec * 100) / 100
        : null;
    const cleanErrorCode =
      typeof params.mediaErrorCode === 'number' && Number.isInteger(params.mediaErrorCode) && params.mediaErrorCode >= 1 && params.mediaErrorCode <= 4
        ? params.mediaErrorCode
        : null;

    const result: HomItunesBrowserPlaybackResult = {
      status: cleanStatus,
      canPlayType: typeof params.canPlayType === 'string' ? params.canPlayType.slice(0, 120) : null,
      durationSec: cleanDuration,
      mediaErrorCode: cleanErrorCode,
      errorDetail: typeof params.errorDetail === 'string' ? params.errorDetail.slice(0, 300) : null,
      userAgent: typeof params.userAgent === 'string' ? params.userAgent.slice(0, 260) : null,
      testedAt: new Date().toISOString(),
    };

    const updated: HomItunesMatchRecord = {
      ...existing,
      browserPlaybackTest: result,
      authorizedForTriviaPlayback: false,
    };
    this.matches.set(existing.songId, updated);
    this.saveStore();
    return updated;
  }

  public async applyManualOverride(params: {
    songId: string;
    trackId: number | null;
    note?: string;
  }): Promise<HomItunesMatchRecord | null> {
    this.ensureLoaded();
    const song = HOM_METADATA_BY_ID.get(params.songId);
    if (!song) return null;
    const existing = this.matches.get(song.id);

    if (params.trackId === null) {
      const cleared: HomItunesMatchRecord = {
        songId: song.id,
        catalogTitle: song.title,
        catalogArtist: song.artist,
        catalogYear: song.year,
        catalogDecade: song.decade,
        status: 'NO_MATCH',
        reviewStatus: 'MANUAL_OVERRIDE',
        trackId: null,
        matchedTrackName: null,
        matchedArtistName: null,
        matchedCollectionName: null,
        itunesReleaseDate: null,
        itunesReleaseYear: null,
        reissueDetected: false,
        artworkUrl100: null,
        trackViewUrl: null,
        previewUrlPresent: false,
        previewUrl: null,
        confidence: 0,
        matchReasons: ['manual:cleared'],
        authorizedForTriviaPlayback: false,
        searchTerm: existing?.searchTerm ?? `${song.artist} ${song.title}`,
        attempts: existing?.attempts ?? 0,
        lastError: null,
        checkedAt: new Date().toISOString(),
        updatedBy: 'manual',
        candidates: existing?.candidates ?? [],
      };
      this.matches.set(song.id, cleared);
      this.saveStore();
      return cleared;
    }

    const cleanTrackId = Math.floor(Number(params.trackId));
    if (!Number.isFinite(cleanTrackId) || cleanTrackId <= 0) {
      throw new Error('trackId inválido');
    }

    // Check existing candidates first to avoid an unnecessary API call
    let chosen: HomItunesCandidate | undefined = existing?.candidates.find(
      (c) => c.trackId === cleanTrackId
    );
    if (!chosen) {
      const { status, results } = await this.fetchItunesJson(buildItunesLookupUrl(cleanTrackId));
      if (status !== 200 || results.length === 0) {
        throw new Error(`No se encontró trackId ${cleanTrackId} en iTunes ES`);
      }
      const scored = scoreItunesCandidate(results[0], song);
      if (!scored) throw new Error('El resultado no corresponde a una canción válida.');
      chosen = scored;
    }

    const overrideRecord: HomItunesMatchRecord = {
      songId: song.id,
      catalogTitle: song.title,
      catalogArtist: song.artist,
      catalogYear: song.year,
      catalogDecade: song.decade,
      status: chosen.hasPreviewUrl ? 'MATCHED_WITH_PREVIEW' : 'MATCHED_NO_PREVIEW',
      reviewStatus: 'MANUAL_OVERRIDE',
      trackId: chosen.trackId,
      matchedTrackName: chosen.trackName,
      matchedArtistName: chosen.artistName,
      matchedCollectionName: chosen.collectionName,
      itunesReleaseDate: chosen.releaseDate,
      itunesReleaseYear: chosen.releaseYear,
      reissueDetected: chosen.reissueDetected,
      artworkUrl100: chosen.artworkUrl100,
      trackViewUrl: chosen.trackViewUrl,
      previewUrlPresent: chosen.hasPreviewUrl,
      previewUrl: chosen.previewUrl,
      confidence: 100,
      matchReasons: ['manual:verified', ...chosen.reasons.slice(0, 4)],
      authorizedForTriviaPlayback: false,
      searchTerm: existing?.searchTerm ?? `${song.artist} ${song.title}`,
      attempts: existing?.attempts ?? 0,
      lastError: null,
      checkedAt: new Date().toISOString(),
      updatedBy: 'manual',
      candidates: existing?.candidates ?? [chosen],
    };

    this.matches.set(song.id, overrideRecord);
    this.saveStore();
    return overrideRecord;
  }

  public startBackgroundJob(
    mode: 'sample' | 'review' | 'all' | 'validate',
    forceRetry = false,
    sampleSize = 25
  ): HomItunesJobState {
    this.ensureLoaded();
    if (this.job.running) return { ...this.job };

    if (mode === 'validate') {
      const eligible = Array.from(this.matches.values()).filter(
        (r) => r.status === 'MATCHED_WITH_PREVIEW' && Boolean(r.previewUrl)
      );
      const targetCount = forceRetry ? eligible.length : Math.min(eligible.length, sampleSize);
      this.stopRequested = false;
      this.job = {
        running: true,
        pausedForRateLimit: false,
        mode: 'validate',
        startedAt: new Date().toISOString(),
        finishedAt: null,
        totalQueued: targetCount,
        processedInRun: 0,
        lastSongId: null,
        lastHttpStatus: null,
        backoffUntil: null,
        consecutiveRateLimits: 0,
        lastMessage: `Validando técnicamente ${targetCount} previewUrl...`,
        requestsThisMinute: this.requestTimestamps.filter((t) => Date.now() - t < 60_000).length,
      };
      this.jobPromise = (async () => {
        try {
          const result = await this.validatePreviewBatch({
            sampleSize,
            validateAll: forceRetry,
            onProgress: (done, total, rec) => {
              this.job.processedInRun = done;
              this.job.totalQueued = total;
              this.job.lastSongId = rec.songId;
              this.job.lastHttpStatus = rec.previewValidation?.httpStatus ?? null;
              this.job.lastMessage = `Validada ${done}/${total}: ${rec.catalogArtist} — ${rec.catalogTitle} (${rec.previewValidation?.status ?? '-'})`;
            },
          });
          this.job.lastMessage = this.stopRequested
            ? `Validación detenida (${result.tested} probadas, ${result.validatedOk} OK, ${result.playbackErrors} con error).`
            : `Validación finalizada: ${result.validatedOk}/${result.tested} OK, ${result.playbackErrors} errores.`;
        } finally {
          this.job.running = false;
          this.job.finishedAt = new Date().toISOString();
          this.jobPromise = null;
        }
      })();
      return { ...this.job };
    }

    const targets =
      mode === 'sample'
        ? selectSample20Songs(HOM_METADATA_CATALOG)
        : mode === 'review'
        ? HOM_METADATA_CATALOG.filter((song) => {
            const ex = this.matches.get(song.id);
            if (!ex) return false;
            if (ex.reviewStatus === 'MANUAL_OVERRIDE') return false;
            return ex.status === 'NO_MATCH' || ex.reviewStatus === 'AMBIGUOUS' || Boolean(ex.lastError);
          })
        : HOM_METADATA_CATALOG.filter((song) => {
            if (forceRetry) {
              const ex = this.matches.get(song.id);
              return !ex || ex.reviewStatus !== 'MANUAL_OVERRIDE';
            }
            const ex = this.matches.get(song.id);
            return !ex || Boolean(ex.lastError);
          });

    this.stopRequested = false;
    this.job = {
      running: true,
      pausedForRateLimit: false,
      mode,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      totalQueued: targets.length,
      processedInRun: 0,
      lastSongId: null,
      lastHttpStatus: null,
      backoffUntil: null,
      consecutiveRateLimits: 0,
      lastMessage:
        mode === 'review'
          ? `Revisando ${targets.length} canciones sin match / ambiguas con múltiples estrategias...`
          : `Procesando ${targets.length} canciones (${mode === 'sample' ? 'muestra de 20' : 'catálogo completo'})...`,
      requestsThisMinute: this.requestTimestamps.filter((t) => Date.now() - t < 60_000).length,
    };

    this.jobPromise = (async () => {
      try {
        for (const song of targets) {
          if (this.stopRequested) {
            this.job.lastMessage = `Detenido por desarrollador (${this.job.processedInRun}/${this.job.totalQueued}). Progreso guardado.`;
            break;
          }
          try {
            this.job.lastSongId = song.id;
            if (mode === 'review') {
              await this.resolveSongWithStrategies(song.id, forceRetry);
            } else if (mode === 'all') {
              const rec = await this.resolveSongWithStrategies(song.id, forceRetry);
              if (rec && rec.status === 'MATCHED_WITH_PREVIEW' && rec.previewUrl) {
                const v = await validatePreviewUrl(rec.previewUrl);
                this.matches.set(song.id, {
                  ...rec,
                  previewValidation: v,
                  authorizedForTriviaPlayback: false,
                });
                this.saveStore();
              }
            } else {
              await this.matchSingleSong(song.id, true);
            }
            this.job.processedInRun += 1;
            this.job.consecutiveRateLimits = 0;
            this.job.pausedForRateLimit = false;
            this.job.backoffUntil = null;
            this.job.lastMessage = `${mode === 'review' ? 'Revisada' : 'Emparejado'} ${this.job.processedInRun}/${this.job.totalQueued}: ${song.artist} — ${song.title}`;
          } catch (err: any) {
            const is429 = err?.httpStatus === 429;
            if (is429) {
              this.job.consecutiveRateLimits += 1;
              if (this.job.consecutiveRateLimits >= 3) {
                this.job.pausedForRateLimit = true;
                this.job.lastMessage = 'Pausado por múltiples respuestas HTTP 429 de Apple. Reanuda más tarde.';
                break;
              }
              const backoffSec = Math.min(60, 15 * 2 ** (this.job.consecutiveRateLimits - 1));
              this.job.pausedForRateLimit = true;
              this.job.backoffUntil = new Date(Date.now() + backoffSec * 1000).toISOString();
              this.job.lastMessage = `HTTP 429 recibido; esperando ${backoffSec}s antes de reintentar...`;
              await new Promise((resolve) => setTimeout(resolve, backoffSec * 1000));
              this.job.pausedForRateLimit = false;
              this.job.backoffUntil = null;
            } else {
              this.job.lastMessage = `Error temporal en ${song.title}: continuando con la siguiente.`;
            }
          }
        }
        if (!this.stopRequested && !this.job.pausedForRateLimit) {
          this.job.lastMessage = `Trabajo finalizado (${this.job.processedInRun}/${this.job.totalQueued}).`;
        }
      } finally {
        this.job.running = false;
        this.job.finishedAt = new Date().toISOString();
        this.jobPromise = null;
      }
    })();

    return { ...this.job };
  }

  public stopBackgroundJob(): HomItunesJobState {
    this.stopRequested = true;
    this.job.lastMessage = 'Deteniendo tras la solicitud actual...';
    return { ...this.job };
  }

  public getAllRecords(filter?: string, search?: string): HomItunesMatchRecord[] {
    this.ensureLoaded();
    let list = Array.from(this.matches.values());

    if (filter && filter !== 'ALL') {
      list = list.filter((rec) => {
        if (filter === 'WITH_PREVIEW') return rec.status === 'MATCHED_WITH_PREVIEW';
        if (filter === 'NO_PREVIEW') return rec.status === 'MATCHED_NO_PREVIEW';
        if (filter === 'UNMATCHED') return rec.status === 'NO_MATCH';
        if (filter === 'AMBIGUOUS') return rec.reviewStatus === 'AMBIGUOUS';
        if (filter === 'MANUAL') return rec.reviewStatus === 'MANUAL_OVERRIDE';
        if (filter === 'VALIDATED_OK') return rec.previewValidation?.status === 'VALIDATED_OK';
        if (filter === 'PREVIEW_ERROR') return rec.previewValidation?.status === 'PLAYBACK_ERROR';
        if (filter === 'BROWSER_TESTED') return Boolean(rec.browserPlaybackTest && rec.browserPlaybackTest.status !== 'NOT_TESTED');
        if (filter === 'BROWSER_ERROR') return rec.browserPlaybackTest?.status === 'ERROR' || rec.browserPlaybackTest?.status === 'UNSUPPORTED';
        return true;
      });
    }

    if (search && search.trim()) {
      const q = normalizeMusicText(search);
      list = list.filter(
        (rec) =>
          normalizeMusicText(rec.catalogTitle).includes(q) ||
          normalizeMusicText(rec.catalogArtist).includes(q) ||
          normalizeMusicText(rec.matchedTrackName || '').includes(q)
      );
    }

    return list.sort((a, b) => a.catalogArtist.localeCompare(b.catalogArtist));
  }

  public getDiagnosticsSummary(): HomItunesDiagnosticsSummary {
    this.ensureLoaded();
    const total = HOM_METADATA_CATALOG.length;

    const byDecade: HomItunesDiagnosticsSummary['byDecade'] = {
      '1980s': { total: 0, checked: 0, matchedWithPreview: 0, matchedWithoutPreview: 0, unmatched: 0, ambiguous: 0 },
      '1990s': { total: 0, checked: 0, matchedWithPreview: 0, matchedWithoutPreview: 0, unmatched: 0, ambiguous: 0 },
      '2000s': { total: 0, checked: 0, matchedWithPreview: 0, matchedWithoutPreview: 0, unmatched: 0, ambiguous: 0 },
      '2010s': { total: 0, checked: 0, matchedWithPreview: 0, matchedWithoutPreview: 0, unmatched: 0, ambiguous: 0 },
      '2020s': { total: 0, checked: 0, matchedWithPreview: 0, matchedWithoutPreview: 0, unmatched: 0, ambiguous: 0 },
    };

    for (const song of HOM_METADATA_CATALOG) {
      byDecade[song.decade].total += 1;
    }

    let checkedCount = 0;
    let matchedWithPreviewCount = 0;
    let matchedWithoutPreviewCount = 0;
    let validatedPreviewCount = 0;
    let previewErrorCount = 0;
    let previewNotTestedCount = 0;
    let browserPlaybackTestedCount = 0;
    let browserPlaybackSupportedCount = 0;
    let browserPlaybackErrorCount = 0;
    let unmatchedCount = 0;
    let ambiguousCount = 0;
    let manualOverrideCount = 0;
    let reissueDetectedCount = 0;
    let confSum = 0;
    let confCount = 0;

    for (const rec of this.matches.values()) {
      checkedCount += 1;
      const d = byDecade[rec.catalogDecade];
      d.checked += 1;
      if (rec.status === 'MATCHED_WITH_PREVIEW') {
        matchedWithPreviewCount += 1;
        d.matchedWithPreview += 1;
        confSum += rec.confidence;
        confCount += 1;
        if (rec.previewValidation?.status === 'VALIDATED_OK') {
          validatedPreviewCount += 1;
        } else if (rec.previewValidation?.status === 'PLAYBACK_ERROR') {
          previewErrorCount += 1;
        } else {
          previewNotTestedCount += 1;
        }
        const bp = rec.browserPlaybackTest?.status;
        if (bp && bp !== 'NOT_TESTED') {
          browserPlaybackTestedCount += 1;
          if (bp === 'SUPPORTED') browserPlaybackSupportedCount += 1;
          else browserPlaybackErrorCount += 1;
        }
      } else if (rec.status === 'MATCHED_NO_PREVIEW') {
        matchedWithoutPreviewCount += 1;
        d.matchedWithoutPreview += 1;
        confSum += rec.confidence;
        confCount += 1;
      } else {
        unmatchedCount += 1;
        d.unmatched += 1;
      }
      if (rec.reviewStatus === 'AMBIGUOUS') {
        ambiguousCount += 1;
        d.ambiguous += 1;
      }
      if (rec.reviewStatus === 'MANUAL_OVERRIDE') {
        manualOverrideCount += 1;
      }
      if (rec.reissueDetected) {
        reissueDetectedCount += 1;
      }
    }

    const matchedCount = matchedWithPreviewCount + matchedWithoutPreviewCount;
    const matchRatePct = checkedCount > 0 ? Math.round((matchedCount / checkedCount) * 1000) / 10 : 0;
    const previewRateOfCatalogPct = total > 0 ? Math.round((matchedWithPreviewCount / total) * 1000) / 10 : 0;
    const previewRateOfMatchedPct =
      matchedCount > 0 ? Math.round((matchedWithPreviewCount / matchedCount) * 1000) / 10 : 0;
    const avgConfidence = confCount > 0 ? Math.round((confSum / confCount) * 10) / 10 : 0;

    return {
      totalCatalogSongs: total,
      checkedCount,
      pendingCount: Math.max(0, total - checkedCount),
      matchedCount,
      matchedWithPreviewCount,
      matchedWithoutPreviewCount,
      validatedPreviewCount,
      previewErrorCount,
      previewNotTestedCount,
      browserPlaybackTestedCount,
      browserPlaybackSupportedCount,
      browserPlaybackErrorCount,
      unmatchedCount,
      ambiguousCount,
      manualOverrideCount,
      reissueDetectedCount,
      matchRatePct,
      previewRateOfCatalogPct,
      previewRateOfMatchedPct,
      avgConfidence,
      authorizedForGameplayCount: 0,
      licensingDisclaimer:
        'Las previewUrl de Apple iTunes Search API se rastrean únicamente como metadatos técnicos de disponibilidad. NO están habilitadas ni autorizadas como audio reproducible en partidas de HIT O MISS.',
      byDecade,
      job: { ...this.job },
      updatedAt: this.updatedAt,
    };
  }
}

export const hitOMissItunesMatcher = new HitOMissItunesMatcher();
