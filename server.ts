import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import spanishWordsRaw from 'an-array-of-spanish-words';
import { PinturilloServer } from './server/pinturilloGameServer';
import { PartyGameServer } from './server/partyGameServer';
import { PalabraSecretaServer } from './server/palabraSecretaGameServer';
import { CodigoRojoServer } from './server/codigoRojoGameServer';
import { CoartadaServer } from './server/coartadaGameServer';
import { EntreToposServer } from './server/entreToposGameServer';
import { CantinaServer } from './server/cantinaGameServer';
// Optional server modules absent in this workspace snapshot:
// fortunariumGameServer, laCriptaGameServer, cuantoTeAtrevesGameServer, unoSobraGameServer, elPrecioJustoGameServer
import { AdivinaComoPuedasServer } from './server/adivinaComoPuedasGameServer';
import { Top5ImposibleServer } from './server/top5ImposibleGameServer';
import { RarisimoServer } from './server/rarisimoGameServer';
import { HitOMissServer } from './server/hitOMissGameServer';
import { AltoElLapizServer } from './server/altoElLapizGameServer';
import { TrivialBattleServer } from './server/trivialBattleGameServer';
import { QueDiriasServer } from './server/queDiriasGameServer';
import { hitOMissAudioProvider } from './server/hitOMissAudioProvider';
import { hitOMissItunesMatcher } from './server/hitOMissItunesMatcher';
import { HOM_METADATA_BY_ID } from './src/data/hitOMiss/catalog';
import { roomRegistry } from './server/roomRegistry';
import {
  ALL_CRIPTA_CHARACTER_IDS,
  LA_CRIPTA_SCHEMA_VERSION,
} from './src/data/la-cripta/criptaCatalog';


dotenv.config();

// Load Spanish dictionary (636,598 authentic words)
let spanishDictionarySet: Set<string> | null = null;
try {
  const wordsList: string[] = (spanishWordsRaw as any).default || spanishWordsRaw;
  if (Array.isArray(wordsList)) {
    spanishDictionarySet = new Set(wordsList);
    console.log(`[Diccionario] Cargadas ${spanishDictionarySet.size} palabras españolas.`);
  }
} catch (e) {
  console.error('[Diccionario] Error cargando an-array-of-spanish-words:', e);
}

const app = express();
const portArgIdx = process.argv.indexOf('--port');
const portFromArg = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? Number(process.argv[portArgIdx + 1]) : null;
const PORT = portFromArg || Number(process.env.PORT) || 3000;

// ============================================================================
// CORS & ALLOWED ORIGINS CONFIGURATION (SPLIT RENDER DEPLOYMENT)
// Supports Frontend (Render Static Site) & Backend (Render Web Service) separation
// ============================================================================
const rawAllowedOrigins = [
  process.env.ALLOWED_ORIGINS,
  process.env.FRONTEND_URL,
  process.env.CLIENT_URL,
]
  .filter(Boolean)
  .join(',');

const customOrigins = rawAllowedOrigins
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const defaultAllowedOrigins = [
  'https://fam2play-web.onrender.com',
  'https://fam2play.onrender.com',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

const allowedOriginsSet = new Set([...defaultAllowedOrigins, ...customOrigins]);

function getRequestHost(headers: { host?: string; 'x-forwarded-host'?: string | string[] }): string {
  const fwd = headers['x-forwarded-host'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (raw) {
    return raw.split(',')[0].trim().toLowerCase();
  }
  return (headers.host || '').trim().toLowerCase();
}

function isOriginAllowed(origin: string | undefined, requestHost?: string): boolean {
  if (!origin) return true; // Server-to-server, curl, health checks, direct connections
  if (allowedOriginsSet.has(origin)) return true;
  if (allowedOriginsSet.has('*')) return true;

  try {
    const parsed = new URL(origin);
    const hostname = parsed.hostname.toLowerCase();
    const originHost = parsed.host.toLowerCase();

    // Always allow true same-origin requests on any published or custom domain
    if (requestHost && (originHost === requestHost || hostname === requestHost.split(':')[0])) {
      return true;
    }

    // Allow localhost and local loopback IPs on any port
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') {
      return true;
    }

    // Allow onrender.com subdomains for FAM2PLAY deployments
    if (hostname.endsWith('.onrender.com')) {
      return true;
    }

    // Allow Google Cloud / AI Studio preview & published origins
    if (
      hostname.endsWith('.googleusercontent.com') ||
      hostname.endsWith('.run.app') ||
      hostname.endsWith('.ai.studio')
    ) {
      return true;
    }
  } catch {
    // Malformed origin
  }

  return false;
}

// CORS middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin, getRequestHost(req.headers))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Requested-With, Accept, Origin'
    );
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

const defaultJsonParser = express.json();
const itunesImportJsonParser = express.json({ limit: '15mb' });
app.use((req, res, next) => {
  if (req.path === '/api/hit-o-miss/itunes/import') return next();
  return defaultJsonParser(req, res, next);
});

