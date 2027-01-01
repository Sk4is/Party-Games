import {
  ALTO_BASE_LETTERS,
  ALTO_CATEGORIES_PER_MATCH,
  type AltoCategoryDef,
} from '../../types/altoElLapiz';
import { ALTO_CATEGORIES } from './categories';
import { getAltoLexiconMap } from './lexicon';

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
 * Counts how many distinct local valid answers exist for a given letter across
 * the selected categories. Used to guarantee every round letter is playable and fair.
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

  // Require at least 8 out of 10 categories with local curated answers AND at least 15 total
  // so no match ever draws an impossible or frustrating letter.
  const minCategories = Math.min(categories.length, 8);
  const isFeasible =
    categoriesWithAnswers >= minCategories &&
    totalEntries >= Math.max(12, categories.length * 1.5);

  return {
    letter: upper,
    categoriesWithAnswers,
    categoriesWithRichAnswers,
    totalEntries,
    isFeasible,
  };
}

/**
 * Returns the playable letters for a specific 10-category set.
 * Excludes W, X, Ñ (already excluded from ALTO_BASE_LETTERS) and any letter
 * without ample valid answers across those 10 categories.
 */
export function getFeasibleLettersForCategories(categories: AltoCategoryDef[]): string[] {
  const scored = ALTO_BASE_LETTERS.map((l) => evaluateLetterFeasibility(l, categories));
  const feasible = scored.filter((s) => s.isFeasible).map((s) => s.letter);

  // Safety net: if a very unusual combination narrowed too much, keep top 14 letters by coverage
  if (feasible.length >= 12) return feasible;
  return scored
    .sort((a, b) => {
      if (b.categoriesWithAnswers !== a.categoriesWithAnswers) {
        return b.categoriesWithAnswers - a.categoriesWithAnswers;
      }
      return b.totalEntries - a.totalEntries;
    })
    .slice(0, 14)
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
 * Selects exactly 10 unique categories for a new match:
 * - Zero duplicate categories
 * - Zero conflicting near-identical categories (same `conflictGroup`)
 * - Avoids matching recently used category combinations
 * - Guarantees ample feasible letters (>= 12)
 */
export function selectMatchCategories(
  recentSignatures: string[] = [],
  rng: () => number = Math.random
): AltoCategoryDef[] {
  const recentSet = new Set(recentSignatures);
  const lexicons = getAltoLexiconMap();

  // Only include categories that have solid overall coverage across common letters
  const healthyPool = ALTO_CATEGORIES.filter((cat) => {
    const lex = lexicons.get(cat.id);
    return (lex?.entries.length || 0) >= 35;
  });

  const pool = healthyPool.length >= ALTO_CATEGORIES_PER_MATCH ? healthyPool : ALTO_CATEGORIES;

  let bestCandidate: AltoCategoryDef[] = [];
  let bestOverlap = Infinity;

  const recentIds = new Set(
    recentSignatures.slice(-2).flatMap((sig) => sig.split(',').filter(Boolean))
  );

  for (let attempt = 0; attempt < 40; attempt++) {
    const shuffled = shuffle(pool, rng);
    const chosen: AltoCategoryDef[] = [];
    const usedGroups = new Set<string>();
    const usedIds = new Set<string>();

    for (const cat of shuffled) {
      if (chosen.length >= ALTO_CATEGORIES_PER_MATCH) break;
      if (usedIds.has(cat.id)) continue;
      if (cat.conflictGroup && usedGroups.has(cat.conflictGroup)) continue;
      chosen.push(cat);
      usedIds.add(cat.id);
      if (cat.conflictGroup) usedGroups.add(cat.conflictGroup);
    }

    if (chosen.length !== ALTO_CATEGORIES_PER_MATCH) continue;

    const sig = buildCategoriesSignature(chosen);
    const feasibleCount = getFeasibleLettersForCategories(chosen).length;
    if (feasibleCount < 12) continue;

    if (!recentSet.has(sig)) {
      const overlap = chosen.filter((c) => recentIds.has(c.id)).length;
      if (overlap <= 3) {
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
