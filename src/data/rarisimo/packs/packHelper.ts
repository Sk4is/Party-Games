import type { RarisimoCategoryId } from '../../../types/rarisimo';
import type { BaseFamiliarity } from '../datasetsGeoBio';
import type { CreativeRarisimoItem, CreativeRarisimoPromptSpec } from '../datasetsExpansion8A';

/**
 * Compact tuple for handcrafted creative RARÍSIMO 10.0 prompts.
 * `items`: list of 9–14 verified Spanish answers ordered from VERY COMMON (fam 1) -> RARE (fam 5).
 * Can be a plain string or `[label, aliases]`.
 * Rarity calibration automatically preserves open-ended hybrid matching and max 100m scoring!
 */
export type CompactRarisimoItem = string | readonly [label: string, aliases: readonly string[]];
export type CompactRarisimoRow = readonly [
  id: string,
  category: RarisimoCategoryId,
  prompt: string,
  constraintHint: string,
  items: readonly CompactRarisimoItem[],
  semanticGroup?: string,
];

const DEFAULT_FAM_CURVE_BY_INDEX = (idx: number, total: number): BaseFamiliarity => {
  if (idx === total - 1) return 5;
  const ratio = idx / Math.max(1, total - 1);
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.72) return 3;
  if (ratio < 0.9) return 4;
  return 5;
};

export function buildCompactCreativePack(
  rows: readonly CompactRarisimoRow[],
  sourceSummary: string,
): CreativeRarisimoPromptSpec[] {
  return rows.map(([id, category, prompt, constraintHint, items, semanticGroup]) => {
    const converted: CreativeRarisimoItem[] = items.map((entry, idx) => {
      const label = typeof entry === 'string' ? entry : entry[0];
      const aliases = typeof entry === 'string' ? [] : [...entry[1]];
      return {
        id: `${id}_${idx + 1}`,
        label,
        aliases,
        fam: DEFAULT_FAM_CURVE_BY_INDEX(idx, items.length),
      };
    });
    return {
      id,
      templateId: `c10_${id}`,
      category,
      prompt,
      constraintHint,
      semanticGroup: semanticGroup ?? `c10_${id}`,
      sourceSummary,
      items: converted,
    };
  });
}
