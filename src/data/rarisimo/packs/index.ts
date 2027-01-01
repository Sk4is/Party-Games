import type { CreativeRarisimoPromptSpec } from '../datasetsExpansion8A';
import { CREATIVE_QUESTIONS_10A } from './creative10A';
import { CREATIVE_QUESTIONS_10B } from './creative10B';
import { CREATIVE_QUESTIONS_10C } from './creative10C';
import { CREATIVE_QUESTIONS_10D } from './creative10D';
import { CREATIVE_QUESTIONS_10E } from './creative10E';
import { CREATIVE_QUESTIONS_10F } from './creative10F';
import { CREATIVE_QUESTIONS_10G } from './creative10G';
import { buildFamilyDatasetConfigs } from './familyDatasetConfigs';

export const RARISIMO_CREATIVE_10: CreativeRarisimoPromptSpec[] = [
  ...CREATIVE_QUESTIONS_10A,
  ...CREATIVE_QUESTIONS_10B,
  ...CREATIVE_QUESTIONS_10C,
  ...CREATIVE_QUESTIONS_10D,
  ...CREATIVE_QUESTIONS_10E,
  ...CREATIVE_QUESTIONS_10F,
  ...CREATIVE_QUESTIONS_10G,
];

export const RARISIMO_FAMILY_DATASET_CONFIGS: CreativeRarisimoPromptSpec[] = buildFamilyDatasetConfigs();

export const RARISIMO_EXPANSION_10_SPECS: CreativeRarisimoPromptSpec[] = [
  ...RARISIMO_CREATIVE_10,
  ...RARISIMO_FAMILY_DATASET_CONFIGS,
];