// Lazy-initialized Gemini client (only used as optional fallback for rare slang/modern words)
let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiClient;
}

function normalizeSimple(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics / accents
    .replace(/[^a-zñ]/g, ''); // keep only spanish alphabet
}

// Health check endpoints
app.get(['/health', '/api/health'], (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    dictionaryWordsCount: spanishDictionarySet?.size || 0,
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    laCriptaSchemaVersion: LA_CRIPTA_SCHEMA_VERSION,
    laCriptaCharactersCount: ALL_CRIPTA_CHARACTER_IDS.length,
    laCriptaCharacters: ALL_CRIPTA_CHARACTER_IDS,
  });
});


// Real Spanish Word & Sequence Validation Endpoint
app.post('/api/validate-word', async (req, res) => {
  try {
    const { word, sequence, usedWords = [] } = req.body;

    if (!word || typeof word !== 'string') {
      return res.status(400).json({
        valid: false,
        reason: 'Palabra no proporcionada',
        errorType: 'INVALID_INPUT',
      });
    }

    const trimmedWord = word.trim();
    const normWord = normalizeSimple(trimmedWord);
    const normSeq = sequence ? normalizeSimple(sequence) : '';

    // 1. Format check
    if (normWord.length < 2) {
      return res.json({
        valid: false,
        canonicalWord: trimmedWord,
        reason: 'Demasiado corta',
        errorType: 'TOO_SHORT',
      });
    }

    // 2. Sequence check (deterministic & instant)
    if (normSeq && !normWord.includes(normSeq)) {
      return res.json({
        valid: false,
        canonicalWord: trimmedWord,
        reason: `NO CONTIENE «${sequence.toUpperCase()}»`,
        errorType: 'NO_SEQUENCE',
      });
    }

    // 3. Duplicate check (case & accent insensitive)
    const isDuplicate = usedWords.some(
      (w: string) => normalizeSimple(w) === normWord
    );
    if (isDuplicate) {
      return res.json({
        valid: false,
        canonicalWord: trimmedWord,
        reason: 'YA SE HA DICHO',
        errorType: 'DUPLICATE',
        duplicate: true,
      });
    }

    // 4. Real Spanish Word Check in local dictionary (0.001 ms)
    if (spanishDictionarySet && spanishDictionarySet.has(normWord)) {
      return res.json({
        valid: true,
        canonicalWord: trimmedWord.toLowerCase(),
        reason: 'Palabra aceptada',
      });
    }

    // 5. Fallback: If not in dictionary, check if Gemini is available for colloquial/regional words
    // Fallback: Optional AI check for modern slang, neologisms or colloquial forms with 2.5s timeout
    const ai = getAIClient();
    if (ai) {
      try {
        const prompt = `Determina si la siguiente cadena es una PALABRA REAL Y EXISTENTE en español (sustantivo, verbo conjugado, adjetivo, jerga real o adverbio).
Cadena a evaluar: "${trimmedWord}".
No admitas nombres propios de personas, marcas ni cadenas aleatorias inventadas.
Devuelve JSON: { "isRealWord": boolean, "canonicalWord": string }`;

        const generatePromise = ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isRealWord: { type: Type.BOOLEAN },
                canonicalWord: { type: Type.STRING },
              },
              required: ['isRealWord', 'canonicalWord'],
            },
          },
        });

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('AI timeout')), 2500)
        );

        const response: any = await Promise.race([generatePromise, timeoutPromise]);

        if (response?.text) {
          const parsed = JSON.parse(response.text);
          if (parsed.isRealWord) {
            return res.json({
              valid: true,
              canonicalWord: parsed.canonicalWord || trimmedWord.toLowerCase(),
              reason: 'Palabra aceptada',
            });
          }
        }
      } catch (aiErr) {
        console.warn('Gemini fallback check error/timeout:', aiErr);
      }
    }

    // If not in 636k words dictionary and not approved by AI, reject
    return res.json({
      valid: false,
      canonicalWord: trimmedWord,
      reason: `«${trimmedWord.toUpperCase()}» no es una palabra válida`,
      errorType: 'NOT_A_WORD',
    });
  } catch (error) {
    console.error('Error in /api/validate-word:', error);
    return res.status(500).json({
      valid: false,
      reason: 'Error al validar la palabra',
    });
  }
});

// Game servers instances (single source of truth for rooms)
let pinturilloServer: PinturilloServer;
let partyGameServer: PartyGameServer;
let palabraSecretaServer: PalabraSecretaServer;
let codigoRojoServer: CodigoRojoServer;
let coartadaServer: CoartadaServer;
let entreToposServer: EntreToposServer;
let cantinaServer: CantinaServer;
let fortunariumServer: any = null;
let laCriptaServer: any = null;
let cuantoTeAtrevesServer: any = null;
let unoSobraServer: any = null;
let elPrecioJustoServer: any = null;
let adivinaComoPuedasServer: AdivinaComoPuedasServer;
let top5ImposibleServer: Top5ImposibleServer;
let rarisimoServer: RarisimoServer;
let hitOMissServer: HitOMissServer;
let altoElLapizServer: AltoElLapizServer;
let trivialBattleServer: TrivialBattleServer;
let queDiriasServer: QueDiriasServer;

