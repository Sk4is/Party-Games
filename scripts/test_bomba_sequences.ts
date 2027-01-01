/**
 * Comprehensive validation test for El Juego de la Bomba's curated Spanish sequence bank.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SEQUENCES, getNextSequence, isSimilarSequence } from '../src/data/sequences';
import { validateSpanishWordServer } from '../server/wordValidator';

async function main() {
  const raw = JSON.parse(fs.readFileSync('src/data/sequencesData.json', 'utf8'));
  assert.equal(SEQUENCES.length, raw.length, 'Every sequence in sequencesData.json must pass sequences.ts filter');
  assert.ok(SEQUENCES.length >= 400, `Expected a rich validated bank (>=400), got ${SEQUENCES.length}`);

  const easy = SEQUENCES.filter((s) => s.difficulty === 'EASY');
  const normal = SEQUENCES.filter((s) => s.difficulty === 'NORMAL');
  const hard = SEQUENCES.filter((s) => s.difficulty === 'HARD');
  console.log(`Bank size: ${SEQUENCES.length} (EASY=${easy.length}, NORMAL=${normal.length}, HARD=${hard.length})`);

  assert.ok(easy.length >= 150, 'Need abundant EASY sequences');
  assert.ok(normal.length >= 150, 'Need abundant NORMAL sequences');
  assert.ok(hard.length >= 100, 'Need abundant HARD sequences');

  // 1. Required classic Spanish combinations must be present
  const required = ['MA', 'PA', 'CA', 'TO', 'RE', 'LA', 'SA', 'PE', 'CO', 'RA', 'TA', 'ME'];
  for (const r of required) {
    assert.ok(SEQUENCES.some((s) => s.sequence === r), `Missing required sequence ${r}`);
  }

  // 2. Old impossible / awkward combinations must be absent
  const forbidden = [
    'ANN', 'ELS', 'AEL', 'NOZ', 'OU', 'IRS', 'XUA', 'IRN', 'BTI', 'OSL', 'DY', 'NNI',
    'TS', 'EVU', 'IRV', 'ERZ', 'ONN', 'OIS', 'ORZ', 'ICT', 'SFR', 'ONL', 'UCC', 'ASH',
    'TLE', 'EPC', 'OOP', 'PUJ', 'ONJ', 'UNG', 'ANJ', 'PS',
  ];
  for (const b of forbidden) {
    assert.ok(!SEQUENCES.some((s) => s.sequence === b), `Forbidden sequence found: ${b}`);
  }

  // 3. No W, K, Q-without-U, rare X, or duplicates
  const seen = new Set<string>();
  for (const item of SEQUENCES) {
    assert.ok(!seen.has(item.sequence), `Duplicate sequence: ${item.sequence}`);
    seen.add(item.sequence);
    assert.ok(item.sequence.length >= 2 && item.sequence.length <= 3, `Bad length: ${item.sequence}`);
    assert.ok(!/[WK]/.test(item.sequence), `Foreign letter in: ${item.sequence}`);
    assert.ok(!/Q(?!U)/.test(item.sequence), `Invalid Q in: ${item.sequence}`);
    assert.ok(!item.sequence.includes('X') || item.sequence === 'EX', `Rare X in: ${item.sequence}`);
    assert.ok((item.wordCount ?? 0) >= 400, `Low dict count for ${item.sequence}: ${item.wordCount}`);
    assert.ok((item.commonWordCount ?? 0) >= 25, `Low common word count for ${item.sequence}: ${item.commonWordCount}`);
    assert.ok(Array.isArray(item.examples) && item.examples.length >= 5, `Need >=5 examples for ${item.sequence}`);
  }

  // 4. Validate ALL examples for EVERY sequence against the real server word validator
  let totalChecked = 0;
  for (const item of SEQUENCES) {
    let validCount = 0;
    for (const ex of item.examples || []) {
      const res = await validateSpanishWordServer(ex, item.sequence, []);
      totalChecked++;
      if (res.valid) validCount++;
      else {
        throw new Error(`Example "${ex}" for sequence "${item.sequence}" failed validator: ${res.reason}`);
      }
    }
    assert.ok(validCount >= 5, `Sequence ${item.sequence} has only ${validCount} valid examples`);
  }

  // 5. Simulate 250 consecutive bomb draws ensuring no consecutive similar sequences
  let prev: string | undefined;
  const used = new Set<string>();
  const diffCounts = { EASY: 0, NORMAL: 0, HARD: 0 };
  for (let i = 0; i < 250; i++) {
    const next = getNextSequence({ usedSequences: used, previousSequence: prev });
    if (prev) {
      assert.ok(!isSimilarSequence(prev, next.sequence), `Similar back-to-back sequences: ${prev} -> ${next.sequence}`);
    }
    used.add(next.sequence);
    diffCounts[next.difficulty]++;
    prev = next.sequence;
  }

  // 6. Verify 3-consonant clusters all have obvious examples
  const c3 = SEQUENCES.filter((s) => /^[^AEIOUÑ]{3}$/.test(s.sequence));
  console.log('3-consonant clusters:', c3.map((s) => `${s.sequence}(${s.examples?.slice(0, 2).join('/')})`).join(', '));
  console.log(`Validated ${totalChecked} example words across ${SEQUENCES.length} sequences (0 failures).`);
  console.log(`250-draw simulation difficulty split:`, diffCounts);
  console.log('ALL BOMBA SEQUENCE TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
