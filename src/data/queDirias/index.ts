import type { QdQuestion } from '../../types/queDirias';
import { QD_YES_NO_PACK_1 } from './yesNoPack1';
import { QD_YES_NO_PACK_2 } from './yesNoPack2';
import { QD_YES_NO_PACK_3 } from './yesNoPack3';
import { QD_HIGHER_LOWER_HANDCRAFTED } from './higherLowerHandcrafted';
import { QD_HIGHER_LOWER_DATA } from './higherLowerData';

export const QD_ALL_QUESTIONS: QdQuestion[] = [
  ...QD_YES_NO_PACK_1,
  ...QD_YES_NO_PACK_2,
  ...QD_YES_NO_PACK_3,
  ...QD_HIGHER_LOWER_HANDCRAFTED,
  ...QD_HIGHER_LOWER_DATA,
];

export const QD_TOTAL_QUESTIONS = QD_ALL_QUESTIONS.length;