// HIT O MISS catalog transparency & opaque-token authorized audio stream endpoints
app.get('/api/hit-o-miss/status', async (_req, res) => {
  await hitOMissAudioProvider.initialize();
  res.json(hitOMissAudioProvider.getCatalogStatus());
});

app.get('/api/hit-o-miss/audio/:token', async (req, res) => {
  await hitOMissAudioProvider.handleAudioStreamRequest(req, res);
});

// HIT O MISS developer-only Apple iTunes Search API matching diagnostics (NOT enabled for trivia playback)
app.get('/api/hit-o-miss/itunes/diagnostics', (req, res) => {
  const filter = typeof req.query.filter === 'string' ? req.query.filter : 'ALL';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const summary = hitOMissItunesMatcher.getDiagnosticsSummary();
  const authStatus = hitOMissItunesMatcher.getAuthStatus();
  const persistenceStatus = hitOMissItunesMatcher.getPersistenceStatus();
  const records = hitOMissItunesMatcher.getAllRecords(filter, search).slice(0, 600);
  res.json({ summary, records, authStatus, persistenceStatus });
});

app.get('/api/hit-o-miss/itunes/persistence-status', (_req, res) => {
  res.json({ persistenceStatus: hitOMissItunesMatcher.getPersistenceStatus() });
});

app.get('/api/hit-o-miss/itunes/export', (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const payload = hitOMissItunesMatcher.exportStore();
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="hit_o_miss_itunes_matches_rev${payload.revision}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});

app.post(
  '/api/hit-o-miss/itunes/import',
  (req, res, next) => {
    if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
    next();
  },
  itunesImportJsonParser,
  (req, res) => {
    const body = req.body as {
      payload?: unknown;
      mode?: string;
      allowShrink?: boolean;
    } | null;
    const rawPayload = body && typeof body === 'object' && 'payload' in body ? body.payload : body;
    const mode: 'merge' | 'replace' = body?.mode === 'replace' ? 'replace' : 'merge';
    const allowShrink = Boolean(body?.allowShrink);
    const outcome = hitOMissItunesMatcher.importStore(rawPayload, { mode, allowShrink });
    if (!outcome.ok) {
      res.status(outcome.result.antiRollbackTriggered ? 409 : 400).json(outcome);
      return;
    }
    res.json(outcome);
  }
);

app.post('/api/hit-o-miss/itunes/auth', (req, res) => {
  hitOMissItunesMatcher.handleAdminLogin(req, res);
});

app.post('/api/hit-o-miss/itunes/job/start', (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const rawMode = req.body?.mode;
  const mode: 'sample' | 'review' | 'all' | 'validate' =
    rawMode === 'sample' || rawMode === 'review' || rawMode === 'validate' ? rawMode : 'all';
  const forceRetry = Boolean(req.body?.forceRetry);
  const rawSampleSize = Number(req.body?.sampleSize);
  const sampleSize = Number.isFinite(rawSampleSize)
    ? Math.max(1, Math.min(600, Math.floor(rawSampleSize)))
    : 25;
  const job = hitOMissItunesMatcher.startBackgroundJob(mode, forceRetry, sampleSize);
  res.json({ job });
});

app.post('/api/hit-o-miss/itunes/validate-previews', (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const validateAll = Boolean(req.body?.all);
  const rawSampleSize = Number(req.body?.sampleSize);
  const sampleSize = Number.isFinite(rawSampleSize)
    ? Math.max(1, Math.min(600, Math.floor(rawSampleSize)))
    : 25;
  const job = hitOMissItunesMatcher.startBackgroundJob('validate', validateAll, sampleSize);
  res.json({ job });
});

app.post('/api/hit-o-miss/itunes/browser-playback-result', (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const songId = typeof req.body?.songId === 'string' ? req.body.songId.trim() : '';
  const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
  const allowed = ['NOT_TESTED', 'SUPPORTED', 'UNSUPPORTED', 'ERROR'];
  if (!songId || !allowed.includes(status)) {
    res.status(400).json({ error: 'Parámetros de prueba de navegador inválidos.' });
    return;
  }
  const updated = hitOMissItunesMatcher.recordBrowserPlaybackTest({
    songId,
    status: status as any,
    canPlayType: typeof req.body?.canPlayType === 'string' ? req.body.canPlayType : null,
    durationSec: typeof req.body?.durationSec === 'number' ? req.body.durationSec : null,
    mediaErrorCode: typeof req.body?.mediaErrorCode === 'number' ? req.body.mediaErrorCode : null,
    errorDetail: typeof req.body?.errorDetail === 'string' ? req.body.errorDetail : null,
    userAgent: typeof req.body?.userAgent === 'string' ? req.body.userAgent : String(req.headers['user-agent'] || ''),
  });
  if (!updated) {
    res.status(404).json({ error: 'Registro no encontrado en el almacén iTunes.' });
    return;
  }
  res.json({ record: updated, summary: hitOMissItunesMatcher.getDiagnosticsSummary() });
});

app.post('/api/hit-o-miss/itunes/job/stop', (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const job = hitOMissItunesMatcher.stopBackgroundJob();
  res.json({ job });
});

app.post('/api/hit-o-miss/itunes/search', async (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const songId = typeof req.body?.songId === 'string' ? req.body.songId.trim() : '';
  const customTerm = typeof req.body?.term === 'string' ? req.body.term.trim() : undefined;
  const song = HOM_METADATA_BY_ID.get(songId);
  if (!song) {
    res.status(404).json({ error: 'Canción no encontrada en el catálogo.' });
    return;
  }
  try {
    const result = await hitOMissItunesMatcher.searchCandidatesForSong(song, customTerm);
    res.json(result);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Error consultando iTunes Search API.' });
  }
});

app.post('/api/hit-o-miss/itunes/override', async (req, res) => {
  if (!hitOMissItunesMatcher.requireAdmin(req, res)) return;
  const songId = typeof req.body?.songId === 'string' ? req.body.songId.trim() : '';
  const rawTrackId = req.body?.trackId;
  const trackId =
    rawTrackId === null || rawTrackId === undefined || rawTrackId === ''
      ? null
      : Number(rawTrackId);
  if (!songId || (trackId !== null && (!Number.isFinite(trackId) || trackId <= 0))) {
    res.status(400).json({ error: 'Parámetros de corrección inválidos.' });
    return;
  }
  try {
    const record = await hitOMissItunesMatcher.applyManualOverride({ songId, trackId });
    if (!record) {
      res.status(404).json({ error: 'Canción no encontrada en el catálogo.' });
      return;
    }
    res.json({ record, summary: hitOMissItunesMatcher.getDiagnosticsSummary() });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'No se pudo aplicar la corrección.' });
  }
});

