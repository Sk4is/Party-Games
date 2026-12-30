import type {
  RarisimoAnswerOption,
  RarisimoClarificationCandidate,
  RarisimoMatchResult,
  RarisimoQuestionRecord,
} from '../../types/rarisimo';

const LEADING_ARTICLES = /^(el|la|los|las|un|una|unos|unas)\s+/;

/** Contextual Spain / LatAm equivalences & abbreviations mapped to normalized tokens */
const GLOBAL_EQUIVALENCES: Record<string, string> = {
  'ee uu': 'estados unidos',
  'eeuu': 'estados unidos',
  'e u a': 'estados unidos',
  'eua': 'estados unidos',
  'usa': 'estados unidos',
  'u s a': 'estados unidos',
  'estados unidos de america': 'estados unidos',
  'uk': 'reino unido',
  'u k': 'reino unido',
  'gran bretana': 'reino unido',
  'inglaterra': 'reino unido',
  'holanda': 'paises bajos',
  'rd': 'republica dominicana',
  'cdmx': 'ciudad de mexico',
  'df': 'ciudad de mexico',
  'mexico df': 'ciudad de mexico',
  'caba': 'buenos aires',
  'nyc': 'nueva york',
  'movil': 'telefono movil',
  'celular': 'telefono movil',
  'smartphone': 'telefono movil',
  'telefono inteligente': 'telefono movil',
  'computadora': 'ordenador',
  'computador': 'ordenador',
  'pc': 'ordenador',
  'laptop': 'ordenador',
  'portatil': 'ordenador',
  'lentes': 'gafas',
  'anteojos': 'gafas',
  'espejuelos': 'gafas',
  'palta': 'aguacate',
  'papa': 'patata',
  'durazno': 'melocoton',
  'frutilla': 'fresa',
  'elote': 'maiz',
  'choclo': 'maiz',
  'anana': 'pina',
  'patilla': 'sandia',
  'zapallo': 'calabaza',
  'auyama': 'calabaza',
  'banana': 'platano',
  'banano': 'platano',
  'cambur': 'platano',
  'guineo': 'platano',
  'jitomate': 'tomate',
  'heladera': 'nevera',
  'refrigerador': 'nevera',
  'frigorifico': 'nevera',
  'refri': 'nevera',
  'foco': 'bombilla',
  'birome': 'boligrafo',
  'lapicera': 'boligrafo',
  'boli': 'boligrafo',
  'engrapadora': 'grapadora',
  'abrochadora': 'grapadora',
  'basquet': 'baloncesto',
  'basquetbol': 'baloncesto',
  'basketball': 'baloncesto',
  'soccer': 'futbol',
  'balompie': 'futbol',
  'voley': 'voleibol',
  'volley': 'voleibol',
  'ping pong': 'tenis de mesa',
  'pingpong': 'tenis de mesa',
  'alacran': 'escorpion',
  'carpincho': 'capibara',
  'zorrillo': 'mofeta',
  'picaflor': 'colibri',
  'chelo': 'violonchelo',
  'cello': 'violonchelo',
  'saxo': 'saxofon',
  'mejico': 'mexico',
  'tungsteno': 'wolframio',
};

