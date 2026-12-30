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

export const DEFAULT_UNMEASURED_TIER: RarisimoTierId = 'CURIOSA'; // 35 m — conservative, never auto-100 m!

/**
 * Versioned, deterministic rarity calibration engine (`rarisimo-scoring-v2`).
 *
 * CRITICAL PRINCIPLE:
 * Rarity is evaluated SEPARATELY from factual validity.
 * Missing from the local catalog NEVER grants 100 m automatically.
 * 100 m (`RARISIMO`) stays strictly reserved for the 1 editorially calibrated jewel
 * per question so scoring remains consistent, fair, and defensible.
 */
export function calibrateTierFromSitelinks(sitelinksCount: number): RarisimoTierId {
  if (sitelinksCount >= 95) return 'EVIDENTE';      // 10 m
  if (sitelinksCount >= 55) return 'CONOCIDA';      // 20 m
  if (sitelinksCount >= 28) return 'CURIOSA';       // 35 m
  if (sitelinksCount >= 12) return 'INUSUAL';       // 55 m
  return 'EXTRAORDINARIA';                          // 80 m (never 100 m!)
}

export function calibrateTierFromFamiliarityBucket(
  bucket: RarisimoFamiliarityBucket | undefined,
): RarisimoTierId {
  switch (bucket) {
    case 'VERY_COMMON':
      return 'EVIDENTE';        // 10 m
    case 'COMMON':
      return 'CONOCIDA';        // 20 m
    case 'MODERATELY_COMMON':
      return 'CURIOSA';         // 35 m
    case 'UNCOMMON':
      return 'INUSUAL';         // 55 m
    case 'RARE_SPECIALIZED':
      return 'EXTRAORDINARIA';  // 80 m (capped below 100 m)
    case 'UNKNOWN':
    default:
      return DEFAULT_UNMEASURED_TIER; // 35 m conservative default
  }
}

export interface DynamicRarityInput {
  sitelinksCount?: number;
  familiarityBucket?: RarisimoFamiliarityBucket;
  isEverydayObject?: boolean;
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

  // Hard invariant: dynamic / open answers never steal the unique 100 m editorial jewel
  if (tier === 'RARISIMO') {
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
