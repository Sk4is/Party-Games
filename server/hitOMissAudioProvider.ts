import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import {
  HOM_EXCERPT_MAX_SECONDS,
  HomArtworkRef,
  HomAudioCatalogStatus,
  HomDecadeId,
  HomSongMetadata,
} from '../src/types/hitOMiss';
import {
  HOM_METADATA_BY_ID,
  HOM_METADATA_CATALOG,
  countSongsByDecade,
} from '../src/data/hitOMiss/catalog';

export interface ResolvedAuthorizedAudio {
  songId: string;
  kind: 'remote' | 'local';
  sourceLabel: string;
  licenseNote: string;
  licenseUrl?: string | null;
  remoteUrl?: string;
  localFilePath?: string;
  mimeType: string;
  artworkUrl?: string | null;
  excerptStartSec: number;
  excerptEndSec: number;
}

/**
 * Provider-independent contract for authorized gameplay audio sources.
 * Any future licensed streaming catalog, CDN manifest, or Creative Commons API
 * can be registered here without rewriting HIT O MISS gameplay logic.
 *
 * NOTE: Diagnostic iTunes Search API previews are intentionally NOT registered
 * here unless explicit gameplay licensing permission is granted.
 */
export interface HomAuthorizedAudioSourceAdapter {
  readonly id: 'local' | 'manifest' | 'jamendo' | string;
  readonly label: string;
  load(): Promise<{
    tracks: ResolvedAuthorizedAudio[];
    extraSongs?: HomSongMetadata[];
  }>;
}

interface RoundAudioTokenRecord {
  token: string;
  songId: string;
  roomCode: string;
  roundId: string;
  expiresAt: number;
}

const ALLOWED_LOCAL_EXTS: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
};

const SAFE_SONG_ID_RE = /^[a-z0-9-]+$/i;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // IPv4 private / loopback / link-local ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a >= 224) return true;
  }
  // Block bracketed IPv6 private/link-local
  if (lower.startsWith('[fc') || lower.startsWith('[fd') || lower.startsWith('[fe80')) {
    return true;
  }
  return false;
}

function getAllowedAudioHosts(): Set<string> | null {
  const raw = process.env.HITOMISS_AUDIO_ALLOWED_HOSTS?.trim();
  if (!raw) return null;
  const hosts = raw
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return hosts.length > 0 ? new Set(hosts) : null;
}

function validateSafeHttpsUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    const allowlist = getAllowedAudioHosts();
    if (allowlist) {
      const host = parsed.hostname.toLowerCase();
      const permitted =
        allowlist.has(host) ||
        Array.from(allowlist).some((allowed) => host.endsWith(`.${allowed}`));
      if (!permitted) return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function clampExcerptWindow(
  rawStart: number | undefined,
  rawEnd: number | undefined,
  fallbackStart: number
): { start: number; end: number } {
  const start =
    typeof rawStart === 'number' && Number.isFinite(rawStart) && rawStart >= 0
      ? Math.round(rawStart * 10) / 10
      : fallbackStart;
  const candidateEnd =
    typeof rawEnd === 'number' && Number.isFinite(rawEnd) && rawEnd > start
      ? Math.round(rawEnd * 10) / 10
      : start + HOM_EXCERPT_MAX_SECONDS;
  const end = Math.min(start + HOM_EXCERPT_MAX_SECONDS, candidateEnd);
  return { start, end };
}

/**
 * Server-side authorized audio provider for HIT O MISS.
 *
 * Strictly separates the 600-song commercial metadata catalog from verified playable audio.
 * Does NOT scrape YouTube, download unauthorized MP3s, expose API keys, or
 * fabricate playable URLs. Supports:
 * 1. HITOMISS_LOCAL_AUDIO_DIR: operator-licensed local audio files (<songId>.<ext>)
 * 2. HITOMISS_AUDIO_MANIFEST_URL: authorized HTTPS JSON manifest mapping songId -> audio URL
 * 3. JAMENDO_CLIENT_ID: optional Jamendo Creative Commons API integration (indie catalog)
 */
export class HitOMissAudioProvider {
  private adapters: HomAuthorizedAudioSourceAdapter[] = [];
  private resolvedBySongId = new Map<string, ResolvedAuthorizedAudio>();
  private jamendoSongs: HomSongMetadata[] = [];
  private activeSourceIds: string[] = [];
  private tokens = new Map<string, RoundAudioTokenRecord>();
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private providerName = 'Sin proveedor de audio autorizado';
  private providerMode: HomAudioCatalogStatus['providerMode'] = 'unconfigured';
  private licensingNote =
    `El catálogo comercial de metadatos incluye ${HOM_METADATA_CATALOG.length} canciones reales (1980–2026), actualmente sin audio autorizado configurado. Para reproducir audio legalmente, configura HITOMISS_AUDIO_MANIFEST_URL, HITOMISS_LOCAL_AUDIO_DIR o JAMENDO_CLIENT_ID en el servidor.`;

  /**
   * Registers an additional authorized audio source adapter without modifying gameplay code.
   * Call before initialize(), or call reload() after registering.
   */
  public registerAdapter(adapter: HomAuthorizedAudioSourceAdapter): void {
    this.adapters = this.adapters.filter((a) => a.id !== adapter.id);
    this.adapters.push(adapter);
  }

  public hasAuthorizedAudio(songId: string): boolean {
    return this.resolvedBySongId.has(songId);
  }

  public getActiveSourceIds(): string[] {
    return [...this.activeSourceIds];
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.loadConfiguredSources().finally(() => {
      this.initialized = true;
      this.initPromise = null;
    });
    return this.initPromise;
  }

  /** Reloads all configured & registered adapters cleanly (useful after registering a test/licensed adapter). */
  public async reload(): Promise<void> {
    this.resolvedBySongId.clear();
    this.jamendoSongs = [];
    this.activeSourceIds = [];
    this.initialized = false;
    this.initPromise = null;
    await this.initialize();
  }

  private async loadConfiguredSources(): Promise<void> {
    const activeSources: string[] = [];
    const activeLabels: string[] = [];

    // 1. Operator-licensed local directory
    const localDirEnv = process.env.HITOMISS_LOCAL_AUDIO_DIR?.trim();
    if (localDirEnv) {
      const localCount = this.scanLocalAuthorizedDirectory(localDirEnv);
      if (localCount > 0) {
        activeSources.push('local');
        activeLabels.push('Biblioteca local licenciada');
      }
    }

    // 2. Licensed HTTPS manifest JSON
    const manifestUrlEnv = process.env.HITOMISS_AUDIO_MANIFEST_URL?.trim();
    if (manifestUrlEnv) {
      const manifestCount = await this.loadRemoteManifest(manifestUrlEnv);
      if (manifestCount > 0) {
        activeSources.push('manifest');
        activeLabels.push('Manifiesto HTTPS autorizado');
      }
    }

    // 3. Optional Jamendo Creative Commons API (strictly server-side key)
    const jamendoClientId = process.env.JAMENDO_CLIENT_ID?.trim();
    if (jamendoClientId) {
      const jamendoCount = await this.loadJamendoTracks(jamendoClientId);
      if (jamendoCount > 0) {
        activeSources.push('jamendo');
        activeLabels.push('Jamendo (Creative Commons)');
      }
    }

    // 4. Plug-in authorized adapters registered via registerAdapter(...)
    for (const adapter of this.adapters) {
      try {
        const res = await adapter.load();
        let added = 0;
        if (Array.isArray(res.extraSongs)) {
          for (const extra of res.extraSongs) {
            if (extra?.id && !this.jamendoSongs.some((s) => s.id === extra.id)) {
              this.jamendoSongs.push({
                ...extra,
                playbackAvailability: 'VERIFIED_PLAYABLE',
              });
            }
          }
        }
        for (const track of res.tracks) {
          if (!track?.songId || !SAFE_SONG_ID_RE.test(track.songId)) continue;
          const isKnownCatalog = HOM_METADATA_BY_ID.has(track.songId);
          const isExtraSong = this.jamendoSongs.some((s) => s.id === track.songId);
          if (!isKnownCatalog && !isExtraSong) continue;
          if (track.kind === 'remote' && (!track.remoteUrl || !validateSafeHttpsUrl(track.remoteUrl))) {
            continue;
          }
          if (track.kind === 'local' && !track.localFilePath) continue;
          this.resolvedBySongId.set(track.songId, track);
          added += 1;
        }
        if (added > 0) {
          activeSources.push(adapter.id);
          activeLabels.push(adapter.label);
        }
      } catch {
        // Ignore broken optional adapter without crashing the game server
      }
    }

    this.activeSourceIds = activeSources;

    if (activeSources.length === 0) {
      this.providerMode = 'unconfigured';
      this.providerName = 'Sin proveedor de audio autorizado';
      this.licensingNote =
        'No hay ningún proveedor de audio autorizado configurado en este entorno (0 pistas reproducibles verificadas). Las previews de diagnóstico de iTunes no están habilitadas para partidas. Puedes configurar HITOMISS_AUDIO_MANIFEST_URL, HITOMISS_LOCAL_AUDIO_DIR o JAMENDO_CLIENT_ID en el servidor, o usar el Modo Demostración sin audio.';
    } else if (activeSources.length === 1) {
      const only = activeSources[0];
      this.providerMode =
        only === 'local' || only === 'manifest' || only === 'jamendo' ? only : 'hybrid';
      this.providerName = activeLabels[0];
      this.licensingNote =
        only === 'jamendo'
          ? 'Pistas independientes reproducidas mediante Jamendo API bajo licencia Creative Commons (sin éxitos comerciales de grandes discográficas).'
          : 'Solo se seleccionan pistas con fuente de audio autorizada verificada por el servidor.';
    } else {
      this.providerMode = 'hybrid';
      this.providerName = `Proveedores autorizados (${activeSources.join(' + ')})`;
      this.licensingNote =
        'Solo se seleccionan pistas con fuente de audio autorizada verificada por el servidor.';
    }
  }

  private scanLocalAuthorizedDirectory(rawDir: string): number {
    const resolvedDir = path.resolve(rawDir);
    if (!fs.existsSync(resolvedDir)) return 0;
    const stats = fs.statSync(resolvedDir);
    if (!stats.isDirectory()) return 0;

    const dirWithSep = resolvedDir.endsWith(path.sep)
      ? resolvedDir
      : `${resolvedDir}${path.sep}`;

    let loaded = 0;
    try {
      const entries = fs.readdirSync(resolvedDir);
      for (const entry of entries) {
        const ext = path.extname(entry).toLowerCase();
        const mimeType = ALLOWED_LOCAL_EXTS[ext];
        if (!mimeType) continue;
        const songId = path.basename(entry, ext);
        if (!SAFE_SONG_ID_RE.test(songId)) continue;
        const meta = HOM_METADATA_BY_ID.get(songId);
        if (!meta) continue;
        const fullPath = path.resolve(resolvedDir, entry);
        if (!fullPath.startsWith(dirWithSep)) continue;
        const fileStats = fs.statSync(fullPath);
        if (!fileStats.isFile() || fileStats.size === 0) continue;

        this.resolvedBySongId.set(songId, {
          songId,
          kind: 'local',
          sourceLabel: 'local-licensed',
          licenseNote: 'Archivo local autorizado configurado por el operador.',
          localFilePath: fullPath,
          mimeType,
          artworkUrl: null,
          excerptStartSec: meta.excerptStartSec,
          excerptEndSec: meta.excerptEndSec,
        });
        loaded += 1;
      }
    } catch {
      return loaded;
    }
    return loaded;
  }

  private async loadRemoteManifest(rawUrl: string): Promise<number> {
    const safeUrl = validateSafeHttpsUrl(rawUrl);
    if (!safeUrl) {
      console.warn('[HitOMissAudio] HITOMISS_AUDIO_MANIFEST_URL rechazado (debe ser HTTPS válido y no privado).');
      return 0;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(safeUrl, { signal: controller.signal });
      if (!response.ok) return 0;
      const payload = (await response.json()) as Record<string, any>;
      const entries = Array.isArray(payload?.tracks) ? payload.tracks : Array.isArray(payload) ? payload : [];

      let loaded = 0;
      for (const entry of entries) {
        const songId = typeof entry?.songId === 'string' ? entry.songId.trim() : '';
        if (!songId || !SAFE_SONG_ID_RE.test(songId)) continue;
        const meta = HOM_METADATA_BY_ID.get(songId);
        if (!meta) continue;
        const audioUrl = validateSafeHttpsUrl(String(entry?.audioUrl || ''));
        if (!audioUrl) continue;
        const artworkUrl = entry?.artworkUrl ? validateSafeHttpsUrl(String(entry.artworkUrl)) : null;
        const { start, end } = clampExcerptWindow(
          entry?.excerptStartSec,
          entry?.excerptEndSec,
          meta.excerptStartSec
        );
        const mimeType =
          typeof entry?.mimeType === 'string' && entry.mimeType.startsWith('audio/')
            ? entry.mimeType
            : 'audio/mpeg';

        this.resolvedBySongId.set(songId, {
          songId,
          kind: 'remote',
          sourceLabel:
            typeof entry?.sourceLabel === 'string' && entry.sourceLabel.trim()
              ? entry.sourceLabel.trim().slice(0, 64)
              : 'authorized-manifest',
          licenseNote:
            typeof entry?.licenseNote === 'string' && entry.licenseNote.trim()
              ? entry.licenseNote.trim().slice(0, 160)
              : 'Fuente autorizada definida en manifiesto.',
          remoteUrl: audioUrl,
          mimeType,
          artworkUrl,
          excerptStartSec: start,
          excerptEndSec: end,
        });
        loaded += 1;
      }
      return loaded;
    } catch {
      return 0;
    } finally {
      clearTimeout(timer);
    }
  }

  private async loadJamendoTracks(clientId: string): Promise<number> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const apiUrl = new URL('https://api.jamendo.com/v3.0/tracks/');
      apiUrl.searchParams.set('client_id', clientId);
      apiUrl.searchParams.set('format', 'json');
      apiUrl.searchParams.set('limit', '60');
      apiUrl.searchParams.set('audioformat', 'mp31');
      apiUrl.searchParams.set('include', 'musicinfo licenses');
      apiUrl.searchParams.set('order', 'popularity_total');

      const response = await fetch(apiUrl.toString(), { signal: controller.signal });
      if (!response.ok) return 0;
      const payload = (await response.json()) as { results?: Array<Record<string, any>> };
      const results = Array.isArray(payload?.results) ? payload.results : [];

      let loaded = 0;
      for (const track of results) {
        const audioUrl = validateSafeHttpsUrl(String(track?.audio || ''));
        const title = typeof track?.name === 'string' ? track.name.trim() : '';
        const artist = typeof track?.artist_name === 'string' ? track.artist_name.trim() : '';
        const rawId = String(track?.id || '').replace(/[^a-z0-9]/gi, '');
        if (!audioUrl || !title || !artist || !rawId) continue;

        const yearRaw = typeof track?.releasedate === 'string' ? Number(track.releasedate.slice(0, 4)) : 2020;
        const year = Number.isFinite(yearRaw) && yearRaw >= 1980 && yearRaw <= 2026 ? yearRaw : 2020;
        const decade: HomDecadeId =
          year < 1990
            ? '1980s'
            : year < 2000
            ? '1990s'
            : year < 2010
            ? '2000s'
            : year < 2020
            ? '2010s'
            : '2020s';

        const songId = `hom-jamendo-${rawId}`;
        const artworkUrl = track?.album_image ? validateSafeHttpsUrl(String(track.album_image)) : null;
        const duration = typeof track?.duration === 'number' && track.duration > 30 ? track.duration : 60;
        const start = Math.min(25, Math.max(8, Math.floor(duration * 0.25)));
        const end = start + HOM_EXCERPT_MAX_SECONDS;

        const song: HomSongMetadata = {
          id: songId,
          title,
          artist,
          featuredArtists: [],
          year,
          decade,
          genre: String(track?.musicinfo?.tags?.genres?.[0] || 'Indie').slice(0, 32),
          country: 'CC',
          titleAliases: [],
          artistAliases: [],
          artwork: {
            url: artworkUrl,
            source: artworkUrl ? 'provider_authorized' : 'generated_cover',
            accentFrom: '#3b0764',
            accentTo: '#06b6d4',
            motif: title.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'CC',
          },
          playbackSource: 'jamendo-cc',
          playbackAvailability: 'VERIFIED_PLAYABLE',
          excerptStartSec: start,
          excerptEndSec: end,
          albumRef: typeof track?.album_name === 'string' ? track.album_name : undefined,
        };

        const rawLicenseUrl = typeof track?.license_ccurl === 'string' ? track.license_ccurl.trim() : '';
        const licenseUrl =
          rawLicenseUrl.startsWith('https://creativecommons.org/') ||
          rawLicenseUrl.startsWith('http://creativecommons.org/')
            ? rawLicenseUrl.replace(/^http:\/\//, 'https://')
            : null;
        // Skip tracks without a verified Creative Commons license URL
        if (!licenseUrl) continue;

        const ccMatch = /\/licenses\/([^/]+)\/([\d.]+)/i.exec(licenseUrl);
        const licenseLabel = ccMatch
          ? `CC ${ccMatch[1].toUpperCase()} ${ccMatch[2]}`
          : 'Creative Commons';

        this.jamendoSongs.push(song);
        this.resolvedBySongId.set(songId, {
          songId,
          kind: 'remote',
          sourceLabel: 'jamendo-cc',
          licenseNote: licenseLabel,
          licenseUrl,
          remoteUrl: audioUrl,
          mimeType: 'audio/mpeg',
          artworkUrl,
          excerptStartSec: start,
          excerptEndSec: end,
        });
        loaded += 1;
      }
      return loaded;
    } catch {
      return 0;
    } finally {
      clearTimeout(timer);
    }
  }

  public getLicenseMeta(songId: string): { licenseLabel: string; attributionUrl: string | null } | null {
    const resolved = this.resolvedBySongId.get(songId);
    if (!resolved) return null;
    return {
      licenseLabel: resolved.licenseNote,
      attributionUrl: resolved.licenseUrl ?? null,
    };
  }

  public getCommercialMetadataCatalog(): HomSongMetadata[] {
    return HOM_METADATA_CATALOG.map((song) => {
      const resolved = this.resolvedBySongId.get(song.id);
      if (!resolved) return song;
      const artwork: HomArtworkRef = resolved.artworkUrl
        ? { ...song.artwork, url: resolved.artworkUrl, source: 'provider_authorized' }
        : song.artwork;
      return {
        ...song,
        artwork,
        playbackSource: resolved.sourceLabel,
        playbackAvailability: 'VERIFIED_PLAYABLE',
        excerptStartSec: resolved.excerptStartSec,
        excerptEndSec: resolved.excerptEndSec,
      };
    });
  }

  public getFullMetadataCatalog(): HomSongMetadata[] {
    return [...this.getCommercialMetadataCatalog(), ...this.jamendoSongs];
  }

  public getPlayableSongs(): HomSongMetadata[] {
    return this.getFullMetadataCatalog().filter(
      (song) => song.playbackAvailability === 'VERIFIED_PLAYABLE' && this.resolvedBySongId.has(song.id)
    );
  }

  public getCatalogStatus(): HomAudioCatalogStatus {
    const commercialAll = this.getCommercialMetadataCatalog();
    const commercialPlayable = commercialAll.filter(
      (song) => song.playbackAvailability === 'VERIFIED_PLAYABLE' && this.resolvedBySongId.has(song.id)
    );
    const playable = [...commercialPlayable, ...this.jamendoSongs];
    return {
      totalMetadataSongs: commercialAll.length,
      playableSongsCount: playable.length,
      commercialMetadataSongsCount: commercialAll.length,
      commercialPlayableCount: commercialPlayable.length,
      freePlayableCatalogCount: this.jamendoSongs.length,
      unavailableSongsCount: Math.max(0, commercialAll.length - commercialPlayable.length),
      byDecadeMetadata: countSongsByDecade(commercialAll),
      byDecadePlayable: countSongsByDecade(playable),
      providerName: this.providerName,
      providerMode: this.providerMode,
      hasAuthorizedAudio: playable.length > 0,
      licensingNote: this.licensingNote,
    };
  }

  /**
   * Issues an opaque round-scoped streaming token so clients never see the
   * song's title, artist, or upstream URL before the official reveal.
   */
  public issueRoundAudioToken(roomCode: string, roundId: string, songId: string): string | null {
    const resolved = this.resolvedBySongId.get(songId);
    if (!resolved) return null;

    this.pruneExpiredTokens();
    const token = crypto.randomBytes(20).toString('hex');
    this.tokens.set(token, {
      token,
      songId,
      roomCode: roomCode.toUpperCase(),
      roundId,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    return token;
  }

  public revokeRoomTokens(roomCode: string): void {
    const upper = roomCode.toUpperCase();
    for (const [token, rec] of this.tokens.entries()) {
      if (rec.roomCode === upper) {
        this.tokens.delete(token);
      }
    }
  }

  private pruneExpiredTokens(): void {
    const now = Date.now();
    for (const [token, rec] of this.tokens.entries()) {
      if (rec.expiresAt <= now) {
        this.tokens.delete(token);
      }
    }
  }

  /**
   * Express handler for GET /api/hit-o-miss/audio/:token
   * Streams authorized local files or proxies authorized remote HTTPS audio
   * with strict range/type headers and zero title/artist leakage.
   */
  public async handleAudioStreamRequest(req: Request, res: Response): Promise<void> {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{40}$/i.test(token)) {
      res.status(404).json({ error: 'Audio token invalid' });
      return;
    }

    this.pruneExpiredTokens();
    const record = this.tokens.get(token);
    if (!record) {
      res.status(404).json({ error: 'Audio token expired or not found' });
      return;
    }

    const resolved = this.resolvedBySongId.get(record.songId);
    if (!resolved) {
      res.status(404).json({ error: 'Authorized audio source unavailable' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (resolved.kind === 'local' && resolved.localFilePath) {
      const safePath = path.resolve(resolved.localFilePath);
      const localDir = process.env.HITOMISS_LOCAL_AUDIO_DIR?.trim();
      const baseDir = localDir ? path.resolve(localDir) : path.dirname(safePath);
      if (!safePath.startsWith(`${baseDir}${path.sep}`) || !fs.existsSync(safePath)) {
        res.status(404).end();
        return;
      }

      const stat = fs.statSync(safePath);
      const total = stat.size;
      const range = req.headers.range;
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');

      if (range) {
        const match = /bytes=(\d+)-(\d*)/.exec(range);
        if (!match) {
          res.status(416).end();
          return;
        }
        const start = Number(match[1]);
        const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
        if (start >= total || start > end) {
          res.status(416).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(safePath, { start, end }).pipe(res);
      } else {
        res.status(200);
        res.setHeader('Content-Length', String(total));
        fs.createReadStream(safePath).pipe(res);
      }
      return;
    }

    if (resolved.kind === 'remote' && resolved.remoteUrl) {
      const safeUrl = validateSafeHttpsUrl(resolved.remoteUrl);
      if (!safeUrl) {
        res.status(502).json({ error: 'Upstream host blocked by policy' });
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const upstreamHeaders: Record<string, string> = {};
        if (typeof req.headers.range === 'string') {
          upstreamHeaders.Range = req.headers.range;
        }
        const upstream = await fetch(safeUrl, {
          headers: upstreamHeaders,
          signal: controller.signal,
        });
        if (!upstream.ok && upstream.status !== 206) {
          res.status(502).json({ error: 'Upstream audio fetch failed' });
          return;
        }
        const contentType = upstream.headers.get('content-type') || resolved.mimeType;
        if (!contentType.startsWith('audio/') && !contentType.includes('octet-stream')) {
          res.status(502).json({ error: 'Invalid upstream audio MIME type' });
          return;
        }
        res.status(upstream.status);
        res.setHeader('Content-Type', resolved.mimeType);
        const contentLength = upstream.headers.get('content-length');
        if (contentLength) res.setHeader('Content-Length', contentLength);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) res.setHeader('Content-Range', contentRange);
        res.setHeader('Accept-Ranges', 'bytes');

        const buf = Buffer.from(await upstream.arrayBuffer());
        res.end(buf);
      } catch {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Audio proxy timeout or network failure' });
        }
      } finally {
        clearTimeout(timeout);
      }
      return;
    }

    res.status(404).end();
  }
}

export const hitOMissAudioProvider = new HitOMissAudioProvider();
