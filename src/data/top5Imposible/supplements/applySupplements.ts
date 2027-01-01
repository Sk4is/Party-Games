import type { T5iQuestion, T5iRankedAnswer } from '../../../types/top5Imposible';
import { T5I_EDITORIAL_POINT_SCALES } from '../editorialBuilder';

/** Compact supplement answer tuple: either just a label, or [label, aliases]. */
export type SupplementAnswer = string | readonly [label: string, aliases?: readonly string[]];
export type SupplementMap = Record<string, readonly SupplementAnswer[]>;

/**
 * Applies curated editorial supplements so every question reaches strictly 10 distinct,
 * plausible, ranked answers with 100% honest provenance:
 * - Editorial questions keep totalResponses=0, originalCount=0, percentage=0 and use the
 *   deterministic 10-answer descending scale [100, 86, 74, 62, 52, 42, 33, 25, 18, 12].
 * - ProtoQA questions keep exact original survey counts, percentages, and points on their
 *   original CC BY 4.0 clusters, while newly added answers are explicitly flagged
 *   `isEstimatedSupplement: true` with originalCount=0, percentage=0 (never fabricated!).
 */
export function applyTenAnswerSupplements(
  questions: readonly T5iQuestion[],
  supplements: SupplementMap
): T5iQuestion[] {
  const scale10 = T5I_EDITORIAL_POINT_SCALES[10];

  return questions.map((q) => {
    const extras = supplements[q.id] ?? supplements[q.sourceId] ?? [];
    if (extras.length === 0 && q.answers.length === 10) {
      return q;
    }

    const baseAnswers: T5iRankedAnswer[] = q.answers.map((a) => ({
      ...a,
      synonyms: [...a.synonyms],
    }));

    const isProto = q.verificationStatus === 'verified_protoqa';
    let lastPts = baseAnswers.length > 0 ? baseAnswers[baseAnswers.length - 1].points : 10;

    const added: T5iRankedAnswer[] = [];
    for (const raw of extras) {
      if (baseAnswers.length + added.length >= 10) break;
      const rank = baseAnswers.length + added.length + 1;
      const label = (typeof raw === 'string' ? raw : raw[0]).trim();
      const rawAliases = typeof raw === 'string' ? [] : (raw[1] ?? []);
      const seen = new Set<string>();
      const synonyms: string[] = [];
      for (const term of [label, ...rawAliases]) {
        const clean = term.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          synonyms.push(clean);
        }
      }

      if (isProto) {
        const pts = Math.max(1, lastPts > 1 ? lastPts - 1 : 1);
        lastPts = pts;
        added.push({
          id: `${q.sourceId}_a${rank}`,
          label,
          originalLabelEn: '',
          originalCount: 0,
          percentage: 0,
          points: pts,
          rank,
          synonyms,
          isEstimatedSupplement: true,
        });
      } else {
        added.push({
          id: `${q.sourceId}_a${rank}`,
          label,
          originalLabelEn: '',
          originalCount: 0,
          percentage: 0,
          points: scale10[rank - 1] ?? 12,
          rank,
          synonyms,
        });
      }
    }

    const combined = [...baseAnswers, ...added].map((a, idx) => {
      if (!isProto && baseAnswers.length + added.length === 10) {
        return { ...a, rank: idx + 1, points: scale10[idx] };
      }
      return { ...a, rank: idx + 1 };
    });

    if (added.length === 0) return q;

    return {
      ...q,
      answers: combined,
      hasEstimatedSupplements: isProto ? true : q.hasEstimatedSupplements,
    };
  });
}
