import type { AltoAnswerEvaluation, AltoCategoryDef } from '../src/types/altoElLapiz';
import { getCategoryLexicon } from '../src/data/altoElLapiz/lexicon';
import {
  buildDuplicateCanonicalKey,
  collapseRepeats,
  damerauLevenshtein,
  getAltoStartingLetter,
  getAltoVariants,
  isObviousGibberish,
  normalizeAltoText,
  singularizePhrase,
  stringSimilarity,
  stripLeadingArticle,
} from '../src/data/altoElLapiz/matcher';

export interface AltoValidationResult {
  isValid: boolean | null; // true = valid, false = invalid, null = NEEDS_REVIEW
  canonicalKey: string;
  normalizedText: string;
  reason: string;
  validationSource: AltoAnswerEvaluation['validationSource'];
}

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const USER_AGENT = 'FAM2PLAY-AltoElLapiz/1.0 (party word game validation; app@fam2play.local)';
const PER_LOOKUP_TIMEOUT_MS = 2400;
const GLOBAL_BATCH_DEADLINE_MS = 4800;

interface WikiCacheEntry {
  isValid: boolean | null;
  reason: string;
  expiresAt: number;
}

const wikiCache = new Map<string, WikiCacheEntry>();
const MAX_CACHE = 1500;

/**
 * Category-specific Wikidata class/description patterns for open named-entity lookup.
 * When a player enters e.g. "Bad Bunny" for Cantantes or "Zaragoza" for Ciudades,
 * Wikidata confirms the entity quickly with a hard timeout and zero UI freeze.
 */
const CATEGORY_WIKIDATA_RULES: Record<string, { keywords: RegExp; label: string }> = {
  cantantes: {
    keywords: /(cantante|singer|vocalista|vocalist|rapero|rapper|compositor|musico|músico|musician|songwrit|regueton|pop|rock)/i,
    label: 'Cantante verificado',
  },
  artistas_musicales: {
    keywords: /(cantante|singer|músico|musician|banda|band|grupo musical|dj|producer|productor|rapero|rapper|compositor|composer|artist)/i,
    label: 'Artista musical verificado',
  },
  grupos_musicales: {
    keywords: /(banda|band|grupo musical|musical group|dúo|duo|rock band|pop group|ensamble|conjunto musical|boy band)/i,
    label: 'Grupo musical verificado',
  },
  canciones: {
    keywords: /(canción|cancion|song|sencillo|single|pista|track|tema musical|balada|himno)/i,
    label: 'Canción verificada',
  },
  peliculas: {
    keywords: /(película|pelicula|film|movie|largometraje|cortometraje|animación|animation)/i,
    label: 'Película verificada',
  },
  series_tv: {
    keywords: /(serie de televisi|television series|tv series|miniserie|sitcom|telenovela|anime|streaming)/i,
    label: 'Serie de TV verificada',
  },
  dibujos_animados: {
    keywords: /(animad|animated|cartoon|anime|dibujos|cómic|comic|serie de animaci)/i,
    label: 'Dibujo animado verificado',
  },
  personajes_ficcion: {
    keywords: /(personaje ficticio|fictional character|personaje de|protagonista|superhéroe|superhero|comic|novela|película|serie)/i,
    label: 'Personaje de ficción verificado',
  },
  superheroes: {
    keywords: /(superhéroe|superhero|marvel|dc comics|cómic|comic|personaje ficticio|supervillan|vigilante)/i,
    label: 'Superhéroe verificado',
  },
  videojuegos: {
    keywords: /(videojuego|video game|videogame|juego de rol|action-adventure|plataformas|shooter)/i,
    label: 'Videojuego verificado',
  },
  personajes_videojuegos: {
    keywords: /(personaje de videojuegos|video game character|fictional character|personaje ficticio)/i,
    label: 'Personaje de videojuegos verificado',
  },
  paises: {
    keywords: /(país|pais|country|sovereign state|estado soberano|nación|nation|república|reino)/i,
    label: 'País verificado',
  },
  ciudades: {
    keywords: /(ciudad|city|capital|municipio|municipality|localidad|town|metrópoli|commune|comuna)/i,
    label: 'Ciudad verificada',
  },
  lugares_famosos: {
    keywords: /(monumento|monument|museo|museum|catedral|palacio|torre|parque|plaza|templo|castillo|puente|patrimonio|attraction)/i,
    label: 'Lugar famoso verificado',
  },
  personas_famosas: {
    keywords: /(actor|actriz|cantante|singer|escritor|writer|científico|scientist|político|deportista|athlete|futbolista|director|pintor|celebridad|youtuber|streamer|influencer|persona|human)/i,
    label: 'Persona famosa verificada',
  },
  deportistas: {
    keywords: /(futbolista|footballer|deportista|athlete|tenista|tennis|baloncestista|basketball|piloto|nadador|ciclista|boxeador|corredor|jugador|olímpico|olympic)/i,
    label: 'Deportista verificado',
  },
  equipos_futbol: {
    keywords: /(club de fútbol|football club|soccer club|equipo de fútbol|association football)/i,
    label: 'Equipo de fútbol verificado',
  },
  marcas: {
    keywords: /(marca|brand|empresa|company|multinacional|corporation|fabricante|manufacturer|chain|cadena|fashion|clothing|software|technology|automaker)/i,
    label: 'Marca verificada',
  },
  marcas_ropa: {
    keywords: /(ropa|clothing|fashion|moda|indumentaria|apparel|footwear|calzado|sportswear|luxury|marca)/i,
    label: 'Marca de ropa verificada',
  },
  marcas_coches: {
    keywords: /(automóvil|automobile|automotive|fabricante de coches|car manufacturer|vehículo|marque|motor)/i,
    label: 'Marca de coches verificada',
  },
  marcas_tecnologia: {
    keywords: /(tecnología|technology|software|electrónica|electronics|hardware|telecom|videojuego|informática|computer|smartphone|empresa)/i,
    label: 'Marca tecnológica verificada',
  },
  tiendas: {
    keywords: /(tienda|store|retail|cadena|chain|supermercado|supermarket|hipermercado|comercio|department store|almacén)/i,
    label: 'Tienda verificada',
  },
  restaurantes: {
    keywords: /(restaurante|restaurant|comida rápida|fast food|cadena|chain|pizzería|cafetería|coffeehouse|bakery|hamburgues)/i,
    label: 'Restaurante verificado',
  },
};

