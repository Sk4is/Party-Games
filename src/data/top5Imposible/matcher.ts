/**
 * Deterministic, context-aware 5-layer Spanish answer recognition pipeline
 * for "LA RESPUESTA POPULAR".
 *
 * Layers:
 *  A. Normalization (case, accents, punctuation, whitespace, loanword variants, safe negation tracking)
 *  B. Morphological & grammatical recognition (verb conjugations, infinitives, enclitic/proclitic
 *     reflexive pronouns, noun-verb derivations, light verbs, harmless intensifiers)
 *  C. Synonyms & paraphrases (curated per-answer aliases, Spain/LatAm regional groups,
 *     context-scoped action verb equivalence groups)
 *  D. Context-aware semantic comparison against all canonical answers in the question
 *     (polarity, antonyms, protected distinct concepts, reflexive-vs-external-object separation)
 *  E. Conservative ambiguity handling (never guesses on ties, never exposes unrevealed answers)
 */

import { T5iQuestion, T5iRankedAnswer } from '../../types/top5Imposible';
import {
  NEGATION_TOKENS,
  SAFE_TOKEN_VARIANTS,
  SemanticFrame,
  areProtectedDistinctConcepts,
  buildSemanticFrame,
  evaluateSemanticFrameEquivalence,
  isSemanticGateSafe,
  isTypoGateSafe,
} from './spanishMorphology';

/**
 * Cross-regional Spain & Latin America equivalence groups.
 * Only consulted when a question's ranked answer already contains one term from a group,
 * and never hijacks terms owned by another distinct answer in the same question.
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
  ['televisor', 'television', 'tele', 'tv'],
  ['autobus', 'colectivo', 'bus', 'camion', 'guagua', 'micro'],
  ['ascensor', 'elevador'],
  ['pelicula', 'peli', 'filme'],
  ['tirita', 'curita', 'bandita'],
  ['panuelo de papel', 'kleenex'],
  ['percha', 'gancho'],
  ['zumo', 'jugo'],
  ['fontanero', 'plomero'],
  ['pajita', 'popote', 'sorbete', 'pitillo'],
  ['fregona', 'trapeador', 'mopa'],
  ['lavavajillas', 'lavaplatos'],
  ['mecheros', 'encendedor'],
  ['mechero', 'encendedor'],
  ['cerilla', 'fosforo'],
  ['chicle', 'goma de mascar'],
  ['maletero', 'cajuela', 'baul'],
  ['parabrisas', 'limpiaparabrisas'],
  ['vaqueros', 'jeans', 'pantalon vaquero'],
  ['chancla', 'chancleta', 'ojota'],
  ['bañador', 'traje de bano', 'malla'],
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

/** Stop words for phrase-boundary checks. NEVER include negation words here! */
const STOP_WORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'por', 'para',
  'un', 'una', 'y', 'o', 'a', 'que', 'se', 'me', 'te', 'mi', 'tu', 'su',
]);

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
  // Never strip negation words!
  while (start < parts.length - 1 && LEADING_ARTICLES.has(parts[start]) && !NEGATION_TOKENS.has(parts[start])) {
    start += 1;
  }
  return parts.slice(start).join(' ');
}