export function normalizeRarisimoText(raw: string): string {
  if (!raw) return '';
  let s = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`´"“”«»()[\]{}]/g, ' ')
    .replace(/[.,;:!?¿¡/\\|_+*=~@#%^&<>]/g, ' ')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Handle dotted abbreviations such as "ee. uu."
  s = s.replace(/\bee uu\b/g, 'eeuu');
  return s;
}

export function stripLeadingArticle(normalized: string): string {
  return normalized.replace(LEADING_ARTICLES, '').trim();
}

export function getCanonicalLetter(label: string): string {
  const norm = stripLeadingArticle(normalizeRarisimoText(label));
  return norm.charAt(0).toUpperCase();
}

/** Simple Spanish singularization for conservative matching */
function toSingular(token: string): string {
  if (token.length <= 4) return token;
  if (token.endsWith('ces') && token.length > 5) return token.slice(0, -3) + 'z';
  if (token.endsWith('es') && /[lndrjsz]es$/.test(token)) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && !token.endsWith('is') && !token.endsWith('us')) {
    return token.slice(0, -1);
  }
  return token;
}

/** Damerau-Levenshtein distance for catching transpositions and minor typos */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - damerauLevenshtein(a, b) / maxLen;
}

function expandVariants(norm: string): string[] {
  const set = new Set<string>();
  const clean = norm.trim();
  if (!clean) return [];
  set.add(clean);
  const noArt = stripLeadingArticle(clean);
  if (noArt) set.add(noArt);

  const equiv = GLOBAL_EQUIVALENCES[clean] || GLOBAL_EQUIVALENCES[noArt];
  if (equiv) {
    set.add(equiv);
    const equivNoArt = stripLeadingArticle(equiv);
    if (equivNoArt) set.add(equivNoArt);
  }

  // Also singularize last token for plural entries (e.g., "girasoles" -> "girasol", "sartenes" -> "sarten")
  for (const item of Array.from(set)) {
    const parts = item.split(' ');
    const last = parts[parts.length - 1];
    const sing = toSingular(last);
    if (sing !== last) {
      parts[parts.length - 1] = sing;
      set.add(parts.join(' '));
    }
  }

  return Array.from(set);
}

/**
 * Check if input explicitly violates a starting-letter question constraint
 * so we can give a clear, actionable Spanish explanation.
 */
function checkStartingLetterHint(question: RarisimoQuestionRecord, normalizedInput: string): string | null {
  const match = question.constraintHint.match(/Empieza por la letra ([A-ZÑ])/i);
  if (!match) return null;
  const required = match[1].toUpperCase();
  const stripped = stripLeadingArticle(normalizedInput);
  if (!stripped) return null;
  const got = stripped.charAt(0).toUpperCase();
  if (got !== required) {
    return `Tu respuesta empieza por "${got}", pero esta pregunta pide una respuesta que empiece por "${required}".`;
  }
  return null;
}

/**
 * Detect iconic chronological misconceptions so players receive a helpful historical
 * explanation and can retry immediately instead of a vague rejection.
 */
function checkHistoricalPeriodMisconception(
  question: RarisimoQuestionRecord,
  normalizedInput: string,
): string | null {
  if (question.configKey !== 'his_battles:antiguedad') return null;

  const medievalMatches = [
    {
      terms: ['cien anos', '100 anos', 'guerra de los cien anos', 'batalla de los cien anos'],
      msg: 'La Guerra de los Cien Años es un conflicto medieval (siglos XIV–XV), no una batalla de la Antigüedad. ¡Prueba otra!',
    },
    {
      terms: ['hastings', 'batalla de hastings', 'navas de tolos', 'covadonga', 'agincourt', 'azincourt', 'bannockburn', 'cruzadas'],
      msg: 'Ese conflicto pertenece a la Edad Media, no a la Antigüedad (antes del siglo V d. C.). ¡Prueba otra batalla!',
    },
  ];

  const modernOrContemporary = [
    {
      terms: ['waterloo', 'stalingrado', 'normandia', 'dia d', 'trafalgar', 'verdun', 'somme', 'gettysburg', 'midway', 'austerlitz', 'bailen', 'ayacucho', 'boyaca'],
      msg: 'Esa batalla es de la Edad Contemporánea, no de la Antigüedad. ¡Prueba una anterior al siglo V d. C.!',
    },
    {
      terms: ['lepanto', 'pavia', 'rocroi', 'treinta anos', 'guerra de los treinta anos'],
      msg: 'Ese conflicto pertenece a la Edad Moderna, no a la Antigüedad. ¡Prueba otra batalla!',
    },
  ];

  for (const rule of [...medievalMatches, ...modernOrContemporary]) {
    if (rule.terms.some((t) => normalizedInput.includes(t))) {
      return rule.msg;
    }
  }
  return null;
}

export function matchRarisimoAnswer(
  question: RarisimoQuestionRecord,
  rawInput: string,
): RarisimoMatchResult {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length < 1) {
    return {
      status: 'INVALID',
      autoCorrected: false,
      reason: 'Escribe una respuesta antes de enviarla.',
    };
  }

  const normInput = normalizeRarisimoText(trimmed);
  if (!normInput) {
    return {
      status: 'INVALID',
      autoCorrected: false,
      reason: 'Introduce texto válido con letras o números.',
    };
  }

  const inputVariants = expandVariants(normInput);

  // 1. Exact canonical match (flag autoCorrected if accents/diacritics differed from canonical spelling, e.g. "Paléncia" -> "Palencia")
  for (const ans of question.answers) {
    const canonNorm = normalizeRarisimoText(ans.label);
    const canonNoArt = stripLeadingArticle(canonNorm);
    if (normInput === canonNorm || stripLeadingArticle(normInput) === canonNoArt) {
      const lowerRaw = trimmed.toLowerCase().replace(/\s+/g, ' ');
      const lowerLabel = ans.label.toLowerCase().replace(/\s+/g, ' ');
      const rawStripped = stripLeadingArticle(lowerRaw);
      const labelStripped = stripLeadingArticle(lowerLabel);
      const accentCorrected = lowerRaw !== lowerLabel && rawStripped !== labelStripped;
      return {
        status: 'VALID',
        answer: ans,
        autoCorrected: accentCorrected,
        correctedFrom: accentCorrected ? trimmed : undefined,
      };
    }
  }

  // 0. Helpful historical era misconception check before fuzzy matching
  const eraMistake = checkHistoricalPeriodMisconception(question, normInput);
  if (eraMistake) {
    return {
      status: 'INVALID',
      autoCorrected: false,
      reason: eraMistake,
    };
  }

  // 2. Exact alias or regional synonym match
  for (const ans of question.answers) {
    const canonVariants = new Set<string>([
      ...expandVariants(normalizeRarisimoText(ans.label)),
      ...ans.aliases.flatMap((al) => expandVariants(normalizeRarisimoText(al))),
    ]);
    for (const v of inputVariants) {
      if (canonVariants.has(v)) {
        const lowerRaw = trimmed.toLowerCase().replace(/\s+/g, ' ');
        const lowerLabel = ans.label.toLowerCase().replace(/\s+/g, ' ');
        const diffLabel =
          stripLeadingArticle(lowerRaw) !== stripLeadingArticle(lowerLabel);
        return {
          status: 'VALID',
          answer: ans,
          autoCorrected: diffLabel,
          correctedFrom: diffLabel ? trimmed : undefined,
        };
      }
    }
  }

  // 3. Conservative fuzzy matching (Damerau-Levenshtein) with strict ambiguity & confusable guardrails
  const scoredCandidates: {
    answer: RarisimoAnswerOption;
    matchedForm: string;
    dist: number;
    sim: number;
    sameFirstLetter: boolean;
  }[] = [];

  const targetInput = stripLeadingArticle(normInput);

  for (const ans of question.answers) {
    const forms = [
      normalizeRarisimoText(ans.label),
      stripLeadingArticle(normalizeRarisimoText(ans.label)),
      ...ans.aliases.map((al) => stripLeadingArticle(normalizeRarisimoText(al))),
    ].filter((f) => f.length >= 2);

    let bestDist = Infinity;
    let bestSim = 0;
    let bestForm = '';

    for (const form of forms) {
      // Never fuzzy-match very short 1-2 char abbreviations (e.g. H, O, PC, TV)
      if (form.length <= 2 || targetInput.length <= 2) continue;
      const dist = damerauLevenshtein(targetInput, form);
      const sim = similarity(targetInput, form);
      if (dist < bestDist || (dist === bestDist && sim > bestSim)) {
        bestDist = dist;
        bestSim = sim;
        bestForm = form;
      }
    }

    const maxAllowedDist =
      targetInput.length <= 4 ? 1 : targetInput.length <= 8 ? 2 : 3;

    if (bestDist <= maxAllowedDist && bestSim >= 0.72) {
      scoredCandidates.push({
        answer: ans,
        matchedForm: bestForm,
        dist: bestDist,
        sim: bestSim,
        sameFirstLetter: targetInput.charAt(0) === bestForm.charAt(0),
      });
    }
  }

  scoredCandidates.sort((a, b) => {
    if (b.sim !== a.sim) return b.sim - a.sim;
    if (a.sameFirstLetter !== b.sameFirstLetter) return a.sameFirstLetter ? -1 : 1;
    return a.dist - b.dist;
  });

  if (scoredCandidates.length > 0) {
    const best = scoredCandidates[0];
    const second = scoredCandidates[1];

    // Guardrail: never silently morph across different first letters when another valid option is nearby (e.g. Palencia vs Valencia)
    const firstLetterMismatchWithCloseOption =
      !best.sameFirstLetter &&
      !!second &&
      second.answer.id !== best.answer.id &&
      second.dist <= 2;

    // Also avoid silently replacing one proper noun with another when first letter differs and distance is >= 1
    const riskyFirstLetterSwap = !best.sameFirstLetter && best.dist >= 1;

    // Ambiguous if two different answers are very close to the player's text
    const isAmbiguous =
      firstLetterMismatchWithCloseOption ||
      (!!second &&
        second.answer.id !== best.answer.id &&
        (best.sim - second.sim < 0.14 || Math.abs(best.dist - second.dist) <= 0));

    if (isAmbiguous) {
      const candidates: RarisimoClarificationCandidate[] = [];
      const seen = new Set<string>();
      for (const c of scoredCandidates) {
        if (seen.has(c.answer.id)) continue;
        seen.add(c.answer.id);
        candidates.push({ answerId: c.answer.id, label: c.answer.label });
        if (candidates.length >= 3) break;
      }
      return {
        status: 'NEEDS_CLARIFICATION',
        autoCorrected: false,
        reason: 'Tu respuesta se parece a varias opciones válidas. Confirma cuál querías decir:',
        candidates,
      };
    }

    // High-confidence unambiguous typo (same first letter, clearly beats second option)
    const clearlyDominant =
      !second || second.answer.id === best.answer.id || best.sim - second.sim >= 0.14;
    if (
      !riskyFirstLetterSwap &&
      clearlyDominant &&
      (best.dist === 1 || best.sim >= 0.77)
    ) {
      return {
        status: 'VALID',
        answer: best.answer,
        autoCorrected: true,
        correctedFrom: trimmed,
      };
    }

    // Moderate-confidence typo or first-letter swap -> ask confirmation without losing original timestamp
    return {
      status: 'NEEDS_CLARIFICATION',
      autoCorrected: false,
      reason: `¿Querías decir ${best.answer.label}?`,
      candidates: [{ answerId: best.answer.id, label: best.answer.label }],
    };
  }

  // 4. Explain constraint failure
  const letterError = checkStartingLetterHint(question, normInput);
  if (letterError) {
    return {
      status: 'INVALID',
      autoCorrected: false,
      reason: letterError,
    };
  }

  // 5. Distinguish CONFIRMED INVALID (complete universe) vs UNVERIFIED (open question)
  if (question.isCompleteUniverse) {
    return {
      status: 'INVALID',
      autoCorrected: false,
      reason: 'Esa respuesta no cumple la pregunta. ¡Prueba otra!',
    };
  }

  return {
    status: 'UNVERIFIED',
    autoCorrected: false,
    reason: 'No hemos podido comprobarla. Prueba otra o solicita revisión.',
  };
}