function cacheSet(key: string, val: WikiCacheEntry) {
  if (wikiCache.size >= MAX_CACHE) {
    const oldest = wikiCache.keys().next().value;
    if (oldest) wikiCache.delete(oldest);
  }
  wikiCache.set(key, val);
}

async function lookupWikidataCategory(
  category: AltoCategoryDef,
  rawText: string,
  requiredLetter: string,
  timeoutMs: number
): Promise<{ isValid: boolean | null; reason: string }> {
  const rule = CATEGORY_WIKIDATA_RULES[category.id];
  if (!rule) return { isValid: null, reason: 'Por revisar entre todos' };

  const norm = normalizeAltoText(rawText);
  const cacheKey = `${category.id}::${requiredLetter}::${norm}`;
  const cached = wikiCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { isValid: cached.isValid, reason: cached.reason };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(400, timeoutMs));
  try {
    const params = new URLSearchParams({
      action: 'wbsearchentities',
      search: rawText.trim(),
      language: 'es',
      uselang: 'es',
      type: 'item',
      limit: '5',
      format: 'json',
    });
    const res = await fetch(`${WIKIDATA_API}?${params.toString()}`, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return { isValid: null, reason: 'Por revisar entre todos' };
    const data: any = await res.json();
    const results: any[] = Array.isArray(data?.search) ? data.search : [];

    for (const item of results) {
      const label = String(item?.label || '');
      const desc = String(item?.description || '');
      const combined = `${label} ${desc}`.toLowerCase();
      if (/(desambiguación|disambiguation|wikimedia list)/i.test(combined)) continue;

      const labelLetter = getAltoStartingLetter(label || rawText);
      const rawMatches =
        normalizeAltoText(label) === norm ||
        stringSimilarity(stripLeadingArticle(normalizeAltoText(label)), stripLeadingArticle(norm)) >= 0.78;
      if (labelLetter !== requiredLetter) continue;
      if (rule.keywords.test(combined) && rawMatches) {
        const entry = { isValid: true, reason: rule.label, expiresAt: Date.now() + 60 * 60 * 1000 };
        cacheSet(cacheKey, entry);
        return { isValid: true, reason: rule.label };
      }
    }

    // Also try EN search briefly if there's room — covers international artists/brands/songs
    return { isValid: null, reason: 'Por revisar entre todos' };
  } catch {
    return { isValid: null, reason: 'Por revisar entre todos' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validates one answer synchronously using local curated lexicons, starting-letter
 * enforcement, gibberish detection, typo tolerance, and optional Spanish dictionary.
 */
export function validateAltoAnswerLocal(
  category: AltoCategoryDef,
  rawInput: string,
  requiredLetter: string,
  spanishDict?: Set<string> | null
): AltoValidationResult {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) {
    return {
      isValid: false,
      canonicalKey: '',
      normalizedText: '',
      reason: 'En blanco',
      validationSource: 'LOCAL',
    };
  }

  const norm = normalizeAltoText(trimmed);
  const noArt = stripLeadingArticle(norm);
  const sing = singularizePhrase(noArt);
  const lex = getCategoryLexicon(category.id);
  const canonicalKey = buildDuplicateCanonicalKey(trimmed, lex?.aliasToCanonical);
  const reqUpper = requiredLetter.toUpperCase();

  // 1. Obvious nonsense / keyboard smash
  if (isObviousGibberish(trimmed)) {
    return {
      isValid: false,
      canonicalKey,
      normalizedText: norm,
      reason: 'No parece una respuesta válida',
      validationSource: 'HEURISTIC',
    };
  }

  // 2. Starting letter check (strict after ignoring accents & leading Spanish articles)
  const startLetter = getAltoStartingLetter(trimmed);
  if (startLetter !== reqUpper) {
    return {
      isValid: false,
      canonicalKey,
      normalizedText: norm,
      reason: startLetter
        ? `Empieza por «${startLetter}», no por «${reqUpper}»`
        : `Debe empezar por «${reqUpper}»`,
      validationSource: 'LOCAL',
    };
  }

  // 3. Exact / alias / regional equivalence / singular-plural match against category lexicon
  if (lex) {
    const variants = getAltoVariants(norm);
    for (const v of variants) {
      const hit = lex.exactFormToEntry.get(v);
      if (hit) {
        return {
          isValid: true,
          canonicalKey: hit.canonicalKey,
          normalizedText: norm,
          reason: hit.label,
          validationSource: 'LOCAL',
        };
      }
    }

    // Check collapsed repeated letters (e.g. "gaaato" -> "gato")
    const collapsed = collapseRepeats(noArt);
    if (collapsed !== noArt) {
      const hit = lex.exactFormToEntry.get(collapsed);
      if (hit) {
        return {
          isValid: true,
          canonicalKey: hit.canonicalKey,
          normalizedText: norm,
          reason: `Aceptada (${hit.label})`,
          validationSource: 'LOCAL',
        };
      }
    }

    // 4. Conservative typo match (Damerau-Levenshtein, MUST preserve starting letter!)
    if (noArt.length >= 4) {
      let bestDist = Infinity;
      let bestSim = 0;
      let bestEntry = null as null | { canonicalKey: string; label: string };

      for (const entry of lex.entries) {
        if (entry.startingLetter !== reqUpper) continue;
        for (const form of entry.forms) {
          if (form.length < 4 || form.charAt(0) !== noArt.charAt(0)) continue;
          if (Math.abs(form.length - noArt.length) > 2) continue;
          const dist = damerauLevenshtein(noArt, form);
          const maxDist = noArt.length <= 5 ? 1 : 2;
          if (dist <= maxDist) {
            const sim = stringSimilarity(noArt, form);
            if (sim >= 0.78 && (dist < bestDist || (dist === bestDist && sim > bestSim))) {
              bestDist = dist;
              bestSim = sim;
              bestEntry = entry;
            }
          }
        }
      }

      if (bestEntry) {
        return {
          isValid: true,
          canonicalKey: bestEntry.canonicalKey,
          normalizedText: norm,
          reason: `Aceptada (${bestEntry.label})`,
          validationSource: 'LOCAL',
        };
      }
    }
  }

  // 5. Real Spanish word check for descriptive / open-dictionary categories
  if (spanishDict && category.entityMode !== 'named_entity') {
    const tokens = noArt.split(' ').filter(Boolean);
    const firstTok = tokens[0] || '';
    const singTok = sing.split(' ')[0] || firstTok;
    const isRealWord =
      (tokens.length === 1 && (spanishDict.has(firstTok) || spanishDict.has(singTok))) ||
      (tokens.length >= 2 &&
        tokens.every((t) => t.length <= 3 || spanishDict.has(t) || spanishDict.has(singularizePhrase(t))));

    if (category.entityMode === 'descriptive' && isRealWord) {
      // Mark descriptive open answers matching real Spanish words as NEEDS_REVIEW so
      // players verify fit (e.g. "Cosa fría" = "Libro" shouldn't get automatic +10!)
      return {
        isValid: null,
        canonicalKey,
        normalizedText: norm,
        reason: 'Palabra real — por revisar si encaja',
        validationSource: 'SPANISH_DICT',
      };
    }

    // For strict dictionary categories (e.g., colores, animales, frutas): if it's NOT even
    // a real Spanish word and wasn't in our lexicon, reject as invalid / invented.
    if (
      category.entityMode === 'dictionary' &&
      !isRealWord &&
      category.allowAnySpanishWordFallback !== true &&
      tokens.length === 1
    ) {
      return {
        isValid: false,
        canonicalKey,
        normalizedText: norm,
        reason: 'Palabra no reconocida en español',
        validationSource: 'SPANISH_DICT',
      };
    }
  }

  // 6. Uncertain -> mark as NEEDS_REVIEW rather than falsely rejecting valid creative answers
  return {
    isValid: null,
    canonicalKey,
    normalizedText: norm,
    reason: 'Por revisar entre todos',
    validationSource: 'LOCAL',
  };
}

/**
 * Batch-validates all cells of a stopped round with a strict global deadline.
 * Never hangs indefinitely: any item remaining after the deadline becomes NEEDS_REVIEW.
 */
export async function validateRoundBatch(
  categories: AltoCategoryDef[],
  playerIds: string[],
  lockedAnswers: Record<string, Record<string, string>>,
  letter: string,
  options: {
    spanishDict?: Set<string> | null;
    enableExternalLookup?: boolean;
    globalDeadlineMs?: number;
  } = {}
): Promise<{
  results: Record<string, Record<string, AltoValidationResult>>;
  timedOut: boolean;
}> {
  const results: Record<string, Record<string, AltoValidationResult>> = {};
  const deadline = Date.now() + (options.globalDeadlineMs ?? GLOBAL_BATCH_DEADLINE_MS);
  const enableLookup = options.enableExternalLookup ?? process.env.NODE_ENV !== 'test';
  let timedOut = false;

  interface PendingLookup {
    cat: AltoCategoryDef;
    pid: string;
    raw: string;
  }
  const pending: PendingLookup[] = [];
  const seenRemote = new Set<string>();

  for (const cat of categories) {
    results[cat.id] = {};
    for (const pid of playerIds) {
      const raw = String(lockedAnswers[pid]?.[cat.id] ?? '').trim();
      const localRes = validateAltoAnswerLocal(cat, raw, letter, options.spanishDict);
      results[cat.id][pid] = localRes;

      if (
        enableLookup &&
        localRes.isValid === null &&
        raw.length >= 2 &&
        Boolean(CATEGORY_WIKIDATA_RULES[cat.id])
      ) {
        const key = `${cat.id}::${localRes.normalizedText}`;
        if (!seenRemote.has(key)) {
          seenRemote.add(key);
          pending.push({ cat, pid, raw });
        }
      }
    }
  }

  // Cap concurrent remote lookups strictly and enforce global deadline
  const capped = pending.slice(0, 12);
  if (capped.length > 0 && Date.now() < deadline) {
    await Promise.all(
      capped.map(async (item) => {
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 300) {
          timedOut = true;
          return;
        }
        const wikiVerdict = await lookupWikidataCategory(
          item.cat,
          item.raw,
          letter.toUpperCase(),
          Math.min(PER_LOOKUP_TIMEOUT_MS, remainingMs)
        );
        if (wikiVerdict.isValid !== null) {
          const targetNorm = normalizeAltoText(item.raw);
          for (const pid of playerIds) {
            const cell = results[item.cat.id]?.[pid];
            if (cell && cell.isValid === null && cell.normalizedText === targetNorm) {
              results[item.cat.id][pid] = {
                ...cell,
                isValid: wikiVerdict.isValid,
                reason: wikiVerdict.reason,
                validationSource: 'WIKIDATA',
              };
            }
          }
        }
      })
    );
  }

  if (Date.now() >= deadline && pending.length > 0) {
    timedOut = true;
  }

  return { results, timedOut };
}