function applySafeTokenVariants(normalized: string): string {
  return normalized
    .split(' ')
    .map((tok) => (Object.hasOwn(SAFE_TOKEN_VARIANTS, tok) ? SAFE_TOKEN_VARIANTS[tok] : tok))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Conservative Spanish singularization for nouns/adjectives.
 * Avoids mangling short words, negation words, or words where stripping changes meaning.
 */
export function singularizeSpanishToken(token: string): string {
  if (token.length <= 3) return token;
  if (NEGATION_TOKENS.has(token)) return token;
  if (token.endsWith('ces') && token.length >= 5) {
    // luces -> luz, peces -> pez, nueces -> nuez, lapices -> lapiz
    return token.slice(0, -3) + 'z';
  }
  if (token.endsWith('iones') && token.length >= 6) {
    // canciones -> cancion, aviones -> avion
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
 * Preserves negation so "no abrir" and "abrir" do not collapse to the same duplicate key.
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
  if (minLen <= 4) return 0; // Never fuzzy-match short words (sol/sal, pan/paz, pato/gato, casa/cama)
  if (minLen <= 7) return 1; // 1 edit allowed for 5-7 chars (movil/moivl)
  return 2; // 2 edits allowed for >=8 chars (computadora/conputadra)
}

interface CandidateEntry {
  answer: T5iRankedAnswer;
  exactForms: Set<string>;
  singularForms: Set<string>;
  allSurfaceForms: string[];
  /** Primary semantic frame(s) built strictly from explicit label + synonyms */
  frames: SemanticFrame[];
  /** Frame of the canonical display label (used for safety checks in weaker tiers) */
  labelFrame: SemanticFrame;
}

function buildQuestionCandidates(question: T5iQuestion): CandidateEntry[] {
  // First pass: record explicit normalized terms owned by each answer so regional
  // synonym expansion never hijacks a term explicitly belonging to a different answer.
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
    const seedTerms = new Set<string>([answer.label, ...answer.synonyms]);

    // Expand with regional equivalence siblings strictly scoped to this answer,
    // skipping any sibling explicitly owned by another answer or conflicting via protected groups.
    const expandedTerms = new Set<string>();
    for (const term of seedTerms) {
      const basic = normalizeSpanishBasic(term);
      if (!basic) continue;
      expandedTerms.add(basic);
      const stripped = stripLeadingArticles(basic);
      if (stripped) expandedTerms.add(stripped);
      const sing = normalizeSpanishCanonicalKey(term);
      if (sing) expandedTerms.add(sing);

      const siblings =
        REGIONAL_LOOKUP.get(basic) ||
        REGIONAL_LOOKUP.get(stripped) ||
        REGIONAL_LOOKUP.get(sing);
      if (siblings) {
        for (const sib of siblings) {
          const owners = explicitOwners.get(sib);
          const ownedByOther = owners && !owners.has(answer.id);
          if (ownedByOther) continue;
          if (areProtectedDistinctConcepts(stripped || basic, sib)) continue;
          expandedTerms.add(sib);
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
      }
    }

    // Build semantic frames from explicit terms + expanded regional forms (deduplicated)
    const frameSigs = new Set<string>();
    const frames: SemanticFrame[] = [];
    const labelFrame = buildSemanticFrame(
      answer.label,
      normalizeSpanishBasic,
      singularizeSpanishToken
    );

    const frameSeeds = new Set<string>([answer.label, ...answer.synonyms, ...expandedTerms]);
    for (const term of frameSeeds) {
      const f = buildSemanticFrame(term, normalizeSpanishBasic, singularizeSpanishToken);
      if (f.isEmpty) continue;
      const sig = `${f.isNegated ? '1' : '0'}|${f.isReflexive ? '1' : '0'}|${f.verbLemmas.join(',')}|${f.objectTokens.join(',')}`;
      if (!frameSigs.has(sig)) {
        frameSigs.add(sig);
        frames.push(f);
      }
    }

    const allSurfaceForms = Array.from(new Set([...exactForms, ...singularForms]));
    return { answer, exactForms, singularForms, allSurfaceForms, frames, labelFrame };
  });
}

const MAX_CANDIDATE_CACHE = 3000;
const QUESTION_CANDIDATES_CACHE = new Map<string, CandidateEntry[]>();

export function clearT5iMatcherCache(): void {
  QUESTION_CANDIDATES_CACHE.clear();
}

function getCandidatesForQuestion(question: T5iQuestion): CandidateEntry[] {
  let cached = QUESTION_CANDIDATES_CACHE.get(question.id);
  if (!cached) {
    cached = buildQuestionCandidates(question);
    if (QUESTION_CANDIDATES_CACHE.size >= MAX_CANDIDATE_CACHE) {
      const oldestKey = QUESTION_CANDIDATES_CACHE.keys().next().value;
      if (oldestKey) QUESTION_CANDIDATES_CACHE.delete(oldestKey);
    }
    QUESTION_CANDIDATES_CACHE.set(question.id, cached);
  }
  return cached;
}

export interface T5iMatchResult {
  matched: boolean;
  answer: T5iRankedAnswer | null;
  canonicalId: string | null;
  matchType: 'EXACT' | 'SYNONYM_SINGULAR' | 'SEMANTIC_FRAME' | 'TYPO' | 'PHRASE_CONTAINS' | 'NONE';
  matchedByTypo: boolean;
  ambiguous: boolean;
  ambiguousCandidateIds: string[];
  normalizedInput: string;
}

/**
 * Context-aware 5-layer Spanish answer matcher.
 * Priority tiers (never lets a weaker tier override a stronger tier):
 *  1. Exact normalized match (case, accents, punctuation, leading article, loanword variant)
 *  2. Singular/plural canonical match across explicit & regional synonyms
 *  3. Semantic frame equivalence (verb morphology, reflexive/object separation,
 *     scoped verb synonyms, polarity/negated-antonym rules, protected distinct concepts)
 *  4. Conservative phrase-boundary match (guarded by semantic safety gate)
 *  5. Conservative Damerau-Levenshtein typo tolerance (guarded by semantic safety gate, refuses ties)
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

  // Tier 1: Exact normalized match (preserves negation because NEGATION_TOKENS are never stripped)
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

  // Build input SemanticFrame once for Tiers 3, 4, and 5
  const inputFrame = buildSemanticFrame(
    rawInput,
    normalizeSpanishBasic,
    singularizeSpanishToken
  );

  // Tier 3: Semantic Frame Equivalence (morphology, reflexive vs object, scoped verb synonyms,
  //         polarity & negated-antonym rules, protected distinct-concept rejection)
  if (!inputFrame.isEmpty) {
    const scoredFrames: Array<{ entry: CandidateEntry; score: number }> = [];

    for (const c of candidates) {
      let bestScore = 0;
      let rejectedByLabel = false;

      // Always guard against contradicting the canonical display label itself
      // (e.g., label="Echar cortina" must NEVER be matched by "Abrir cortinas" or "Bajar persiana")
      if (!c.labelFrame.isEmpty) {
        const labelCheck = evaluateSemanticFrameEquivalence(inputFrame, c.labelFrame);
        if (labelCheck.equivalent && labelCheck.score > bestScore) {
          bestScore = labelCheck.score;
        }
        if (
          !labelCheck.equivalent &&
          (labelCheck.reason === 'antonym_conflict' ||
            labelCheck.reason === 'polarity_mismatch' ||
            labelCheck.reason === 'object_conflict' ||
            labelCheck.reason.startsWith('distinct_action:'))
        ) {
          rejectedByLabel = true;
        }
      }

      if (!rejectedByLabel) {
        for (const f of c.frames) {
          const ev = evaluateSemanticFrameEquivalence(inputFrame, f);
          if (ev.equivalent && ev.score > bestScore) {
            bestScore = ev.score;
          }
        }
      } else {
        // Only allow overriding a labelFrame rejection if an explicit synonym EXACTLY matches
        // the input's frame (e.g. a legitimate negated-antonym synonym like "no abrir la boca")
        for (const f of c.frames) {
          const ev = evaluateSemanticFrameEquivalence(inputFrame, f);
          if (ev.equivalent && (ev.reason === 'exact_frame' || ev.reason === 'negated_antonym') && ev.score > bestScore) {
            bestScore = ev.score;
          }
        }
      }

      if (bestScore >= 0.8) {
        scoredFrames.push({ entry: c, score: bestScore });
      }
    }

    if (scoredFrames.length > 0) {
      scoredFrames.sort((a, b) => b.score - a.score);
      const topScore = scoredFrames[0].score;
      const topHits = scoredFrames.filter((s) => topScore - s.score <= 0.03);
      if (topHits.length === 1) {
        return {
          matched: true,
          answer: topHits[0].entry.answer,
          canonicalId: topHits[0].entry.answer.id,
          matchType: 'SEMANTIC_FRAME',
          matchedByTypo: false,
          ambiguous: false,
          ambiguousCandidateIds: [],
          normalizedInput: singularKey || stripped || basic,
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
        normalizedInput: singularKey || stripped || basic,
      };
    }
  }

  // Tier 4: Conservative phrase-boundary match (guarded by semantic safety gate!)
  // Only triggers when player wrote >=2 meaningful words, a synonym appears intact,
  // AND there is zero polarity/antonym/protected-concept/reflexive-object conflict.
  const inputTokens = singularKey
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  if (inputTokens.length >= 2 && inputTokens.length <= 6) {
    const paddedInput = ` ${singularKey} `;
    const phraseScores: Array<{ entry: CandidateEntry; matchLen: number; extraTokens: number }> = [];

    for (const c of candidates) {
      // Semantic safety gate: never match "abrir las cortinas" onto "cortina"
      // or "la ropa se quema" onto "la ropa se arruga"!
      if (!inputFrame.isEmpty && !c.labelFrame.isEmpty && !isSemanticGateSafe(inputFrame, c.labelFrame)) {
        continue;
      }

      let bestLen = 0;
      let bestExtra = Infinity;
      for (const form of c.singularForms) {
        if (form.length < 4) continue;
        if (paddedInput.includes(` ${form} `)) {
          const formFrame = buildSemanticFrame(
            form,
            normalizeSpanishBasic,
            singularizeSpanishToken
          );
          if (!inputFrame.isEmpty && !formFrame.isEmpty && !isSemanticGateSafe(inputFrame, formFrame)) {
            continue;
          }
          const formTokens = form
            .split(' ')
            .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
          const extraTokens = Math.max(0, inputTokens.length - formTokens.length);
          if (extraTokens > 1 && formTokens.length === 1) continue;
          if (extraTokens > 2) continue;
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

  // Tier 5: Conservative typo tolerance (Damerau-Levenshtein)
  // Refuses ultra-short inputs, polarity/antonym conflicts, protected distinct concepts, and ties.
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
        // Never allow typo distance to flip polarity ("no ..." vs affirmative)
        const formNeg = form.split(' ').some((t) => NEGATION_TOKENS.has(t));
        if (formNeg !== inputFrame.isNegated) continue;

        const allowed = getAllowedTypoDistance(form.length, typoQuery.length);
        if (allowed <= 0) continue;
        const d = damerauLevenshtein(typoQuery, form);
        if (d <= allowed) {
          // Guard against typo collapsing two protected distinct concepts (e.g., "cama"->"casa" already blocked by len<=4,
          // and e.g. "bota"->"bata" blocked; also check frame safety if query is a known word/verb!)
          const formFrame = buildSemanticFrame(
            form,
            normalizeSpanishBasic,
            singularizeSpanishToken
          );
          if (
            !inputFrame.isEmpty &&
            !formFrame.isEmpty &&
            !isTypoGateSafe(inputFrame, formFrame)
          ) {
            continue;
          }
          // Never allow 1-char edit between two different real verbs/actions ("quemar" vs "quedar"!)
          if (
            inputFrame.verbLemmas.length > 0 &&
            formFrame.verbLemmas.length > 0 &&
            inputFrame.verbLemmas.join(',') !== formFrame.verbLemmas.join(',') &&
            d === 1 &&
            typoQuery.length <= 7
          ) {
            continue;
          }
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
