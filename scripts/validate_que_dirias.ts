/**
 * Strict integrity & quality audit for the ¿QUÉ DIRÍAS? question bank.
 */
import assert from 'node:assert/strict';
import { QD_ALL_QUESTIONS } from '../src/data/queDirias/index';
import { QD_CATEGORIES, type QdCategoryId } from '../src/types/queDirias';

function normalizePrompt(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const validCats = new Set<QdCategoryId>(QD_CATEGORIES.map((c) => c.id));
const seenIds = new Set<string>();
const seenPrompts = new Set<string>();
const seenCompKeys = new Set<string>();

const byType = { yes_no: 0, higher_lower: 0 };
const byDiff = { easy: 0, normal: 0, hard: 0 };
const byAnsYesNo = { 0: 0, 1: 0 };
const byAnsHL = { 0: 0, 1: 0 };
const byCat = new Map<string, number>();

for (const q of QD_ALL_QUESTIONS) {
  assert.ok(q.id && !seenIds.has(q.id), `Duplicate or empty ID: ${q.id}`);
  seenIds.add(q.id);

  assert.ok(q.question && q.question.length >= 12, `Short/empty prompt: ${q.id}`);
  assert.ok(!/(?:^|[\s.,;:!?])(?:undefined|null|NaN)(?:$|[\s.,;:!?])|Mejor:|descartad|wait—/.test(q.question), `Draft marker in prompt: ${q.id} -> ${q.question}`);
  assert.ok(!/(?:^|[\s.,;:!?])(?:undefined|null|NaN)(?:$|[\s.,;:!?])|wait—/.test(q.explanation), `Draft marker in explanation: ${q.id} -> ${q.explanation}`);

  const norm = normalizePrompt(q.question);
  assert.ok(!seenPrompts.has(norm), `Duplicate prompt detected: ${q.id} -> ${q.question}`);
  seenPrompts.add(norm);

  if (q.comparisonKey) {
    assert.ok(!seenCompKeys.has(q.comparisonKey), `Duplicate comparisonKey: ${q.id} -> ${q.comparisonKey}`);
    seenCompKeys.add(q.comparisonKey);
  }

  assert.ok(validCats.has(q.category), `Invalid category: ${q.category}`);
  assert.ok(q.type === 'yes_no' || q.type === 'higher_lower', `Invalid type: ${q.type}`);
  assert.ok(q.correctAnswer === 0 || q.correctAnswer === 1, `Invalid answer: ${q.correctAnswer}`);
  assert.ok(q.difficulty === 'easy' || q.difficulty === 'normal' || q.difficulty === 'hard', `Invalid difficulty: ${q.difficulty}`);
  assert.ok(q.explanation && q.explanation.length >= 10, `Missing/short explanation: ${q.id}`);
  assert.ok(q.verifiedBasis && q.verifiedBasis.length >= 3 && q.verifiedBasis !== '—', `Missing verifiedBasis: ${q.id}`);

  byType[q.type]++;
  byDiff[q.difficulty]++;
  if (q.type === 'yes_no') byAnsYesNo[q.correctAnswer]++;
  else byAnsHL[q.correctAnswer]++;
  byCat.set(q.category, (byCat.get(q.category) || 0) + 1);
}

console.log(`TOTAL VERIFIED QUESTIONS: ${QD_ALL_QUESTIONS.length}`);
console.log(`By type:`, byType);
console.log(`By difficulty:`, byDiff);
console.log(`SÍ/NO balance (0=SÍ, 1=NO):`, byAnsYesNo);
console.log(`MAYOR/MENOR balance (0=MAYOR, 1=MENOR):`, byAnsHL);
console.log(`By category:`);
for (const c of QD_CATEGORIES) {
  console.log(`  ${c.id.padEnd(16)} (${c.label}): ${byCat.get(c.id) || 0}`);
}

assert.ok(QD_ALL_QUESTIONS.length >= 2000, `Expected >=2000 verified questions, got ${QD_ALL_QUESTIONS.length}`);
for (const c of QD_CATEGORIES) {
  assert.ok((byCat.get(c.id) || 0) >= 60, `Category ${c.id} has fewer than 60 questions`);
}

console.log('ALL ¿QUÉ DIRÍAS? BANK VALIDATION CHECKS PASSED!');
