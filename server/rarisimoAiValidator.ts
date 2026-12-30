import { GoogleGenAI } from '@google/genai';
import type { RarisimoQuestionRecord } from '../src/types/rarisimo';
import { normalizeRarisimoText } from '../src/data/rarisimo/matcher';

export interface RarisimoAiInterpretation {
  likelyValid: boolean;
  canonicalName: string;
  searchQueryEs: string;
  searchQueryEn: string;
  shortReasonEs: string;
}

const AI_TIMEOUT_MS = 3200;
const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE = 800;
const GLOBAL_RATE_WINDOW_MS = 60_000;
const GLOBAL_MAX_CALLS_PER_WINDOW = 20;
const PLAYER_COOLDOWN_MS = 2200;

let aiClient: GoogleGenAI | null = null;
const callTimestamps: number[] = [];
const playerLastCall = new Map<string, number>();
const interpretationCache = new Map<string, { value: RarisimoAiInterpretation | null; expiresAt: number }>();

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

function canInvokeAi(playerId?: string): boolean {
  const now = Date.now();
  while (callTimestamps.length > 0 && now - callTimestamps[0] > GLOBAL_RATE_WINDOW_MS) {
    callTimestamps.shift();
  }
  if (callTimestamps.length >= GLOBAL_MAX_CALLS_PER_WINDOW) return false;
  if (playerId) {
    const last = playerLastCall.get(playerId) ?? 0;
    if (now - last < PLAYER_COOLDOWN_MS) return false;
  }
  return true;
}

function setCached(key: string, value: RarisimoAiInterpretation | null): void {
  if (interpretationCache.size >= MAX_CACHE) {
    const oldest = interpretationCache.keys().next().value;
    if (oldest) interpretationCache.delete(oldest);
  }
  interpretationCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Optional server-side AI-assisted semantic interpreter using @google/genai Interactions API.
 *
 * IMPORTANT SAFETY & CONSISTENCY RULES:
 * - Never exposes API keys to clients.
 * - Never awards points or 100 m directly.
 * - Its suggested canonical entity MUST still pass deterministic Wikidata verification
 *   before the answer is accepted!
 * - Gracefully returns null if GEMINI_API_KEY is unset, rate-limited, times out, or fails.
 */
export async function interpretUnverifiedAnswerWithAI(
  question: RarisimoQuestionRecord,
  rawInput: string,
  playerId?: string,
): Promise<RarisimoAiInterpretation | null> {
  const trimmed = String(rawInput || '').trim().slice(0, 80);
  if (!trimmed || trimmed.length < 2) return null;

  const cacheKey = `${question.configKey}::${normalizeRarisimoText(trimmed)}`;
  const cached = interpretationCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  const ai = getAiClient();
  if (!ai || !canInvokeAi(playerId)) return null;

  const now = Date.now();
  callTimestamps.push(now);
  if (playerId) playerLastCall.set(playerId, now);

  try {
    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), AI_TIMEOUT_MS),
    );

    const requestPromise = (async () => {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Eres un asistente de desambiguación factual para un juego de trivia en español. ' +
          'Dado un enunciado, una restricción y una respuesta del jugador, identifica si parece una entidad real válida ' +
          'y devuelve su nombre canónico oficial en español e inglés para verificación posterior en una base factual. ' +
          'Nunca inventes entidades ficticias ni des explicaciones técnicas.',
        input: JSON.stringify({
          pregunta: question.prompt,
          restriccion: question.constraintHint,
          respuestaJugador: trimmed,
        }),
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              likelyValid: {
                type: 'boolean',
                description: 'True solo si la respuesta parece corresponder a una entidad real que cumple la pregunta y restricción.',
              },
              canonicalName: {
                type: 'string',
                description: 'Nombre canónico oficial (en español si es común, si no el título oficial).',
              },
              searchQueryEs: {
                type: 'string',
                description: 'Consulta breve en español para verificar la entidad.',
              },
              searchQueryEn: {
                type: 'string',
                description: 'Consulta breve en inglés para verificar la entidad.',
              },
              shortReasonEs: {
                type: 'string',
                description: 'Breve motivo amigable en español (máximo 120 caracteres) si no cumple la pregunta.',
              },
            },
            required: ['likelyValid', 'canonicalName', 'searchQueryEs', 'searchQueryEn', 'shortReasonEs'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) return null;
      const parsed = JSON.parse(rawJson) as Partial<RarisimoAiInterpretation>;
      if (typeof parsed.likelyValid !== 'boolean' || typeof parsed.canonicalName !== 'string') {
        return null;
      }
      return {
        likelyValid: parsed.likelyValid,
        canonicalName: String(parsed.canonicalName).trim().slice(0, 80),
        searchQueryEs: String(parsed.searchQueryEs || parsed.canonicalName).trim().slice(0, 80),
        searchQueryEn: String(parsed.searchQueryEn || parsed.canonicalName).trim().slice(0, 80),
        shortReasonEs: String(parsed.shortReasonEs || '').trim().slice(0, 140),
      };
    })();

    const result = await Promise.race([requestPromise, timeoutPromise]);
    if (result) {
      setCached(cacheKey, result);
    }
    return result;
  } catch {
    // Graceful fallback: never crash gameplay or expose upstream errors
    return null;
  }
}