// Check room info by code
app.get(['/api/rooms/:code', '/api/room/:code'], (req, res) => {
  const code = (req.params.code || '').toUpperCase().trim();
  const partyInfo = partyGameServer?.getRoomInfo(code);
  if (partyInfo) {
    return res.json({ exists: true, room: partyInfo, code: partyInfo.code, gameType: partyInfo.gameType });
  }
  const pinturilloInfo = pinturilloServer?.getRoomInfo(code);
  if (pinturilloInfo) {
    return res.json({ exists: true, room: pinturilloInfo, code: pinturilloInfo.code, gameType: pinturilloInfo.gameType });
  }
  const palabraInfo = palabraSecretaServer?.getRoomInfo(code);
  if (palabraInfo) {
    return res.json({ exists: true, room: palabraInfo, code: palabraInfo.code, gameType: palabraInfo.gameType });
  }
  const codigoRojoInfo = codigoRojoServer?.getRoomInfo(code);
  if (codigoRojoInfo) {
    return res.json({ exists: true, room: codigoRojoInfo, code: codigoRojoInfo.code, gameType: codigoRojoInfo.gameType });
  }
  const coartadaInfo = coartadaServer?.getRoomInfo(code);
  if (coartadaInfo) {
    return res.json({ exists: true, room: coartadaInfo, code: coartadaInfo.code, gameType: coartadaInfo.gameType });
  }
  const entreToposInfo = entreToposServer?.getRoomInfo(code);
  if (entreToposInfo) {
    return res.json({ exists: true, room: entreToposInfo, code: entreToposInfo.code, gameType: entreToposInfo.gameType });
  }
  const cantinaInfo = cantinaServer?.getRoomInfo(code);
  if (cantinaInfo) {
    return res.json({ exists: true, room: cantinaInfo, code: cantinaInfo.code, gameType: cantinaInfo.gameType });
  }
  const fortunariumInfo = fortunariumServer?.getRoomInfo(code);
  if (fortunariumInfo) {
    return res.json({ exists: true, room: fortunariumInfo, code: fortunariumInfo.code, gameType: fortunariumInfo.gameType });
  }
  const laCriptaInfo = laCriptaServer?.getRoomInfo(code);
  if (laCriptaInfo) {
    return res.json({ exists: true, room: laCriptaInfo, code: laCriptaInfo.code, gameType: laCriptaInfo.gameType });
  }
  const cuantoInfo = cuantoTeAtrevesServer?.getRoomInfo(code);
  if (cuantoInfo) {
    return res.json({ exists: true, room: cuantoInfo, code: cuantoInfo.code, gameType: cuantoInfo.gameType });
  }
  const unoSobraInfo = unoSobraServer?.getRoomInfo(code);
  if (unoSobraInfo) {
    return res.json({ exists: true, room: unoSobraInfo, code: unoSobraInfo.code, gameType: unoSobraInfo.gameType });
  }
  const elPrecioJustoInfo = elPrecioJustoServer?.getRoomInfo(code);
  if (elPrecioJustoInfo) {
    return res.json({ exists: true, room: elPrecioJustoInfo, code: elPrecioJustoInfo.code, gameType: elPrecioJustoInfo.gameType });
  }
  const adivinaInfo = adivinaComoPuedasServer?.getRoomInfo(code);
  if (adivinaInfo) {
    return res.json({ exists: true, room: adivinaInfo, code: adivinaInfo.code, gameType: adivinaInfo.gameType });
  }
  const top5Info = top5ImposibleServer?.getRoomInfo(code);
  if (top5Info) {
    return res.json({ exists: true, room: top5Info, code: top5Info.code, gameType: top5Info.gameType });
  }
  const rarisimoInfo = rarisimoServer?.getRoomInfo(code);
  if (rarisimoInfo) {
    return res.json({ exists: true, room: rarisimoInfo, code: rarisimoInfo.code, gameType: rarisimoInfo.gameType });
  }
  const hitOMissInfo = hitOMissServer?.getRoomInfo(code);
  if (hitOMissInfo) {
    return res.json({ exists: true, room: hitOMissInfo, code: hitOMissInfo.code, gameType: hitOMissInfo.gameType });
  }
  const altoElLapizInfo = altoElLapizServer?.getRoomInfo(code);
  if (altoElLapizInfo) {
    return res.json({ exists: true, room: altoElLapizInfo, code: altoElLapizInfo.code, gameType: altoElLapizInfo.gameType });
  }
  const trivialBattleInfo = trivialBattleServer?.getRoomInfo(code);
  if (trivialBattleInfo) {
    return res.json({ exists: true, room: trivialBattleInfo, code: trivialBattleInfo.code, gameType: trivialBattleInfo.gameType });
  }
  const queDiriasInfo = queDiriasServer?.getRoomInfo(code);
  if (queDiriasInfo) {
    return res.json({ exists: true, room: queDiriasInfo, code: queDiriasInfo.code, gameType: queDiriasInfo.gameType });
  }
  return res.status(404).json({ exists: false, message: 'NO SE HA ENCONTRADO ESA SALA' });
});

