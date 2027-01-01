import {
  ALTO_BASE_LETTERS,
  ALTO_CATEGORIES_PER_MATCH,
  type AltoCategoryDef,
} from '../../types/altoElLapiz';
import { ALTO_CATEGORIES } from './categories';
import { getAltoLexiconMap } from './lexicon';

/** Order index for familiar classic reading order across the 16 categories */
const CATEGORY_ORDER_INDEX = new Map(ALTO_CATEGORIES.map((c, i) => [c.id, i]));

/** Letters known to be unusually difficult in Spanish STOP / BASTA across general categories */
const HARD_SPANISH_LETTERS = new Set(['K', 'Q', 'U', 'Y', 'Z']);

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildCategoriesSignature(categories: AltoCategoryDef[]): string {
  return categories
    .map((c) => c.id)
    .sort()
    .join(',');
}

/**
 * Counts how many distinct local example answers exist for a given letter across
 * the selected categories. Used strictly to choose practical, fun round letters
 * (never to validate or reject player answers).
 */
export function evaluateLetterFeasibility(
  letter: string,
  categories: AltoCategoryDef[]
): {
  letter: string;
  categoriesWithAnswers: number;
  categoriesWithRichAnswers: number;
  totalEntries: number;
  isFeasible: boolean;
} {
  const upper = letter.toUpperCase();
  const lexicons = getAltoLexiconMap();
  let categoriesWithAnswers = 0;
  let categoriesWithRichAnswers = 0;
  let totalEntries = 0;

  for (const cat of categories) {
    const lex = lexicons.get(cat.id);
    const count = lex?.countByLetter.get(upper) || 0;
    totalEntries += count;
    if (count >= 1) categoriesWithAnswers += 1;
    if (count >= 2) categoriesWithRichAnswers += 1;
  }

  // Require at least 9/10 categories with example answers, at least 6 with
  // multiple options, and strong overall variety so every round feels fair.
  const minCategories = Math.min(categories.length, 9);
  const minRichCategories = Math.min(categories.length, 6);
  const isFeasible =
    categoriesWithAnswers >= minCategories &&
    categoriesWithRichAnswers >= minRichCategories &&
    totalEntries >= Math.max(20, categories.length * 2.5);

  return {
    letter: upper,
    categoriesWithAnswers,
    categoriesWithRichAnswers,
    totalEntries,
    isFeasible,
  };
}

/**
 * Returns the practical, playable letters for a specific 10-category match.
 * Excludes W, X, Ñ (already excluded from ALTO_BASE_LETTERS) and filters out
 * letters that leave too many categories with almost no common answers.
 */
export function getFeasibleLettersForCategories(categories: AltoCategoryDef[]): string[] {
  const scored = ALTO_BASE_LETTERS.map((l) => evaluateLetterFeasibility(l, categories));
  // Prefer practical Spanish letters that pass strict feasibility
  const strictFeasible = scored
    .filter((s) => s.isFeasible && !HARD_SPANISH_LETTERS.has(s.letter))
    .map((s) => s.letter);

  if (strictFeasible.length >= 12) return strictFeasible;

  // Include any strictly feasible letter (even rarer ones if they truly score well)
  const allStrict = scored.filter((s) => s.isFeasible).map((s) => s.letter);
  if (allStrict.length >= 12) return allStrict;

  // Fallback tier: relax slightly to >= 8/10 categories with answers & >= 18 entries
  const relaxed = scored
    .filter(
      (s) =>
        s.categoriesWithAnswers >= Math.min(categories.length, 8) &&
        s.totalEntries >= 18
    )
    .map((s) => s.letter);

  if (relaxed.length >= 12) return relaxed;

  // Final safety net: keep top 12 letters ranked by coverage & richness
  return scored
    .sort((a, b) => {
      if (b.categoriesWithAnswers !== a.categoriesWithAnswers) {
        return b.categoriesWithAnswers - a.categoriesWithAnswers;
      }
      if (b.categoriesWithRichAnswers !== a.categoriesWithRichAnswers) {
        return b.categoriesWithRichAnswers - a.categoriesWithRichAnswers;
      }
      return b.totalEntries - a.totalEntries;
    })
    .slice(0, 12)
    .map((s) => s.letter);
}

