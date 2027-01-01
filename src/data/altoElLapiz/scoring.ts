import {
  ALTO_SCORE_BLANK,
  ALTO_SCORE_DUPLICATE,
  ALTO_SCORE_INVALID,
  ALTO_SCORE_UNIQUE,
  type AltoAnswerEvaluation,
  type AltoAnswerStatus,
} from '../../types/altoElLapiz';
import { getCategoryLexicon } from './lexicon';
import { buildDuplicateCanonicalKey } from './matcher';

export interface BaseValidationVerdict {
  isValid: boolean | null; // true = valid, false = invalid, null = NEEDS_REVIEW
  canonicalKey: string;
  normalizedText: string;
  reason: string;
  validationSource: AltoAnswerEvaluation['validationSource'];
}

/**
 * Computes duplicate groups strictly within the same category & round,
 * assigns final statuses and points (10 unique / 5 duplicate / 0 invalid / 0 blank),
 * and recalculates player round totals + round winners.
 *
 * Called both on initial automatic correction AND after every finalized challenge
 * or host override so invalidating one duplicate automatically promotes the
 * remaining valid matching answer from 5 -> 10 points!
 */
export function recalculateRoundScores(
  categoryIds: string[],
  playerIds: string[],
  cells: Record<string, Record<string, AltoAnswerEvaluation>>
): {
  cells: Record<string, Record<string, AltoAnswerEvaluation>>;
  roundTotals: Record<string, number>;
  roundWinnerIds: string[];
  pendingReviewCount: number;
} {
  const nextCells: Record<string, Record<string, AltoAnswerEvaluation>> = {};
  const roundTotals: Record<string, number> = {};
  for (const pid of playerIds) roundTotals[pid] = 0;

  let pendingReviewCount = 0;

  for (const catId of categoryIds) {
    const lex = getCategoryLexicon(catId);
    const catRow = cells[catId] || {};
    const nextRow: Record<string, AltoAnswerEvaluation> = {};

    // First pass: count valid entries per canonicalKey strictly inside this category + round
    const validGroupCounts = new Map<string, number>();

    for (const pid of playerIds) {
      const cell = catRow[pid];
      if (!cell) continue;
      const trimmed = cell.rawText.trim();
      if (!trimmed) continue;

      const isCurrentlyValid =
        cell.status === 'VALID_UNIQUE' || cell.status === 'VALID_DUPLICATE';

      if (isCurrentlyValid) {
        const key =
          cell.canonicalKey || buildDuplicateCanonicalKey(trimmed, lex?.aliasToCanonical);
        validGroupCounts.set(key, (validGroupCounts.get(key) || 0) + 1);
      }
    }

    // Second pass: assign exact status & points from group counts
    for (const pid of playerIds) {
      const prev = catRow[pid];
      if (!prev || !prev.rawText.trim()) {
        nextRow[pid] = {
          playerId: pid,
          categoryId: catId,
          rawText: '',
          normalizedText: '',
          canonicalKey: '',
          status: 'BLANK',
          autoStatus: 'BLANK',
          points: ALTO_SCORE_BLANK,
          reason: 'En blanco',
          validationSource: 'LOCAL',
          duplicateGroupSize: 0,
          overriddenBy: null,
        };
        continue;
      }

      let nextStatus: AltoAnswerStatus = prev.status;
      let points = 0;
      let groupSize = 0;
      const key =
        prev.canonicalKey || buildDuplicateCanonicalKey(prev.rawText, lex?.aliasToCanonical);

      if (prev.status === 'INVALID') {
        nextStatus = 'INVALID';
        points = ALTO_SCORE_INVALID;
      } else if (prev.status === 'NEEDS_REVIEW') {
        nextStatus = 'NEEDS_REVIEW';
        points = 0;
        pendingReviewCount += 1;
      } else if (prev.status === 'BLANK') {
        nextStatus = 'BLANK';
        points = ALTO_SCORE_BLANK;
      } else {
        // Valid answer: unique if count === 1, duplicate if count >= 2
        groupSize = validGroupCounts.get(key) || 1;
        if (groupSize >= 2) {
          nextStatus = 'VALID_DUPLICATE';
          points = ALTO_SCORE_DUPLICATE;
        } else {
          nextStatus = 'VALID_UNIQUE';
          points = ALTO_SCORE_UNIQUE;
        }
      }

      roundTotals[pid] = (roundTotals[pid] || 0) + points;
      nextRow[pid] = {
        ...prev,
        canonicalKey: key,
        status: nextStatus,
        points,
        duplicateGroupSize: groupSize,
      };
    }

    nextCells[catId] = nextRow;
  }

  // Round winner(s) = player(s) with highest positive score in the round
  let maxScore = 0;
  for (const pid of playerIds) {
    if ((roundTotals[pid] || 0) > maxScore) maxScore = roundTotals[pid];
  }
  const roundWinnerIds =
    maxScore > 0 ? playerIds.filter((pid) => roundTotals[pid] === maxScore) : [];

  return { cells: nextCells, roundTotals, roundWinnerIds, pendingReviewCount };
}