// Create room HTTP endpoint (fast deterministic room generation)
app.post('/api/rooms/create', async (req, res) => {
  try {
    const { gameType, config } = req.body;
    const hostPlayer = req.body.hostPlayer || req.body.player;
    if (!gameType || !hostPlayer || !hostPlayer.id) {
      return res.status(400).json({ success: false, message: 'Faltan datos requeridos para crear la sala' });
    }

    const normalizedPlayer = {
      id: hostPlayer.id,
      name: (hostPlayer.name || 'Jugador').trim(),
      avatar: hostPlayer.avatar || '🦊',
      color: hostPlayer.color || '#f59e0b',
      comet: hostPlayer.comet,
      moleCustomization: hostPlayer.moleCustomization || config?.moleCustomization,
    };

    if (gameType === 'la-bomba' || gameType === 'la-peor-respuesta') {
      const room = partyGameServer.createRoomDirect(gameType, normalizedPlayer, config);
      return res.json({ success: true, room });
    } else if (gameType === 'pinturillo') {
      const room = pinturilloServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'palabra-secreta') {
      const room = palabraSecretaServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'codigo-rojo') {
      const room = codigoRojoServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'coartada') {
      const room = coartadaServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'entre-topos') {
      const room = entreToposServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'la_cantina_del_farol') {
      const room = cantinaServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'fortunarium') {
      if (!fortunariumServer) return res.status(503).json({ success: false, message: 'FORTUNARIUM no está disponible en este entorno.' });
      const room = fortunariumServer.createRoomDirect(normalizedPlayer as any, config);
      return res.json({ success: true, room });
    } else if (gameType === 'la-cripta') {
      if (!laCriptaServer) return res.status(503).json({ success: false, message: 'LA CRIPTA no está disponible en este entorno.' });
      const room = laCriptaServer.createRoomDirect(normalizedPlayer);
      return res.json({ success: true, room });
    } else if (gameType === 'cuanto-te-atreves') {
      if (!cuantoTeAtrevesServer) return res.status(503).json({ success: false, message: '¿CUÁNTO TE ATREVES? no está disponible en este entorno.' });
      const room = cuantoTeAtrevesServer.createRoomDirect(normalizedPlayer, config);
      return res.json({ success: true, room });
    } else if (gameType === 'uno-sobra') {
      if (!unoSobraServer) return res.status(503).json({ success: false, message: 'UNO SOBRA no está disponible en este entorno.' });
      const room = unoSobraServer.createRoomDirect(normalizedPlayer, config);
      return res.json({ success: true, room });
    } else if (gameType === 'el-precio-justo') {
      if (!elPrecioJustoServer) return res.status(503).json({ success: false, message: 'EL PRECIO JUSTO no está disponible en este entorno.' });
      const room = elPrecioJustoServer.createRoomDirect(normalizedPlayer, config);
      return res.json({ success: true, room });
    } else if (gameType === 'adivina-como-puedas') {
      const room = adivinaComoPuedasServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'adivina-como-puedas',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 40,
          isFull: false,
        },
      });
    } else if (gameType === 'top-5-imposible') {
      const room = top5ImposibleServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'top-5-imposible',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 10,
          isFull: false,
        },
      });
    } else if (gameType === 'rarisimo') {
      const room = rarisimoServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'rarisimo',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 10,
          isFull: false,
        },
      });
    } else if (gameType === 'hit-o-miss') {
      await hitOMissAudioProvider.initialize();
      const room = hitOMissServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'hit-o-miss',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 10,
          isFull: false,
        },
      });
    } else if (gameType === 'alto-el-lapiz') {
      const room = altoElLapizServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'alto-el-lapiz',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 10,
          isFull: false,
        },
      });
    } else if (gameType === 'trivial-battle') {
      const room = trivialBattleServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'trivial-battle',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.players.size,
          maxPlayers: 10,
          isFull: false,
        },
      });
    } else if (gameType === 'que-dirias') {
      const room = queDiriasServer.createRoomDirect(normalizedPlayer, config);
      return res.json({
        success: true,
        room: {
          roomId: room.code,
          roomCode: room.code,
          code: room.code,
          gameType: 'que-dirias',
          hostId: room.hostId,
          phase: room.phase,
          playersCount: room.playersCount,
          maxPlayers: 10,
          isFull: false,
        },
      });
    }

    return res.status(400).json({ success: false, message: 'Tipo de juego no soportado' });
  } catch (err: any) {
    console.error('Error in /api/rooms/create:', err);
    return res.status(500).json({ success: false, message: 'Error interno al crear la sala' });
  }
});

