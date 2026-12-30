/**
 * Deterministic, question-context-sensitive Spanish answer recognition pipeline
 * for "TOP 5 IMPOSIBLE".
 *
 * Design principles:
 * - Zero generative AI scoring. Every match is reproducible and explainable.
 * - Handles Unicode NFD normalization, accents/diacritics, case, punctuation, whitespace,
 *   leading Spanish articles, singular/plural forms, Spain/LatAm regional synonym groups,
 *   per-answer explicit synonym dictionaries, and conservative typo tolerance.
 * - Preserves canonical answer IDs for duplicate cancellation across exact text,
 *   synonyms, regional variants, plurals, and minor typos.
 * - Refuses to force ambiguous matches when two ranked answers tie equally.
 */

import { T5iQuestion, T5iRankedAnswer } from '../../types/top5Imposible';

/**
 * Cross-regional Spain & Latin America equivalence groups.
 * Only consulted when a question's ranked answer already contains one term from a group,
 * so they remain safely scoped to the question context and never invent bogus matches.
 */
const REGIONAL_EQUIVALENCE_GROUPS: string[][] = [
  ['gafas', 'lentes', 'anteojos', 'espejuelos'],
  ['movil', 'celular', 'telefono movil', 'smartphone', 'celu'],
  ['ordenador', 'computadora', 'computador', 'pc', 'compu', 'portatil', 'laptop', 'notebook'],
  ['nevera', 'refrigerador', 'heladera', 'frigorifico', 'refri'],
  ['coche', 'auto', 'carro', 'automovil'],
  ['patata', 'papa'],
  ['patatas fritas', 'papas fritas', 'papitas', 'patatillas'],
  ['boligrafo', 'boli', 'lapicero', 'pluma', 'birome'],
  ['aguacate', 'palta'],
  ['fresa', 'frutilla'],
  ['melocoton', 'durazno'],
  ['platano', 'banana', 'banano', 'cambur', 'guineo'],
  ['pina', 'anana'],
  ['sandia', 'patilla'],
  ['guisante', 'arveja', 'chicharo'],
  ['judia verde', 'ejote', 'chaucha', 'habichuela', 'vainita'],
  ['palomita', 'pochoclo', 'cotufa', 'cabrita', 'canguil', 'roseta', 'pipoca', 'crispeta'],
  ['perrito caliente', 'pancho', 'hot dog', 'completo', 'jocho'],
  ['donut', 'dona', 'rosquilla', 'berlina'],
  ['calcetin', 'media', 'soquete'],
  ['jersey', 'sueter', 'pullover', 'chompa'],
  ['sudadera', 'buzo'],
  ['chaqueta', 'campera', 'chamarra', 'cazadora'],
  ['manta', 'cobija', 'frazada', 'edredon'],
  ['zapatilla', 'tenis', 'bamba', 'championes'],
  ['mochila', 'morral', 'bulto', 'macuto'],
  ['cartera', 'billetera'],
  ['cinta adhesiva', 'celo', 'scotch', 'diurex'],
  ['grapadora', 'engrapadora', 'corchetera'],
  ['grapa', 'corchete'],
  ['sello', 'estampilla'],
  ['goma elastica', 'liga', 'gomita'],
  ['refresco', 'gaseosa', 'soda', 'chesco'],
  ['piscina', 'alberca', 'pileta'],
  ['banera', 'tina'],
  ['ducharse', 'banarse'],
  ['grifo', 'canilla', 'llave de agua'],
  ['bomba de aire', 'inflador'],
  ['manillar', 'manubrio'],
  ['tiovivo', 'carrusel', 'calesita'],
  ['noria', 'rueda de la fortuna', 'vuelta al mundo'],
  ['beicon', 'tocino', 'tocineta', 'panceta'],
  ['tarta', 'pastel', 'torta'],
  ['tortita', 'panqueque', 'hot cake'],
  ['bombilla', 'foco'],
  ['alfombra', 'tapete', 'moqueta'],
  ['pomo', 'picaporte', 'manilla', 'manija', 'perilla'],
  ['inodoro', 'retrete', 'wc', 'taza del bano'],
  ['panal', 'panal'],
  ['mofeta', 'zorrillo', 'zorrino'],
  ['mariquita', 'catarina', 'vaquita de san antonio', 'chinita'],
  ['cacahuete', 'mani'],
  ['tomate', 'jitomate'],
  ['maiz', 'elote', 'choclo', 'mazorca'],
  ['pimiento', 'chile', 'aji', 'morron'],
  ['gasolina', 'nafta', 'bencina'],
  ['dinero', 'plata', 'efectivo', 'pasta', 'guita'],
  ['claxon', 'bocina', 'pito'],
  ['alquiler', 'renta'],
  ['salon', 'sala', 'living'],
  ['mayonesa', 'mahonesa'],
  ['yogur', 'yogurt'],
  ['champu', 'shampoo'],
  ['colegio', 'escuela'],
  ['zombi', 'zombie'],
  ['rayuela', 'avioncito', 'luche', 'golosa', 'sambori'],
  ['escondite', 'escondidas', 'escondidillas'],
  ['pilla pilla', 'la mancha', 'la traes', 'atrapadas', 'la pinta'],
  ['tres en raya', 'gato', 'tateti', 'ta te ti', 'triqui'],
  ['comba', 'saltar a la cuerda', 'saltar la soga'],
  ['golosina', 'chuche', 'caramelo', 'chucheria', 'dulce'],
  ['bocadillo', 'bocata', 'sandwich', 'emparedado'],
  ['rumor', 'chisme', 'cotilleo', 'bulo'],
  ['piso', 'apartamento', 'departamento'],
  ['ordenador', 'pc'],
  ['televisor', 'television', 'tele', 'tv'],
  ['autobus', 'colectivo', 'bus', 'camion', 'guagua', 'micro'],
  ['ascensor', 'elevador'],
  ['pelicula', 'peli', 'filme'],
];

