import type {
  TrivialConcreteCategoryId,
  TrivialDifficulty,
  TrivialQuestion,
} from '../../types/trivialBattle';

/** Compact tuple format to keep the 1,500+ question bank crisp, readable, and maintainable. */
export type TrivialQuestionTuple = [
  difficulty: TrivialDifficulty,
  question: string,
  options: [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  explanation: string,
  source?: string,
];

/**
 * Deterministic expansion helper that creates stable, unique IDs per category.
 * Option order is preserved here; the server shuffles option positions per match/round
 * when delivering questions while tracking the exact new correctIndex authoritatively.
 */
export function buildTrivialCategoryQuestions(
  category: TrivialConcreteCategoryId,
  prefix: string,
  tuples: TrivialQuestionTuple[]
): TrivialQuestion[] {
  return tuples.map((tuple, idx) => ({
    id: `tb_${prefix}_${String(idx + 1).padStart(3, '0')}`,
    category,
    difficulty: tuple[0],
    question: tuple[1].trim(),
    options: [
      tuple[2][0].trim(),
      tuple[2][1].trim(),
      tuple[2][2].trim(),
      tuple[2][3].trim(),
    ] as [string, string, string, string],
    correctIndex: tuple[3],
    explanation: tuple[4].trim(),
    ...(tuple[5] ? { source: tuple[5].trim() } : {}),
  }));
}