// Validate join room HTTP endpoint (instant validation before connecting socket)
app.post('/api/rooms/validate-join', (req, res) => {
  try {
    const { code: rawCode, gameType, player } = req.body;
    const code = (rawCode || '').toUpperCase().trim();
    if (!code) {
      return res.status(400).json({ valid: false, message: 'Introduce un código de sala' });
    }

    const partyInfo = partyGameServer?.getRoomInfo(code);
    const pinturilloInfo = pinturilloServer?.getRoomInfo(code);
    const palabraInfo = palabraSecretaServer?.getRoomInfo(code);
    const codigoRojoInfo = codigoRojoServer?.getRoomInfo(code);
    const coartadaInfo = coartadaServer?.getRoomInfo(code);
    const entreToposInfo = entreToposServer?.getRoomInfo(code);
    const cantinaInfo = cantinaServer?.getRoomInfo(code);
    const fortunariumInfo = fortunariumServer?.getRoomInfo(code);
    const laCriptaInfo = laCriptaServer?.getRoomInfo(code);
    const cuantoInfo = cuantoTeAtrevesServer?.getRoomInfo(code);
    const unoSobraInfo = unoSobraServer?.getRoomInfo(code);
    const elPrecioJustoInfo = elPrecioJustoServer?.getRoomInfo(code);
    const adivinaInfo = adivinaComoPuedasServer?.getRoomInfo(code);
    const top5Info = top5ImposibleServer?.getRoomInfo(code);
    const rarisimoInfo = rarisimoServer?.getRoomInfo(code);
    const hitOMissInfo = hitOMissServer?.getRoomInfo(code);
    const altoElLapizInfo = altoElLapizServer?.getRoomInfo(code);
    const trivialBattleInfo = trivialBattleServer?.getRoomInfo(code);
    const queDiriasInfo = queDiriasServer?.getRoomInfo(code);
    const roomInfo =
      partyInfo ||
      pinturilloInfo ||
      palabraInfo ||
      codigoRojoInfo ||
      coartadaInfo ||
      entreToposInfo ||
      cantinaInfo ||
      fortunariumInfo ||
      laCriptaInfo ||
      cuantoInfo ||
      unoSobraInfo ||
      elPrecioJustoInfo ||
      adivinaInfo ||
      top5Info ||
      rarisimoInfo ||
      hitOMissInfo ||
      altoElLapizInfo ||
      trivialBattleInfo ||
      queDiriasInfo;

    if (!roomInfo) {
      return res.status(404).json({ valid: false, message: 'NO SE HA ENCONTRADO ESA SALA' });
    }

    if (gameType && roomInfo.gameType !== gameType) {
      const gameName =
        roomInfo.gameType === 'la-bomba'
          ? 'LA BOMBA'
          : roomInfo.gameType === 'la-peor-respuesta'
          ? 'LA PEOR RESPUESTA'
          : roomInfo.gameType === 'pinturillo'
          ? 'LIENZO LOCO'
          : roomInfo.gameType === 'palabra-secreta'
          ? 'PALABRA SECRETA'
          : roomInfo.gameType === 'codigo-rojo'
          ? 'CÓDIGO ROJO'
          : roomInfo.gameType === 'coartada'
          ? 'COARTADA'
          : roomInfo.gameType === 'la_cantina_del_farol'
          ? 'LA CANTINA DEL FAROL'
          : roomInfo.gameType === 'fortunarium'
          ? 'FORTUNARIUM'
          : roomInfo.gameType === 'la-cripta'
          ? 'LA CRIPTA'
          : roomInfo.gameType === 'cuanto-te-atreves'
          ? '¿CUÁNTO TE ATREVES?'
          : roomInfo.gameType === 'uno-sobra'
          ? 'UNO SOBRA'
          : roomInfo.gameType === 'el-precio-justo'
          ? 'EL PRECIO JUSTO'
          : roomInfo.gameType === 'adivina-como-puedas'
          ? 'ADIVINA COMO PUEDAS'
          : roomInfo.gameType === 'top-5-imposible'
          ? 'TOP 5 IMPOSIBLE'
          : roomInfo.gameType === 'rarisimo'
          ? 'RARÍSIMO'
          : roomInfo.gameType === 'hit-o-miss'
          ? 'HIT O MISS'
          : roomInfo.gameType === 'alto-el-lapiz'
          ? 'ALTO EL LÁPIZ'
          : roomInfo.gameType === 'trivial-battle'
          ? 'TRIVIAL BATTLE'
          : roomInfo.gameType === 'que-dirias'
          ? '¿QUÉ DIRÍAS?'
          : 'ENTRE TOPOS';
      return res.status(400).json({
        valid: false,
        wrongGame: true,
        actualGameType: roomInfo.gameType,
        message: `ESTE CÓDIGO PERTENECE A ${gameName}`,
        room: roomInfo,
      });
    }

    const isExistingPlayer =
      Boolean(player?.id) &&
      Array.isArray((roomInfo as any).playerIds) &&
      (roomInfo as any).playerIds.includes(player.id);

    if (roomInfo.phase !== 'LOBBY' && !isExistingPlayer) {
      return res.status(400).json({
        valid: false,
        message: 'LA PARTIDA YA HA EMPEZADO',
        room: roomInfo,
      });
    }

    if (roomInfo.isFull && !isExistingPlayer) {
      return res.status(400).json({
        valid: false,
        message: 'LA SALA ESTÁ COMPLETA',
        room: roomInfo,
      });
    }

    return res.json({ valid: true, room: roomInfo });
  } catch (err: any) {
    console.error('Error in /api/rooms/validate-join:', err);
    return res.status(500).json({ valid: false, message: 'Error al verificar la sala' });
  }
});