/** Build fast lookup from normalized regional term -> all sibling terms in its group(s). */
const REGIONAL_LOOKUP = new Map<string, Set<string>>();
for (const group of REGIONAL_EQUIVALENCE_GROUPS) {
  const normGroup = group.map((t) => normalizeSpanishBasic(t)).filter(Boolean);
  for (const term of normGroup) {
    let bucket = REGIONAL_LOOKUP.get(term);
    if (!bucket) {
      bucket = new Set<string>();
      REGIONAL_LOOKUP.set(term, bucket);
    }
    for (const sibling of normGroup) {
      bucket.add(sibling);
    }
  }
}

const LEADING_ARTICLES = new Set([
  'el',
  'la',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'al',
  'del',
  'mi',
  'tu',
  'su',
]);

/** Safe orthographic variants for common Spanish loanwords / typos */
const SAFE_TOKEN_VARIANTS: Record<string, string> = {
  mahonesa: 'mayonesa',
  yogurt: 'yogur',
  yoghurt: 'yogur',
  shampoo: 'champu',
  zombie: 'zombi',
  zombies: 'zombis',
  futball: 'futbol',
  football: 'futbol',
  tictac: 'tic tac',
  postit: 'post it',
  postits: 'post it',
  celular: 'celular',
  tele: 'tv',
  bici: 'bicicleta',
  moto: 'motocicleta',
  peli: 'pelicula',
  boli: 'boligrafo',
  refri: 'refrigerador',
  compu: 'computadora',
  celu: 'celular',
  champu: 'champu',
  captus: 'cactus',
  tv: 'television',
};

const STOP_WORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'por', 'para', 'un', 'una', 'y', 'o', 'a', 'que', 'se', 'me', 'te', 'mi', 'tu', 'su']);

