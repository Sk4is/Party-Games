import type {
  QdCategoryId,
  QdConfig,
  QdDifficulty,
  QdPoolInfo,
  QdQuestion,
} from '../../types/queDirias';

function secureShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getEligibleQdQuestions(
  bank: QdQuestion[],
  config: Pick<QdConfig, 'difficulty' | 'questionType'>
): QdQuestion[] {
  return bank.filter((q) => {
    if (config.questionType !== 'mixed' && q.type !== config.questionType) {
      return false;
    }
    if (config.difficulty !== 'mixed' && q.difficulty !== config.difficulty) {
      return false;
    }
    return true;
  });
}

export function computeQdPoolInfo(
  bank: QdQuestion[],
  config: Pick<QdConfig, 'totalQuestions' | 'difficulty' | 'questionType'>
): QdPoolInfo {
  const eligible = getEligibleQdQuestions(bank, config);
  const requestedCount = config.totalQuestions;
  const actualCount = Math.min(requestedCount, eligible.length);
  const shortageNotice =
    actualCount < requestedCount
      ? `Solo hay ${eligible.length} preguntas disponibles con este filtro; se jugarán ${actualCount}.`
      : null;

  return {
    eligibleCount: eligible.length,
    requestedCount,
    actualCount,
    shortageNotice,
  };
}

/**
 * Selects a balanced, non-repeating match deck of ¿QUÉ DIRÍAS? questions:
 * - Honors host difficulty and questionType filters strictly.
 * - Strongly avoids recently played question IDs across matches.
 * - When questionType === 'mixed', alternates / balances SÍ/NO and MAYOR/MENOR.
 * - Spreads categories evenly across the match so rounds feel varied and fresh.
 * - When difficulty === 'mixed', balances easy / normal / hard.
 */
export function selectQdMatchQuestions(
  bank: QdQuestion[],
  config: QdConfig,
  recentIds: string[] = [],
  rng: () => number = Math.random
): QdQuestion[] {
  const eligible = getEligibleQdQuestions(bank, config);
  if (eligible.length === 0) return [];

  const targetCount = Math.min(config.totalQuestions, eligible.length);
  const recentSet = new Set(recentIds);

  // Split fresh vs recent; prefer fresh first
  const fresh = secureShuffle(
    eligible.filter((q) => !recentSet.has(q.id)),
    rng
  );
  const fallback = secureShuffle(
    eligible.filter((q) => recentSet.has(q.id)),
    rng
  );
  const orderedPool = [...fresh, ...fallback];

  const picked: QdQuestion[] = [];
  const pickedIds = new Set<string>();
  const categoryCount = new Map<QdCategoryId, number>();
  const diffCount = new Map<QdDifficulty, number>();
  let yesNoCount = 0;
  let higherLowerCount = 0;
  const ansCount = {
    yes_no: [0, 0],
    higher_lower: [0, 0],
  };

  // Greedy balanced selection: maximize freshness, balance type, answer side, category, and difficulty
  while (picked.length < targetCount && picked.length < orderedPool.length) {
    const remaining = orderedPool.filter((q) => !pickedIds.has(q.id));
    if (remaining.length === 0) break;

    const wantType =
      config.questionType === 'mixed'
        ? yesNoCount <= higherLowerCount
          ? 'yes_no'
          : 'higher_lower'
        : config.questionType;

    // Sample a slice from the front of fresh-first remaining pool for speed & randomness
    const windowSize = Math.min(remaining.length, 96);
    let best: QdQuestion | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < windowSize; i++) {
      const q = remaining[i];
      const catUses = categoryCount.get(q.category) || 0;
      const diffUses = diffCount.get(q.difficulty) || 0;
      const typePenalty = config.questionType === 'mixed' && q.type !== wantType ? 4.0 : 0;
      const freshPenalty = recentSet.has(q.id) ? 10 : 0;
      const prevCatPenalty =
        picked.length > 0 && picked[picked.length - 1].category === q.category ? 2.5 : 0;
      const diffPenalty = config.difficulty === 'mixed' ? diffUses * 0.6 : 0;
      const otherAns: 0 | 1 = q.correctAnswer === 0 ? 1 : 0;
      const ansImbalance = ansCount[q.type][q.correctAnswer] - ansCount[q.type][otherAns];
      const ansPenalty = ansImbalance > 0 ? ansImbalance * 2.2 : 0;
      const score = freshPenalty + typePenalty + ansPenalty + catUses * 1.8 + prevCatPenalty + diffPenalty + rng() * 0.5;
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    }

    if (!best) best = remaining[0];
    picked.push(best);
    pickedIds.add(best.id);
    categoryCount.set(best.category, (categoryCount.get(best.category) || 0) + 1);
    diffCount.set(best.difficulty, (diffCount.get(best.difficulty) || 0) + 1);
    ansCount[best.type][best.correctAnswer] += 1;
    if (best.type === 'yes_no') yesNoCount++;
    else higherLowerCount++;
  }

  return picked;
}
