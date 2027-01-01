import {
  ALTO_BASE_LETTERS,
  ALTO_CATEGORIES_PER_MATCH,
  type AltoCategoryDef,
  type AltoThemeGroup,
} from '../../types/altoElLapiz';
import { ALTO_CATEGORIES } from './categories';
import { getAltoLexiconMap } from './lexicon';

const CORE_THEME_GROUPS: AltoThemeGroup[] = [
  'names',
  'places',
  'nature',
  'food',
  'objects',
  'entertainment',
];

const MAX_PER_THEME_GROUP = 2;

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
 * the selected categories. Ensures every round letter is reasonably playable
 * with multiple valid answers across most categories.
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

  // Require at least 9 out of 10 categories with valid answers, at least 6 with
  // multiple options, and strong overall variety so no round feels frustrating.
  const minCategories = Math.min(categories.length, 9);
  const minRichCategories = Math.min(categories.length, 6);
  const isFeasible =
    categoriesWithAnswers >= minCategories &&
    categoriesWithRichAnswers >= minRichCategories &&
    totalEntries >= Math.max(18, categories.length * 2.2);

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
 * that makes most categories too difficult or lacks multiple valid answers.
 */
export function getFeasibleLettersForCategories(categories: AltoCategoryDef[]): string[] {
  const scored = ALTO_BASE_LETTERS.map((l) => evaluateLetterFeasibility(l, categories));
  const strictFeasible = scored.filter((s) => s.isFeasible).map((s) => s.letter);

  if (strictFeasible.length >= 12) return strictFeasible;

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
 * Selects exactly 10 unique, classic, family-friendly categories for a match:
 * - Zero duplicate categories
 * - Zero conflicting near-identical categories (same `conflictGroup`)
 * - Balanced mix across names, places, nature/animals, food, objects, and entertainment
 *   (at least 1 from every pillar, at most 2 from any single pillar)
 * - Avoids matching recently used category combinations
 * - Guarantees ample playable letters (>= 12)
 */
export function selectMatchCategories(
  recentSignatures: string[] = [],
  rng: () => number = Math.random
): AltoCategoryDef[] {
  const recentSet = new Set(recentSignatures);
  const lexicons = getAltoLexiconMap();

  // Only include categories with solid overall local coverage
  const healthyPool = ALTO_CATEGORIES.filter((cat) => {
    const lex = lexicons.get(cat.id);
    return (lex?.entries.length || 0) >= 35;
  });

  const pool = healthyPool.length >= ALTO_CATEGORIES_PER_MATCH ? healthyPool : ALTO_CATEGORIES;

  let bestCandidate: AltoCategoryDef[] = [];
  let bestOverlap = Infinity;

  const recentIds = new Set(
    recentSignatures.slice(-1).flatMap((sig) => sig.split(',').filter(Boolean))
  );

  for (let attempt = 0; attempt < 60; attempt++) {
    const chosen: AltoCategoryDef[] = [];
    const usedGroups = new Set<string>();
    const usedIds = new Set<string>();
    const groupCounts = new Map<AltoThemeGroup, number>();

    const canPick = (cat: AltoCategoryDef): boolean => {
      if (usedIds.has(cat.id)) return false;
      if (cat.conflictGroup && usedGroups.has(cat.conflictGroup)) return false;
      if (cat.themeGroup && (groupCounts.get(cat.themeGroup) || 0) >= MAX_PER_THEME_GROUP) {
        return false;
      }
      return true;
    };

    const addCat = (cat: AltoCategoryDef) => {
      chosen.push(cat);
      usedIds.add(cat.id);
      if (cat.conflictGroup) usedGroups.add(cat.conflictGroup);
      if (cat.themeGroup) {
        groupCounts.set(cat.themeGroup, (groupCounts.get(cat.themeGroup) || 0) + 1);
      }
    };

    // Pass 1: Guarantee 1 classic category from each of the 6 core pillars
    for (const pillar of shuffle(CORE_THEME_GROUPS, rng)) {
      const candidates = shuffle(
        pool.filter((cat) => cat.themeGroup === pillar && canPick(cat)),
        rng
      );
      if (candidates.length > 0) addCat(candidates[0]);
    }

    // Pass 2: Fill remaining slots up to 10 while keeping max 2 per pillar & no conflicts
    for (const cat of shuffle(pool, rng)) {
      if (chosen.length >= ALTO_CATEGORIES_PER_MATCH) break;
      if (!canPick(cat)) continue;
      addCat(cat);
    }

    // Keep natural classic reading order by shuffling slightly or sorting by pillar order
    if (chosen.length !== ALTO_CATEGORIES_PER_MATCH) continue;

    // Order chosen categories by familiar paper-and-pencil pillar flow
    const pillarOrder = new Map(CORE_THEME_GROUPS.map((g, i) => [g, i]));
    chosen.sort((a, b) => {
      const pa = a.themeGroup ? (pillarOrder.get(a.themeGroup) ?? 99) : 99;
      const pb = b.themeGroup ? (pillarOrder.get(b.themeGroup) ?? 99) : 99;
      return pa - pb;
    });

    const sig = buildCategoriesSignature(chosen);
    const feasibleCount = getFeasibleLettersForCategories(chosen).length;
    if (feasibleCount < 12) continue;

    if (!recentSet.has(sig)) {
      const overlap = chosen.filter((c) => recentIds.has(c.id)).length;
      if (overlap <= 5 || attempt >= 30) {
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
