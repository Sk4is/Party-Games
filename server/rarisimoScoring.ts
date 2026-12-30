import {
  RARISIMO_TIERS,
  type RarisimoAnswerOption,
  type RarisimoTierId,
} from '../src/types/rarisimo';
import { RARISIMO_SCORING_VERSION } from '../src/data/rarisimo/constraints';

export type RarisimoFamiliarityBucket =
  | 'VERY_COMMON'
  | 'COMMON'
  | 'MODERATELY_COMMON'
  | 'UNCOMMON'
  | 'RARE_SPECIALIZED'
  | 'UNKNOWN';

export const DEFAULT_UNMEASURED_TIER: RarisimoTierId = 'CURIOSA'; // 45 m — conservative mid-low default, never auto-100 m!

/**
 * Versioned, deterministic rarity calibration engine (`rarisimo-scoring-v3`).
 *
 * CRITICAL PRINCIPLE:
 * Rarity is evaluated SEPARATELY from factual validity.
 * Missing from the local catalog, difficult verification, unfamiliar stubs,
 * or long names NEVER grant 100 m automatically.
 * Dynamic answers use calibrated editorial/gameplay tiers (10 / 25 / 45 / 65 / 85 / 100 m).
 * Only positively evidenced, genuinely uncommon answers (`sitelinksCount` in a
 * verified low-but-nonzero band OR explicit calibrated evidence) may earn 100 m.
 */
export function calibrateTierFromSitelinks(sitelinksCount: number): RarisimoTierId {
  if (sitelinksCount >= 95) return 'EVIDENTE';      // 10 m
  if (sitelinksCount >= 55) return 'CONOCIDA';      // 25 m
  if (sitelinksCount >= 28) return 'CURIOSA';       // 45 m
  if (sitelinksCount >= 12) return 'INUSUAL';       // 65 m
  return 'EXTRAORDINARIA';                          // 85 m (never auto-100 m from sitelinks alone!)
}

export function calibrateTierFromFamiliarityBucket(
  bucket: RarisimoFamiliarityBucket | undefined,
): RarisimoTierId {
  switch (bucket) {
    case 'VERY_COMMON':
      return 'EVIDENTE';        // 10 m
    case 'COMMON':
      return 'CONOCIDA';        // 25 m
    case 'MODERATELY_COMMON':
      return 'CURIOSA';         // 45 m
    case 'UNCOMMON':
      return 'INUSUAL';         // 65 m
    case 'RARE_SPECIALIZED':
      return 'EXTRAORDINARIA';  // 85 m (never auto-100 m from bucket alone!)
    case 'UNKNOWN':
    default:
      return DEFAULT_UNMEASURED_TIER; // 45 m conservative default
  }
}

export interface DynamicRarityInput {
  sitelinksCount?: number;
  familiarityBucket?: RarisimoFamiliarityBucket;
  isEverydayObject?: boolean;
  /** Optional explicit flag when positive dual evidence supports maximum rarity (never set for unknowns/fallbacks) */
  allowMaxRarityWithEvidence?: boolean;
}

/**
 * Combines objective Wikimedia sitelinks (when available and meaningful) with
 * structured familiarity buckets to produce a stable, versioned tier & meter value.
 */
export function calibrateDynamicRarity(input: DynamicRarityInput): {
  tier: RarisimoTierId;
  points: number;
  scoringVersion: string;
} {
  let tier: RarisimoTierId;

  if (typeof input.sitelinksCount === 'number' && input.sitelinksCount > 0) {
    // Everyday objects often have fewer Wikipedia language editions even when common
    // (e.g., "air fryer" or "tupper"!), so prefer the familiarity bucket when provided.
    if (input.isEverydayObject && input.familiarityBucket && input.familiarityBucket !== 'UNKNOWN') {
      const bucketTier = calibrateTierFromFamiliarityBucket(input.familiarityBucket);
      const slTier = calibrateTierFromSitelinks(input.sitelinksCount);
      // Conservative blend: pick the MORE common (lower rank) of the two to avoid inflating everyday items
      tier = RARISIMO_TIERS[bucketTier].rank <= RARISIMO_TIERS[slTier].rank ? bucketTier : slTier;
    } else {
      tier = calibrateTierFromSitelinks(input.sitelinksCount);
    }
  } else if (input.familiarityBucket && input.familiarityBucket !== 'UNKNOWN') {
    tier = calibrateTierFromFamiliarityBucket(input.familiarityBucket);
  } else {
    tier = DEFAULT_UNMEASURED_TIER;
  }

  // Allow 100 m on open-ended answers ONLY when positive dual evidence confirms it is
  // real, recognizable (sitelinksCount >= 3), AND genuinely rare — never for missing/unknown entries.
  const qualifiedForMaxRarity =
    Boolean(input.allowMaxRarityWithEvidence) &&
    !input.isEverydayObject &&
    typeof input.sitelinksCount === 'number' &&
    input.sitelinksCount >= 3 &&
    input.sitelinksCount <= 9 &&
    input.familiarityBucket === 'RARE_SPECIALIZED';

  if (qualifiedForMaxRarity && tier === 'EXTRAORDINARIA') {
    tier = 'RARISIMO';
  } else if (tier === 'RARISIMO') {
    tier = 'EXTRAORDINARIA';
  }

  return {
    tier,
    points: RARISIMO_TIERS[tier].points,
    scoringVersion: RARISIMO_SCORING_VERSION,
  };
}

export function buildCalibratedDynamicAnswer(params: {
  id: string;
  label: string;
  aliases: string[];
  note?: string;
  rarity: DynamicRarityInput;
}): RarisimoAnswerOption {
  const { tier, points } = calibrateDynamicRarity(params.rarity);
  return {
    id: params.id,
    label: params.label,
    aliases: params.aliases,
    tier,
    points,
    note: params.note,
  };
}

export const HOST_REVIEW_TIER_OPTIONS: RarisimoTierId[] = [
  'EVIDENTE',
  'CONOCIDA',
  'CURIOSA',
  'INUSUAL',
  'EXTRAORDINARIA',
];
