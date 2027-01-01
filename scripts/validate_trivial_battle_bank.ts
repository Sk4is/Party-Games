import { TRIVIAL_ALL_QUESTIONS } from '../src/data/trivialBattle/index';
import { validateTrivialQuestionBank } from '../src/data/trivialBattle/validator';

const report = validateTrivialQuestionBank(TRIVIAL_ALL_QUESTIONS);

const DRAFT_PATTERNS: RegExp[] = [
  /No\s*—/,
  /\bNo:\s/,
  /\bno:\s/,
  /\bno\s*—/,
  /\bMejor:\s/,
  /\bWait:\s/i,
  /\bEn su lugar:\s/,
  /ya preguntamos/i,
  /no era mujer/i,
  /\bTODO\b/,
  /\bFIXME\b/,
  /Symbiosis/,
  /la autora.*What a Wonderful World/i,
];

const draftHits = TRIVIAL_ALL_QUESTIONS.filter((q) => {
  const hay = `${q.question} || ${q.explanation} || ${q.options.join(' | ')}`;
  return DRAFT_PATTERNS.some((p) => p.test(hay));
});

console.log('=== TRIVIAL BATTLE QUESTION BANK VALIDATION ===');
console.log(`Total questions: ${report.totalQuestions}`);
console.log(`Valid unique questions: ${report.validQuestions}`);
console.log(`Errors: ${report.errorCount}`);
console.log(`Warnings: ${report.warningCount}`);
console.log(`Editorial draft hits: ${draftHits.length}`);
console.log('By category:', report.byCategory);
console.log('By difficulty:', report.byDifficulty);

if (report.issues.length > 0) {
  console.log('\n--- Validation Issues ---');
  for (const issue of report.issues.slice(0, 80)) {
    console.log(`[${issue.severity.toUpperCase()}] ${issue.questionId} ${issue.code}: ${issue.message}`);
  }
}

if (draftHits.length > 0) {
  console.log(`\n--- Editorial Draft Hits (${draftHits.length}) ---`);
  for (const q of draftHits) {
    console.log(`${q.id}: ${q.question}`);
  }
}

if (report.errorCount > 0 || draftHits.length > 0 || report.validQuestions < 1500) {
  process.exit(1);
}
console.log('\nOK: Bank passed all validation and editorial checks.');
