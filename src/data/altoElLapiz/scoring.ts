import {
  ALTO_SCORE_BLANK,
  ALTO_SCORE_DUPLICATE,
  ALTO_SCORE_INVALID,
  ALTO_SCORE_UNIQUE,
  type AltoAnswerEvaluation,
  type AltoAnswerStatus,
} from '../../types/altoElLapiz';
import { normalizeAltoText } from './matcher';

/**
 * Normalizes capitalization, accents, punctuation, and whitespace strictly
 * for duplicate detection. Never merges different words or meanings via AI
 * or synonym dictionaries.
 */
export function buildStrictDuplicateKey(raw: string): string {
  return normalizeAltoText(raw);
}

/**
 * Computes duplicate groups strictly within the same category & round using
 * formatting-only normalization (case, accents, trivial punctuation/spacing).
 *
 * Rules:
 * - Blank answer: always 0 pts (cannot be restored)
 * - Crossed-out answer: always 0 pts (excluded from duplicate detection)
 * - Non-empty, non-crossed-out answer:
 *     - unique within category -> +10 pts (VALID_UNIQUE)
 *     - repeated within category -> +5 pts (VALID_DUPLICATE)
 */
export function recalculateRoundScores(
  categoryIds: string[],
  playerIds: string[],
  cells: Record<string, Record<string, AltoAnswerEvaluation>>
): {
  cells: Record<string, Record<string, AltoAnswerEvaluation>>;
  roundTotals: Record<string, number>;
  roundWinnerIds: string[];
} {
  const nextCells: Record<string, Record<string, AltoAnswerEvaluation>> = {};
  const roundTotals: Record<string, number> = {};
  for (const pid of playerIds) roundTotals[pid] = 0;

  for (const catId of categoryIds) {
    const catRow = cells[catId] || {};
    const nextRow: Record<string, AltoAnswerEvaluation> = {};

    // Pass 1: count valid (non-blank, non-crossed-out) answers per strict key
    const validGroupCounts = new Map<string, number>();

    for (const pid of playerIds) {
      const cell = catRow[pid];
      if (!cell) continue;
      const trimmed = cell.rawText.trim();
      if (!trimmed) continue;
      if (cell.isCrossedOut) continue;

      const key = buildStrictDuplicateKey(trimmed);
      if (!key) continue;
      validGroupCounts.set(key, (validGroupCounts.get(key) || 0) + 1);
    }

    // Pass 2: assign status and points strictly from valid group counts
    for (const pid of playerIds) {
      const prev = catRow[pid];
      const trimmed = prev?.rawText?.trim() || '';

      if (!prev || !trimmed) {
        nextRow[pid] = {
          playerId: pid,
          categoryId: catId,
          rawText: '',
          normalizedText: '',
          canonicalKey: '',
          isCrossedOut: false,
          crossedOutByPlayerId: null,
          crossedOutByName: null,
          status: 'BLANK',
          points: ALTO_SCORE_BLANK,
          duplicateGroupSize: 0,
        };
        continue;
      }

      const key = buildStrictDuplicateKey(trimmed);
      let nextStatus: AltoAnswerStatus;
      let points: number;
      let groupSize = 0;

      if (prev.isCrossedOut) {
        nextStatus = 'INVALID';
        points = ALTO_SCORE_INVALID;
      } else {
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
        rawText: trimmed,
        normalizedText: key,
        canonicalKey: key,
        isCrossedOut: Boolean(prev.isCrossedOut),
        status: nextStatus,
        points,
        duplicateGroupSize: groupSize,
      };
    }

    nextCells[catId] = nextRow;
  }

  let maxScore = 0;
  for (const pid of playerIds) {
    if ((roundTotals[pid] || 0) > maxScore) maxScore = roundTotals[pid];
  }
  const roundWinnerIds =
    maxScore > 0 ? playerIds.filter((pid) => roundTotals[pid] === maxScore) : [];

  return { cells: nextCells, roundTotals, roundWinnerIds };
}

/**
 * Standard competition ranking (1, 1, 3) so tied players share the same rank.
 */
export function computeCompetitionRanks<T extends { id: string; score: number }>(
  players: T[]
): Array<{ player: T; rank: number; isTied: boolean }> {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const scoreCounts = new Map<number, number>();
  for (const p of sorted) {
    scoreCounts.set(p.score, (scoreCounts.get(p.score) || 0) + 1);
  }

  let currentRank = 1;
  return sorted.map((player, index) => {
    if (index > 0 && player.score < sorted[index - 1].score) {
      currentRank = index + 1;
    }
    return {
      player,
      rank: currentRank,
      isTied: (scoreCounts.get(player.score) || 0) > 1,
    };
  });
}
