import type { TrivialQuestion } from '../../types/trivialBattle';
import { GEOGRAPHY_QUESTIONS } from './geography';
import { HISTORY_QUESTIONS } from './history';
import { SCIENCE_QUESTIONS } from './science';
import { MOVIES_TV_QUESTIONS } from './moviesTv';
import { MUSIC_QUESTIONS } from './music';
import { VIDEO_GAMES_QUESTIONS } from './videoGames';
import { SPORTS_QUESTIONS } from './sports';
import { ANIMALS_NATURE_QUESTIONS } from './animalsNature';
import { FOOD_QUESTIONS } from './food';
import { ART_CULTURE_QUESTIONS } from './artCulture';
import { TECHNOLOGY_QUESTIONS } from './technology';
import { EVERYDAY_LIFE_QUESTIONS } from './everydayLife';
import { FUN_FACTS_QUESTIONS } from './funFacts';

/**
 * Combined static bank of validated European Spanish questions for TRIVIAL BATTLE.
 * Covering 13 concrete categories with balanced easy / normal / hard difficulty.
 */
export const TRIVIAL_ALL_QUESTIONS: TrivialQuestion[] = [
  ...GEOGRAPHY_QUESTIONS,
  ...HISTORY_QUESTIONS,
  ...SCIENCE_QUESTIONS,
  ...MOVIES_TV_QUESTIONS,
  ...MUSIC_QUESTIONS,
  ...VIDEO_GAMES_QUESTIONS,
  ...SPORTS_QUESTIONS,
  ...ANIMALS_NATURE_QUESTIONS,
  ...FOOD_QUESTIONS,
  ...ART_CULTURE_QUESTIONS,
  ...TECHNOLOGY_QUESTIONS,
  ...EVERYDAY_LIFE_QUESTIONS,
  ...FUN_FACTS_QUESTIONS,
];