async function startServer() {
  pinturilloServer = new PinturilloServer();
  partyGameServer = new PartyGameServer();
  palabraSecretaServer = new PalabraSecretaServer();
  codigoRojoServer = new CodigoRojoServer();
  coartadaServer = new CoartadaServer();
  entreToposServer = new EntreToposServer();
  cantinaServer = new CantinaServer();
  fortunariumServer = null;
  laCriptaServer = null;
  cuantoTeAtrevesServer = null;
  unoSobraServer = null;
  elPrecioJustoServer = null;
  adivinaComoPuedasServer = new AdivinaComoPuedasServer();
  top5ImposibleServer = new Top5ImposibleServer();
  rarisimoServer = new RarisimoServer();
  hitOMissServer = new HitOMissServer();
  altoElLapizServer = new AltoElLapizServer();
  altoElLapizServer.setSpanishDictionary(spanishDictionarySet);
  trivialBattleServer = new TrivialBattleServer();
  queDiriasServer = new QueDiriasServer();
  void hitOMissAudioProvider.initialize();

  let vite: any = null;
  app.use('/assets', (req, res, next) => {
    if (req.url.includes('?import') || req.url.includes('?url')) {
      return next();
    }
    const cleanRelative = req.path.replace(/^\/+/, '');
    const candidatePublic = path.join(process.cwd(), 'public', 'assets', cleanRelative);
    const candidateRoot = path.join(process.cwd(), 'assets', cleanRelative);
    if (fs.existsSync(candidatePublic) && fs.statSync(candidatePublic).isFile()) {
      return res.sendFile(candidatePublic);
    }
    if (fs.existsSync(candidateRoot) && fs.statSync(candidateRoot).isFile()) {
      return res.sendFile(candidateRoot);
    }
    return next();
  });

  const httpServer = http.createServer(app);
  const distPath = fs.existsSync(path.join(process.cwd(), 'dist', 'index.html'))
    ? path.join(process.cwd(), 'dist')
    : (typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'dist'));
  const isRunningBuiltBundle =
    (typeof __filename !== 'undefined' && __filename.endsWith('.cjs')) ||
    Boolean(process.argv[1] && process.argv[1].endsWith('.cjs'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (isRunningBuiltBundle && fs.existsSync(path.join(distPath, 'index.html')));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));

    // Return proper 404s for unknown API routes and missing assets instead of HTML fallback
    app.use('/api', (req, res) => {
      console.warn(`[API 404] ${req.method} ${req.originalUrl}`);
      res.status(404).json({ error: 'API endpoint not found', path: req.originalUrl });
    });
    app.use('/assets', (req, res) => {
      console.warn(`[Asset 404] ${req.originalUrl}`);
      res.status(404).type('text/plain').send('Asset not found');
    });

    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Explicit WebSocket upgrade routing with Origin verification
  httpServer.on('upgrade', (request, socket, head) => {
    const protocolHeader = request.headers['sec-websocket-protocol'];
    const protocols = Array.isArray(protocolHeader)
      ? protocolHeader.join(',')
      : String(protocolHeader || '');

    // Allow Vite's internal HMR / ping WebSocket listener (attached to httpServer) to handle its own upgrades
    if (vite && (protocols.includes('vite-hmr') || protocols.includes('vite-ping'))) {
      return;
    }

    const origin = request.headers.origin;
    const requestHost = getRequestHost(request.headers);
    if (origin && !isOriginAllowed(origin, requestHost)) {
      console.warn(`[WebSocket Upgrade] Rejected forbidden origin: ${origin} (host: ${requestHost}, url: ${request.url})`);
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (pathname === '/ws/pinturillo') {
      pinturilloServer.wss.handleUpgrade(request, socket, head, (ws) => {
        pinturilloServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/palabra-secreta') {
      palabraSecretaServer.wss.handleUpgrade(request, socket, head, (ws) => {
        palabraSecretaServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/codigo-rojo') {
      codigoRojoServer.wss.handleUpgrade(request, socket, head, (ws) => {
        codigoRojoServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/coartada') {
      coartadaServer.wss.handleUpgrade(request, socket, head, (ws) => {
        coartadaServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/entre-topos') {
      entreToposServer.wss.handleUpgrade(request, socket, head, (ws) => {
        entreToposServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/cantina') {
      cantinaServer.wss.handleUpgrade(request, socket, head, (ws) => {
        cantinaServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/fortunarium' && fortunariumServer) {
      fortunariumServer.wss.handleUpgrade(request, socket, head, (ws: any) => {
        fortunariumServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/la-cripta' && laCriptaServer) {
      laCriptaServer.wss.handleUpgrade(request, socket, head, (ws: any) => {
        laCriptaServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/cuanto-te-atreves' && cuantoTeAtrevesServer) {
      cuantoTeAtrevesServer.wss.handleUpgrade(request, socket, head, (ws: any) => {
        cuantoTeAtrevesServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/uno-sobra' && unoSobraServer) {
      unoSobraServer.wss.handleUpgrade(request, socket, head, (ws: any) => {
        unoSobraServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/el-precio-justo' && elPrecioJustoServer) {
      elPrecioJustoServer.wss.handleUpgrade(request, socket, head, (ws: any) => {
        elPrecioJustoServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/adivina-como-puedas') {
      adivinaComoPuedasServer.wss.handleUpgrade(request, socket, head, (ws) => {
        adivinaComoPuedasServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/top-5-imposible') {
      top5ImposibleServer.wss.handleUpgrade(request, socket, head, (ws) => {
        top5ImposibleServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/rarisimo') {
      rarisimoServer.wss.handleUpgrade(request, socket, head, (ws) => {
        rarisimoServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/hit-o-miss') {
      hitOMissServer.wss.handleUpgrade(request, socket, head, (ws) => {
        hitOMissServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/alto-el-lapiz') {
      altoElLapizServer.wss.handleUpgrade(request, socket, head, (ws) => {
        altoElLapizServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/trivial-battle') {
      trivialBattleServer.wss.handleUpgrade(request, socket, head, (ws) => {
        trivialBattleServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/que-dirias') {
      queDiriasServer.wss.handleUpgrade(request, socket, head, (ws) => {
        queDiriasServer.wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/party' || pathname === '/ws') {
      partyGameServer.wss.handleUpgrade(request, socket, head, (ws) => {
        partyGameServer.wss.emit('connection', ws, request);
      });
    } else {
      console.warn(`[WebSocket Upgrade] Unknown or unavailable path: ${pathname}`);
      socket.destroy();
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT} (mode=${isProduction ? 'production' : 'development'})`);
  });
}

startServer();
