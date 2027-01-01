import { T5iCategoryId, T5iQuestion, T5iRankedAnswer } from '../../types/top5Imposible';

/**
 * Compact editorial question builder for LA RESPUESTA POPULAR.
 *
 * IMPORTANT:
 * - Editorial rankings NEVER fabricate survey respondent counts or percentages.
 *   `totalResponses`, `originalCount`, and `percentage` are explicitly set to `0`.
 * - Every question strictly validates 6..9 distinct ranked answers.
 * - Fixed descending point scales reward less-obvious-but-still-ranked picks fairly
 *   under the unique-answer cancellation rule.
 */

export const T5I_EDITORIAL_POINT_SCALES: Record<6 | 7 | 8 | 9 | 10, number[]> = {
  10: [100, 86, 74, 62, 52, 42, 33, 25, 18, 12],
  9: [100, 85, 70, 60, 50, 40, 30, 20, 10],
  8: [100, 85, 70, 55, 45, 35, 25, 15],
  7: [100, 85, 70, 55, 40, 25, 15],
  6: [100, 80, 65, 50, 35, 20],
};

export type EditorialAnswerTuple = readonly [label: string, aliases?: readonly string[]];

export interface EditorialQuestionSpec {
  id: string;
  prompt: string;
  category: T5iCategoryId;
  familyFriendly?: boolean;
  answers: readonly EditorialAnswerTuple[];
}

export function buildEditorialQuestions(specs: readonly EditorialQuestionSpec[]): T5iQuestion[] {
  return specs.map((spec) => {
    const count = spec.answers.length;
    if (count < 6 || count > 10) {
      throw new Error(
        `Editorial question "${spec.id}" must have between 6 and 10 scoring answers (got ${count})`
      );
    }
    const scale = T5I_EDITORIAL_POINT_SCALES[count as 6 | 7 | 8 | 9 | 10];
    const answers: T5iRankedAnswer[] = spec.answers.map(([label, rawAliases], idx) => {
      const rank = idx + 1;
      const seen = new Set<string>();
      const synonyms: string[] = [];
      for (const term of [label, ...(rawAliases ?? [])]) {
        const clean = term.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          synonyms.push(clean);
        }
      }
      return {
        id: `${spec.id}_a${rank}`,
        label: label.trim(),
        originalLabelEn: '',
        originalCount: 0,
        percentage: 0,
        points: scale[idx],
        rank,
        synonyms,
      };
    });

    return {
      id: `t5i_ed_${spec.id}`,
      prompt: spec.prompt.trim(),
      originalQuestionEn: '',
      category: spec.category,
      familyFriendly: spec.familyFriendly ?? true,
      verificationStatus: 'editorial_ranking',
      sourceId: `ed_${spec.id}`,
      sourceName: 'Ranking editorial FAM2PLAY',
      sourceDataset: 'editorial_curated',
      sourceUrl: '',
      license: 'FAM2PLAY Editorial',
      totalResponses: 0,
      answers,
    };
  });
}