export function normalizeSpanishBasic(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Strip diacritics / accents (keep ñ base n)
    .toLowerCase()
    .replace(/[·•'"`“”‘’´¿?¡!.,;:()[\]{}/\\|_+*=~<>@#$%^&]+/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripLeadingArticles(normalized: string): string {
  const parts = normalized.split(' ').filter(Boolean);
  let start = 0;
  while (start < parts.length - 1 && LEADING_ARTICLES.has(parts[start])) {
    start += 1;
  }
  return parts.slice(start).join(' ');
}

function applySafeTokenVariants(normalized: string): string {
  return normalized
    .split(' ')
    .map((tok) => SAFE_TOKEN_VARIANTS[tok] ?? tok)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Conservative Spanish singularization for nouns/adjectives.
 * Avoids mangling short words or words where stripping changes meaning.
 */
export function singularizeSpanishToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ces') && token.length >= 5) {
    // luces -> luz, peces -> pez, nueces -> nuez, lapices -> lapiz
    return token.slice(0, -3) + 'z';
  }
  if (token.endsWith('iones') && token.length >= 6) {
    // canciones -> cancion, avione -> avion
    return token.slice(0, -2);
  }
  if (token.endsWith('ores') && token.length >= 6) {
    // profesores -> profesor
    return token.slice(0, -2);
  }
  if (token.endsWith('anes') && token.length >= 6) {
    return token.slice(0, -2);
  }
  if (token.endsWith('enes') && token.length >= 6) {
    return token.slice(0, -2);
  }
  if (token.endsWith('es') && token.length >= 5 && !/[aeiou]es$/.test(token)) {
    const stem = token.slice(0, -2);
    // Keep words ending in 'e' like 'coches' -> 'coche', 'llaves' -> 'llave', 'dientes' -> 'diente'
    // Only strip -es when ending in typical consonants taking -es: r, l, n, d, j, y, s (not common -te/-de/-che)
    const lastChar = stem[stem.length - 1];
    if (['r', 'l', 'n', 'd', 'j', 'y'].includes(lastChar)) {
      return stem;
    }
    return token.slice(0, -1);
  }
  if (token.endsWith('s') && token.length >= 4 && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

export function normalizeSpanishCanonicalKey(input: string): string {
  const basic = normalizeSpanishBasic(input);
  if (!basic) return '';
  const withoutArt = stripLeadingArticles(basic);
  const variant = applySafeTokenVariants(withoutArt);
  return variant
    .split(' ')
    .filter(Boolean)
    .map(singularizeSpanishToken)
    .join(' ');
}

/**
 * Normalize raw answer text for duplicate comparison when an answer is outside the ranking.
 */
export function normalizeRawForDuplicateKey(input: string): string {
  return normalizeSpanishCanonicalKey(input) || normalizeSpanishBasic(input);
}

/** Damerau-Levenshtein distance (supports transpositions like "moivl" -> "movil"). */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function getAllowedTypoDistance(candidateLen: number, inputLen: number): number {
  const minLen = Math.min(candidateLen, inputLen);
  if (minLen <= 3) return 0; // Never fuzzy-match ultra-short words (sol/sal, pan/paz, mar/mal)
  if (minLen <= 4) return 0; // Strict for 4-letter Spanish words (pato/gato, casa/cama, pera/pelo)
  if (minLen <= 7) return 1; // 1 edit allowed for 5-7 chars (movil/moivl, perro/pero? wait: guarded by minLen>=5)
  return 2; // 2 edits allowed for >=8 chars (computadora/conputadra, refrigerador/refrigrador)
}

interface CandidateEntry {
  answer: T5iRankedAnswer;
  exactForms: Set<string>;
  singularForms: Set<string>;
  allSurfaceForms: string[];
  contentTokens: Set<string>;
}

function buildQuestionCandidates(question: T5iQuestion): CandidateEntry[] {
  // First pass: record explicit normalized terms owned by each answer so regional
  // synonym expansion never hijacks a term explicitly belonging to a different answer
  // (e.g., "Pluma" as feather vs. "Bolígrafo" whose regional synonym can be "pluma").
  const explicitOwners = new Map<string, Set<string>>();
  for (const ans of question.answers) {
    for (const term of [ans.label, ...ans.synonyms]) {
      for (const key of [
        normalizeSpanishBasic(term),
        stripLeadingArticles(normalizeSpanishBasic(term)),
        normalizeSpanishCanonicalKey(term),
      ]) {
        if (!key) continue;
        let owners = explicitOwners.get(key);
        if (!owners) {
          owners = new Set<string>();
          explicitOwners.set(key, owners);
        }
        owners.add(ans.id);
      }
    }
  }

  return question.answers.map((answer) => {
    const exactForms = new Set<string>();
    const singularForms = new Set<string>();
    const contentTokens = new Set<string>();

    const seedTerms = new Set<string>([answer.label, ...answer.synonyms]);

    // Expand with regional equivalence siblings scoped strictly to this answer's explicit terms,
    // skipping any sibling explicitly owned by another distinct answer in the same question.
    const expandedTerms = new Set<string>();
    for (const term of seedTerms) {
      const basic = normalizeSpanishBasic(term);
      if (!basic) continue;
      expandedTerms.add(basic);
      const stripped = stripLeadingArticles(basic);
      if (stripped) expandedTerms.add(stripped);
      const sing = normalizeSpanishCanonicalKey(term);
      if (sing) expandedTerms.add(sing);

      const siblings = REGIONAL_LOOKUP.get(basic) || REGIONAL_LOOKUP.get(stripped) || REGIONAL_LOOKUP.get(sing);
      if (siblings) {
        for (const sib of siblings) {
          const owners = explicitOwners.get(sib);
          const ownedByOther = owners && !owners.has(answer.id);
          if (!ownedByOther) {
            expandedTerms.add(sib);
          }
        }
      }
    }

    for (const term of expandedTerms) {
      const basic = normalizeSpanishBasic(term);
      if (!basic) continue;
      exactForms.add(basic);
      const stripped = stripLeadingArticles(basic);
      if (stripped) exactForms.add(stripped);
      const variant = applySafeTokenVariants(stripped || basic);
      if (variant) exactForms.add(variant);

      const sing = normalizeSpanishCanonicalKey(term);
      if (sing) {
        singularForms.add(sing);
        const toks = sing.split(' ').filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
        for (const tk of toks) contentTokens.add(tk);
      }
    }

    const allSurfaceForms = Array.from(new Set([...exactForms, ...singularForms]));
    return { answer, exactForms, singularForms, allSurfaceForms, contentTokens };
  });
}

const QUESTION_CANDIDATES_CACHE = new Map<string, CandidateEntry[]>();

function getCandidatesForQuestion(question: T5iQuestion): CandidateEntry[] {
  let cached = QUESTION_CANDIDATES_CACHE.get(question.id);
  if (!cached) {
    cached = buildQuestionCandidates(question);
    QUESTION_CANDIDATES_CACHE.set(question.id, cached);
  }
  return cached;
}

export interface T5iMatchResult {
  matched: boolean;
  answer: T5iRankedAnswer | null;
  canonicalId: string | null;
  matchType: 'EXACT' | 'SYNONYM_SINGULAR' | 'TYPO' | 'PHRASE_CONTAINS' | 'NONE';
  matchedByTypo: boolean;
  ambiguous: boolean;
  ambiguousCandidateIds: string[];
  normalizedInput: string;
}

/**
 * Deterministic, question-context-sensitive Spanish answer matcher.
 * Priority tiers (never lets a weaker tier override a stronger tier):
 *  1. Exact normalized match (case, accents, punctuation, leading article, safe loanword variant)
 *  2. Singular/plural canonical match across explicit & regional synonyms
 *  3. Exact multi-word content match (when input is a short phrase like "las gafas de sol" -> "gafas")
 *  4. Conservative Damerau-Levenshtein typo tolerance (refuses ambiguous ties!)
 */
export function matchSpanishAnswer(rawInput: string, question: T5iQuestion): T5iMatchResult {
  const basic = normalizeSpanishBasic(rawInput);
  if (!basic || basic.length < 1) {
    return {
      matched: false,
      answer: null,
      canonicalId: null,
      matchType: 'NONE',
      matchedByTypo: false,
      ambiguous: false,
      ambiguousCandidateIds: [],
      normalizedInput: '',
    };
  }

  const stripped = stripLeadingArticles(basic);
  const variant = applySafeTokenVariants(stripped || basic);
  const singularKey = normalizeSpanishCanonicalKey(rawInput);
  const candidates = getCandidatesForQuestion(question);

  // Tier 1: Exact normalized match (checks basic, stripped, variant)
  const exactHits = candidates.filter(
    (c) => c.exactForms.has(basic) || c.exactForms.has(stripped) || c.exactForms.has(variant)
  );
  if (exactHits.length === 1) {
    return {
      matched: true,
      answer: exactHits[0].answer,
      canonicalId: exactHits[0].answer.id,
      matchType: 'EXACT',
      matchedByTypo: false,
      ambiguous: false,
      ambiguousCandidateIds: [],
      normalizedInput: singularKey || stripped || basic,
    };
  }
  if (exactHits.length > 1) {
    // True ambiguity inside the question dictionary — refuse to guess!
    return {
      matched: false,
      answer: null,
      canonicalId: null,
      matchType: 'NONE',
      matchedByTypo: false,
      ambiguous: true,
      ambiguousCandidateIds: exactHits.map((h) => h.answer.id),
      normalizedInput: singularKey || stripped || basic,
    };
  }

  // Tier 2: Singular/plural normalized match
  if (singularKey) {
    const singHits = candidates.filter((c) => c.singularForms.has(singularKey));
    if (singHits.length === 1) {
      return {
        matched: true,
        answer: singHits[0].answer,
        canonicalId: singHits[0].answer.id,
        matchType: 'SYNONYM_SINGULAR',
        matchedByTypo: false,
        ambiguous: false,
        ambiguousCandidateIds: [],
        normalizedInput: singularKey,
      };
    }
    if (singHits.length > 1) {
      return {
        matched: false,
        answer: null,
        canonicalId: null,
        matchType: 'NONE',
        matchedByTypo: false,
        ambiguous: true,
        ambiguousCandidateIds: singHits.map((h) => h.answer.id),
        normalizedInput: singularKey,
      };
    }
  }

  // Tier 3: Conservative phrase-boundary match (for natural player phrasing like "mi telefono celular" or "una taza de cafe")
  // Only triggers when player wrote >=2 words, a synonym appears intact, AND the extra unmatched
  // content words do not exceed 1 word (so e.g. "bufanda de abrigo" never merges into "Abrigo").
  const inputTokens = singularKey.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (inputTokens.length >= 2 && inputTokens.length <= 5) {
    const paddedInput = ` ${singularKey} `;
    const phraseScores: Array<{ entry: CandidateEntry; matchLen: number; extraTokens: number }> = [];

    for (const c of candidates) {
      let bestLen = 0;
      let bestExtra = Infinity;
      for (const form of c.singularForms) {
        if (form.length < 4) continue;
        if (paddedInput.includes(` ${form} `)) {
          const formTokens = form.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
          const extraTokens = Math.max(0, inputTokens.length - formTokens.length);
          // Reject matches where too many extra content words change the meaning
          if (extraTokens > 1 && formTokens.length === 1) continue;
          if (form.length > bestLen || (form.length === bestLen && extraTokens < bestExtra)) {
            bestLen = form.length;
            bestExtra = extraTokens;
          }
        }
      }
      if (bestLen > 0) {
        phraseScores.push({ entry: c, matchLen: bestLen, extraTokens: bestExtra });
      }
    }

    if (phraseScores.length > 0) {
      phraseScores.sort((a, b) => a.extraTokens - b.extraTokens || b.matchLen - a.matchLen);
      const topLen = phraseScores[0].matchLen;
      const topHits = phraseScores.filter((p) => p.matchLen === topLen);
      if (topHits.length === 1) {
        return {
          matched: true,
          answer: topHits[0].entry.answer,
          canonicalId: topHits[0].entry.answer.id,
          matchType: 'PHRASE_CONTAINS',
          matchedByTypo: false,
          ambiguous: false,
          ambiguousCandidateIds: [],
          normalizedInput: singularKey,
        };
      }
      return {
        matched: false,
        answer: null,
        canonicalId: null,
        matchType: 'NONE',
        matchedByTypo: false,
        ambiguous: true,
        ambiguousCandidateIds: topHits.map((h) => h.entry.answer.id),
        normalizedInput: singularKey,
      };
    }
  }

  // Tier 4: Conservative typo tolerance (Damerau-Levenshtein)
  // Refuses ultra-short inputs and refuses ambiguous ties.
  const typoQuery = singularKey || variant || stripped || basic;
  if (typoQuery.length >= 5) {
    let bestDist = Infinity;
    let bestRatio = Infinity;
    const typoHits: CandidateEntry[] = [];

    for (const c of candidates) {
      let candBestDist = Infinity;
      let candBestRatio = Infinity;
      for (const form of c.allSurfaceForms) {
        if (Math.abs(form.length - typoQuery.length) > 2) continue;
        const allowed = getAllowedTypoDistance(form.length, typoQuery.length);
        if (allowed <= 0) continue;
        const d = damerauLevenshtein(typoQuery, form);
        if (d <= allowed) {
          const ratio = d / Math.max(form.length, typoQuery.length);
          if (d < candBestDist || (d === candBestDist && ratio < candBestRatio)) {
            candBestDist = d;
            candBestRatio = ratio;
          }
        }
      }
      if (candBestDist <= 2) {
        if (candBestDist < bestDist) {
          bestDist = candBestDist;
          bestRatio = candBestRatio;
          typoHits.length = 0;
          typoHits.push(c);
        } else if (candBestDist === bestDist) {
          if (Math.abs(candBestRatio - bestRatio) < 0.05) {
            typoHits.push(c);
          } else if (candBestRatio < bestRatio) {
            bestRatio = candBestRatio;
            typoHits.length = 0;
            typoHits.push(c);
          }
        }
      }
    }

    if (typoHits.length === 1) {
      return {
        matched: true,
        answer: typoHits[0].answer,
        canonicalId: typoHits[0].answer.id,
        matchType: 'TYPO',
        matchedByTypo: true,
        ambiguous: false,
        ambiguousCandidateIds: [],
        normalizedInput: typoQuery,
      };
    }
    if (typoHits.length > 1) {
      return {
        matched: false,
        answer: null,
        canonicalId: null,
        matchType: 'NONE',
        matchedByTypo: false,
        ambiguous: true,
        ambiguousCandidateIds: typoHits.map((h) => h.answer.id),
        normalizedInput: typoQuery,
      };
    }
  }

  return {
    matched: false,
    answer: null,
    canonicalId: null,
    matchType: 'NONE',
    matchedByTypo: false,
    ambiguous: false,
    ambiguousCandidateIds: [],
    normalizedInput: singularKey || stripped || basic,
  };
}