/**
 * Picks the next random letter for a round.
 * Avoids repeating used letters until all feasible letters are exhausted, then
 * cleanly reshuffles (crucial for unlimited mode and long 20+ round matches).
 */
export function pickNextRoundLetter(
  categories: AltoCategoryDef[],
  usedLetters: string[],
  rng: () => number = Math.random
): { letter: string; updatedUsedLetters: string[]; reshuffled: boolean } {
  const feasible = getFeasibleLettersForCategories(categories);
  const usedSet = new Set(usedLetters.map((l) => l.toUpperCase()));
  const lastLetter = usedLetters.length > 0 ? usedLetters[usedLetters.length - 1].toUpperCase() : null;

  let remaining = feasible.filter((l) => !usedSet.has(l));
  let reshuffled = false;
  let nextUsed = [...usedLetters];

  if (remaining.length === 0) {
    reshuffled = true;
    nextUsed = [];
    // Avoid immediate back-to-back repeat across reshuffle boundary
    remaining = feasible.filter((l) => l !== lastLetter);
    if (remaining.length === 0) remaining = [...feasible];
  }

  const chosen = remaining[Math.floor(rng() * remaining.length)];
  nextUsed.push(chosen);
  return { letter: chosen, updatedUsedLetters: nextUsed, reshuffled };
}

/**
 * Uniformly selects 10 distinct categories from the 16-category pool.
 * - Zero duplicate categories in the same match.
 * - No unnecessary pillar quotas or conflict restrictions since all 16
 *   categories are clearly distinct and family-friendly.
 * - Avoids repeating recent match combinations and favors fresh variety
 *   between consecutive matches.
 * - Keeps classic paper-and-pencil reading order.
 * - Guarantees ample playable letters (>= 12).
 */
export function selectMatchCategories(
  recentSignatures: string[] = [],
  rng: () => number = Math.random
): AltoCategoryDef[] {
  const recentSet = new Set(recentSignatures);
  const lexicons = getAltoLexiconMap();

  const healthyPool = ALTO_CATEGORIES.filter((cat) => {
    const lex = lexicons.get(cat.id);
    return (lex?.entries.length || 0) >= 35;
  });
  const pool = healthyPool.length >= ALTO_CATEGORIES_PER_MATCH ? healthyPool : ALTO_CATEGORIES;

  const previousIds = new Set(
    recentSignatures.slice(-1).flatMap((sig) => sig.split(',').filter(Boolean))
  );

  let bestCandidate: AltoCategoryDef[] = [];
  let bestOverlap = Infinity;

  for (let attempt = 0; attempt < 60; attempt++) {
    const chosen = shuffle(pool, rng).slice(0, ALTO_CATEGORIES_PER_MATCH);
    if (chosen.length !== ALTO_CATEGORIES_PER_MATCH) continue;

    // Preserve classic reading order (Nombre -> Apellido -> ... -> Deporte)
    chosen.sort(
      (a, b) => (CATEGORY_ORDER_INDEX.get(a.id) ?? 99) - (CATEGORY_ORDER_INDEX.get(b.id) ?? 99)
    );

    const feasibleCount = getFeasibleLettersForCategories(chosen).length;
    if (feasibleCount < 12) continue;

    const sig = buildCategoriesSignature(chosen);
    const overlap = previousIds.size > 0
      ? chosen.filter((c) => previousIds.has(c.id)).length
      : 0;

    if (!recentSet.has(sig)) {
      // Expected random overlap of 10-of-16 is 6.25; favor <= 7 on early attempts for fresh feel
      if (overlap <= 7 || attempt >= 30) {
        return chosen;
      }
      if (overlap < bestOverlap) {
        bestOverlap = overlap;
        bestCandidate = chosen;
      }
    } else if (bestCandidate.length === 0) {
      bestCandidate = chosen;
    }
  }

  return bestCandidate.length === ALTO_CATEGORIES_PER_MATCH
    ? bestCandidate
    : ALTO_CATEGORIES.slice(0, ALTO_CATEGORIES_PER_MATCH);
}
