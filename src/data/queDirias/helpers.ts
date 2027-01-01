import type { QdCategoryId, QdDifficulty, QdQuestion } from '../../types/queDirias';

/**
 * Compact tuple format for verified SÍ / NO questions:
 * [question, answer (0 = SÍ, 1 = NO), difficulty, explanation, verifiedBasis]
 */
export type YesNoTuple = readonly [
  string,
  0 | 1,
  QdDifficulty,
  string,
  string
];

/**
 * Compact tuple format for hand-crafted MAYOR / MENOR questions:
 * [question, answer (0 = MAYOR, 1 = MENOR), difficulty, explanation, verifiedBasis, optionalComparisonKey]
 */
export type HigherLowerTuple = readonly [
  string,
  0 | 1,
  QdDifficulty,
  string,
  string,
  string?
];

export function buildYesNoPack(
  prefix: string,
  category: QdCategoryId,
  items: readonly YesNoTuple[]
): QdQuestion[] {
  return items.map(([question, correctAnswer, difficulty, explanation, verifiedBasis], idx) => ({
    id: `qd_yn_${prefix}_${String(idx + 1).padStart(3, '0')}`,
    question,
    type: 'yes_no',
    correctAnswer,
    explanation,
    category,
    difficulty,
    verifiedBasis,
  }));
}

export function buildHigherLowerPack(
  prefix: string,
  category: QdCategoryId,
  items: readonly HigherLowerTuple[]
): QdQuestion[] {
  return items.map(([question, correctAnswer, difficulty, explanation, verifiedBasis, comparisonKey], idx) => ({
    id: `qd_hl_${prefix}_${String(idx + 1).padStart(3, '0')}`,
    question,
    type: 'higher_lower',
    correctAnswer,
    explanation,
    category,
    difficulty,
    verifiedBasis,
    comparisonKey,
  }));
}
