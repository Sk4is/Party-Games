import type { T5iCategoryId, T5iQuestion } from '../../../types/top5Imposible';
import { buildEditorialQuestions, type EditorialAnswerTuple, type EditorialQuestionSpec } from '../editorialBuilder';

export type CompactT5iAnswer = string | readonly [label: string, aliases: readonly string[]];
export type CompactT5iRow = readonly [
  id: string,
  category: T5iCategoryId,
  prompt: string,
  answers: readonly CompactT5iAnswer[],
  semanticGroup?: string,
];

/**
 * Converts compact, readable tuple rows into strictly validated T5iQuestion objects.
 * All rows are honestly tagged as `editorial_ranking` (totalResponses/originalCount/percentage = 0).
 */
export function buildCompactT5iPack(rows: readonly CompactT5iRow[]): T5iQuestion[] {
  const specs: EditorialQuestionSpec[] = rows.map(([id, category, prompt, answers]) => ({
    id,
    category,
    prompt,
    familyFriendly: true,
    answers: answers.map((a): EditorialAnswerTuple =>
      typeof a === 'string' ? [a] : [a[0], a[1]]
    ),
  }));
  return buildEditorialQuestions(specs);
}
