import {
  TRIVIAL_CATEGORIES,
  type TrivialConcreteCategoryId,
  type TrivialConfig,
  type TrivialPoolInfo,
  type TrivialQuestion,
} from '../../types/trivialBattle';

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getActiveCategories(config: TrivialConfig): TrivialConcreteCategoryId[] {
  if (config.useAllCategories || config.categories.length === 0) {
    return TRIVIAL_CATEGORIES.map((c) => c.id);
  }
  const validSet = new Set<TrivialConcreteCategoryId>(TRIVIAL_CATEGORIES.map((c) => c.id));
  const unique = Array.from(new Set(config.categories.filter((c) => validSet.has(c))));
  return unique.length > 0 ? unique : TRIVIAL_CATEGORIES.map((c) => c.id);
}

export function getEligibleQuestions(
  allQuestions: TrivialQuestion[],
  config: TrivialConfig
): TrivialQuestion[] {
  const activeCats = new Set(getActiveCategories(config));
  return allQuestions.filter((q) => {
    if (!activeCats.has(q.category)) return false;
    if (config.difficulty !== 'mixed' && q.difficulty !== config.difficulty) return false;
    return true;
  });
}

export function computeTrivialPoolInfo(
  allQuestions: TrivialQuestion[],
  config: TrivialConfig
): TrivialPoolInfo {
  const eligibleCount = getEligibleQuestions(allQuestions, config).length;
  const requestedCount = config.totalQuestions;
  const actualCount = Math.min(requestedCount, eligibleCount);
  const shortageNotice =
    eligibleCount < requestedCount
      ? `Solo hay ${eligibleCount} ${eligibleCount === 1 ? 'pregunta disponible' : 'preguntas disponibles'} con estas categorías y dificultad. La partida usará ${actualCount} sin repetir ninguna.`
      : null;
  return { eligibleCount, requestedCount, actualCount, shortageNotice };
}

/**
 * Selects a balanced, shuffled set of unique questions across the active categories:
 * - Round-robin allocation across selected categories so no single category dominates.
 * - Prefers questions NOT in recentQuestionIds; falls back cleanly without repeating within the match.
 * - Shuffles answer option order per question while remapping correctIndex accurately.
 * - Never silently repeats questions when the eligible pool is smaller than requestedCount.
 */
export function selectMatchQuestions(
  allQuestions: TrivialQuestion[],
  config: TrivialConfig,
  recentQuestionIds: string[] = [],
  rng: () => number = Math.random
): { questions: TrivialQuestion[]; poolInfo: TrivialPoolInfo } {
  const activeCats = getActiveCategories(config);
  const eligible = getEligibleQuestions(allQuestions, config);
  const poolInfo = computeTrivialPoolInfo(allQuestions, config);

  const recentSet = new Set(recentQuestionIds);
  const byCategory = new Map<TrivialConcreteCategoryId, TrivialQuestion[]>();

  for (const cat of activeCats) {
    const catItems = eligible.filter((q) => q.category === cat);
    const fresh = shuffleInPlace(
      catItems.filter((q) => !recentSet.has(q.id)),
      rng
    );
    const older = shuffleInPlace(
      catItems.filter((q) => recentSet.has(q.id)),
      rng
    );
    byCategory.set(cat, [...fresh, ...older]);
  }

  const orderedCats = shuffleInPlace([...activeCats], rng);
  const chosen: TrivialQuestion[] = [];
  const usedIds = new Set<string>();

  // Round-robin across categories until we hit actualCount or exhaust all pools
  let madeProgress = true;
  while (chosen.length < poolInfo.actualCount && madeProgress) {
    madeProgress = false;
    for (const cat of orderedCats) {
      if (chosen.length >= poolInfo.actualCount) break;
      const bucket = byCategory.get(cat);
      if (!bucket) continue;
      while (bucket.length > 0) {
        const candidate = bucket.shift()!;
        if (usedIds.has(candidate.id)) continue;
        usedIds.add(candidate.id);
        chosen.push(shuffleQuestionOptions(candidate, rng));
        madeProgress = true;
        break;
      }
    }
  }

  // Final shuffle so category order isn't predictable in consecutive rounds
  shuffleInPlace(chosen, rng);

  return { questions: chosen, poolInfo };
}

/**
 * Randomly permutes the 4 option slots so correct answers are evenly distributed
 * across A/B/C/D while preserving exact correctIndex mapping.
 */
export function shuffleQuestionOptions(
  q: TrivialQuestion,
  rng: () => number = Math.random
): TrivialQuestion {
  const indices: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];
  shuffleInPlace(indices, rng);
  const newOptions: [string, string, string, string] = [
    q.options[indices[0]],
    q.options[indices[1]],
    q.options[indices[2]],
    q.options[indices[3]],
  ];
  const newCorrectIndex = indices.indexOf(q.correctIndex) as 0 | 1 | 2 | 3;
  return {
    ...q,
    options: newOptions,
    correctIndex: newCorrectIndex,
  };
}
