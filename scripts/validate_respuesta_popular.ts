import assert from 'node:assert/strict';
import { T5I_QUESTIONS, T5I_PROTOQA_QUESTIONS, T5I_EDITORIAL_QUESTIONS } from '../src/data/top5Imposible/questions';
import { T5I_CATEGORIES } from '../src/types/top5Imposible';
import {
  matchSpanishAnswer,
  normalizeSpanishBasic,
  normalizeSpanishCanonicalKey,
} from '../src/data/top5Imposible/matcher';
import {
  createShuffledQuestionBag,
  drawNextQuestion,
  getEligibleT5iQuestions,
  resolveT5iRound,
} from '../src/data/top5Imposible/engine';

function main() {
  console.log('=== AUDITORÍA INTEGRAL: LA RESPUESTA POPULAR ===\n');

  const total = T5I_QUESTIONS.length;
  const protoCount = T5I_PROTOQA_QUESTIONS.length;
  const editorialCount = T5I_EDITORIAL_QUESTIONS.length;

  console.log(`Total de preguntas: ${total} (ProtoQA: ${protoCount} | Editorial: ${editorialCount})`);
  assert.ok(total >= 500, `Se esperaban >= 500 preguntas, se encontraron ${total}`);
  assert.equal(protoCount, 113, `Las 113 preguntas originales de ProtoQA deben conservarse (encontradas: ${protoCount})`);

  // 1. Structural & ID checks + Answer counts strictly 6..9
  const seenQIds = new Set<string>();
  const seenSourceIds = new Set<string>();
  const ansCountDist: Record<number, number> = {};
  const catDist: Record<string, number> = {};
  let totalAnswers = 0;

  const exactPromptMap = new Map<string, string[]>();
  const aliasCollisions: Array<{ qId: string; term: string; a1: string; a2: string }> = [];
  const matcherFailures: Array<{ qId: string; term: string; expected: string; got: string | null; ambig: boolean }> = [];

  let totalSynonyms = 0;

  for (const q of T5I_QUESTIONS) {
    assert.ok(q.id && !seenQIds.has(q.id), `ID de pregunta duplicado o vacío: ${q.id}`);
    seenQIds.add(q.id);
    assert.ok(q.sourceId && !seenSourceIds.has(q.sourceId), `sourceId duplicado o vacío: ${q.sourceId}`);
    seenSourceIds.add(q.sourceId);
    assert.ok(q.prompt.trim().length >= 10, `Pregunta vacía o demasiado corta: ${q.id}`);

    const n = q.answers.length;
    assert.equal(n, 10, `La pregunta ${q.id} tiene ${n} respuestas (debe tener exactamente 10)`);
    ansCountDist[n] = (ansCountDist[n] || 0) + 1;
    catDist[q.category] = (catDist[q.category] || 0) + 1;
    totalAnswers += n;
    for (const a of q.answers) {
      totalSynonyms += a.synonyms.length;
    }

    // Provenance honesty check
    if (q.verificationStatus === 'verified_protoqa') {
      assert.equal(q.license, 'CC BY 4.0', `Falta licencia CC BY 4.0 en ${q.id}`);
      const origAnswers = q.answers.filter((a) => !a.isEstimatedSupplement);
      const suppAnswers = q.answers.filter((a) => a.isEstimatedSupplement);
      const sum = origAnswers.reduce((acc, a) => acc + a.originalCount, 0);
      assert.equal(sum, q.totalResponses, `Suma de originalCount no coincide en ${q.id}`);
      for (const a of suppAnswers) {
        assert.equal(a.originalCount, 0, `Suplemento ProtoQA ${a.id} no debe inventar originalCount`);
        assert.equal(a.percentage, 0, `Suplemento ProtoQA ${a.id} no debe inventar percentage`);
      }
      if (suppAnswers.length > 0) {
        assert.equal(q.hasEstimatedSupplements, true, `Falta hasEstimatedSupplements en ${q.id}`);
      }
    } else if (q.verificationStatus === 'editorial_ranking') {
      assert.equal(q.totalResponses, 0, `Editorial ${q.id} no debe inventar totalResponses`);
      for (const a of q.answers) {
        assert.equal(a.originalCount, 0, `Editorial ${a.id} no debe inventar originalCount`);
        assert.equal(a.percentage, 0, `Editorial ${a.id} no debe inventar percentage`);
      }
    }

    // Exact normalized prompt uniqueness
    const normPrompt = normalizeSpanishBasic(q.prompt);
    if (!exactPromptMap.has(normPrompt)) exactPromptMap.set(normPrompt, []);
    exactPromptMap.get(normPrompt)!.push(`${q.id}: ${q.prompt}`);

    // Per-question answer uniqueness, rank order, descending points, alias collision check
    const seenAIds = new Set<string>();
    const seenCanonicalLabels = new Set<string>();
    const termOwner = new Map<string, string>();

    for (let i = 0; i < q.answers.length; i++) {
      const a = q.answers[i];
      assert.ok(a.id && !seenAIds.has(a.id), `ID de respuesta duplicado: ${a.id}`);
      seenAIds.add(a.id);
      assert.ok(a.label.trim().length > 0, `Etiqueta vacía en ${a.id}`);
      assert.equal(a.rank, i + 1, `Rank inválido en ${a.id} (esperado ${i + 1}, recibido ${a.rank})`);
      assert.ok(a.points > 0 && Number.isFinite(a.points), `Puntos inválidos en ${a.id}: ${a.points}`);
      if (i > 0) {
        assert.ok(
          q.answers[i - 1].points >= a.points,
          `Puntos no descendentes en ${q.id}: #${i}=${q.answers[i - 1].points} < #${i + 1}=${a.points}`
        );
      }

      const normLabel = normalizeSpanishCanonicalKey(a.label);
      assert.ok(
        !seenCanonicalLabels.has(normLabel),
        `Etiqueta canónica duplicada dentro de ${q.id}: "${a.label}" (${normLabel})`
      );
      seenCanonicalLabels.add(normLabel);

      const allExplicit = Array.from(new Set([a.label, ...a.synonyms].map((t) => normalizeSpanishCanonicalKey(t)).filter(Boolean)));
      for (const term of allExplicit) {
        const prev = termOwner.get(term);
        if (prev && prev !== a.id) {
          aliasCollisions.push({ qId: q.id, term, a1: prev, a2: a.id });
        } else {
          termOwner.set(term, a.id);
        }
      }

      // Matcher round-trip check for every explicit label & synonym
      for (const rawTerm of [a.label, ...a.synonyms]) {
        const res = matchSpanishAnswer(rawTerm, q);
        if (!res.matched || res.canonicalId !== a.id) {
          matcherFailures.push({
            qId: q.id,
            term: rawTerm,
            expected: a.id,
            got: res.canonicalId,
            ambig: res.ambiguous,
          });
        }
      }
    }
  }

  // 2. Duplicate exact prompts
  const duplicatePrompts = [...exactPromptMap.values()].filter((v) => v.length > 1);
  if (duplicatePrompts.length > 0) {
    console.error('❌ Prompts exactos duplicados:', duplicatePrompts);
  }
  assert.equal(duplicatePrompts.length, 0, `Se encontraron ${duplicatePrompts.length} prompts exactos duplicados`);

  // 3. Near-duplicate prompt detection (Jaccard similarity on meaningful tokens >= 0.80)
  const STOP = new Set([
    'nombra', 'algo', 'que', 'una', 'un', 'uno', 'unos', 'unas', 'el', 'la', 'los', 'las',
    'de', 'del', 'en', 'con', 'por', 'para', 'al', 'se', 'es', 'son', 'mas', 'muy',
    'su', 'tu', 'tus', 'sus', 'gente', 'suelen', 'suele', 'siempre', 'casi', 'todo', 'mundo',
    'puedes', 'puede', 'hay', 'tipo', 'cosa', 'cosas',
  ]);
  const tokenSets = T5I_QUESTIONS.map((q) => {
    const toks = normalizeSpanishBasic(q.prompt)
      .split(' ')
      .filter((t) => t.length >= 3 && !STOP.has(t));
    return { q, set: new Set(toks) };
  });
  const nearDupes: Array<{ sim: string; a: string; b: string }> = [];
  for (let i = 0; i < tokenSets.length; i++) {
    for (let j = i + 1; j < tokenSets.length; j++) {
      const A = tokenSets[i];
      const B = tokenSets[j];
      if (A.set.size < 2 || B.set.size < 2) continue;
      let inter = 0;
      for (const t of A.set) if (B.set.has(t)) inter++;
      const union = A.set.size + B.set.size - inter;
      const sim = union > 0 ? inter / union : 0;
      if (sim >= 0.78) {
        nearDupes.push({
          sim: sim.toFixed(2),
          a: `${A.q.id}: ${A.q.prompt}`,
          b: `${B.q.id}: ${B.q.prompt}`,
        });
      }
    }
  }
  console.log(`Prompts casi duplicados (Jaccard >= 0.78): ${nearDupes.length}`);
  if (nearDupes.length > 0) {
    nearDupes.slice(0, 20).forEach((d) => console.log(`  [${d.sim}] ${d.a}\n         ${d.b}`));
  }

  // 4. Alias collisions report
  console.log(`Colisiones explícitas de alias dentro de una pregunta: ${aliasCollisions.length}`);
  if (aliasCollisions.length > 0) {
    aliasCollisions.slice(0, 20).forEach((c) => console.log(`  ${c.qId}: "${c.term}" (${c.a1} <-> ${c.a2})`));
  }
  console.log(`Fallos del matcher en round-trip explícito: ${matcherFailures.length}`);
  if (matcherFailures.length > 0) {
    matcherFailures.slice(0, 20).forEach((f) =>
      console.log(`  ${f.qId}: "${f.term}" esperado=${f.expected} obtenido=${f.got} ambig=${f.ambig}`)
    );
  }

  assert.equal(aliasCollisions.length, 0, `Se encontraron ${aliasCollisions.length} colisiones de alias`);
  assert.equal(matcherFailures.length, 0, `Se encontraron ${matcherFailures.length} fallos de round-trip en el matcher`);

  // 5. Print stats
  console.log(`\nTotal de respuestas puntuables: ${totalAnswers} (media ${(totalAnswers / total).toFixed(2)}/pregunta)`);
  console.log(`Total de sinónimos/alias registrados: ${totalSynonyms}`);
  console.log('Distribución por número de respuestas:', ansCountDist);
  console.log('Distribución por categoría:');
  for (const cat of T5I_CATEGORIES) {
    console.log(`  - ${cat.id} (${cat.label}): ${catDist[cat.id] || 0}`);
  }

  // 6. Test duplicate cancellation & unranked answers on editorial questions
  const edCine = T5I_QUESTIONS.find((q) => q.id === 't5i_ed_ent_cine_objetos')!;
  const res1 = resolveT5iRound({
    roundNumber: 1,
    question: edCine,
    players: [
      { id: 'p1', name: 'Ana', avatar: '😀', color: '#38bdf8', teamId: null, score: 0, validUniqueCount: 0, duplicateCount: 0, outsideRankingCount: 0, missingCount: 0, roundBestCount: 0, isHost: true, isConnected: true, isManual: false },
      { id: 'p2', name: 'Luis', avatar: '😎', color: '#fb7185', teamId: null, score: 0, validUniqueCount: 0, duplicateCount: 0, outsideRankingCount: 0, missingCount: 0, roundBestCount: 0, isHost: false, isConnected: true, isManual: false },
      { id: 'p3', name: 'Eva', avatar: '🦊', color: '#34d399', teamId: null, score: 0, validUniqueCount: 0, duplicateCount: 0, outsideRankingCount: 0, missingCount: 0, roundBestCount: 0, isHost: false, isConnected: true, isManual: false },
      { id: 'p4', name: 'Pol', avatar: '🐼', color: '#fbbf24', teamId: null, score: 0, validUniqueCount: 0, duplicateCount: 0, outsideRankingCount: 0, missingCount: 0, roundBestCount: 0, isHost: false, isConnected: true, isManual: false },
    ],
    teams: [],
    rawSubmissions: new Map([
      ['p1', 'palomitas'],
      ['p2', 'pochoclo'], // regional alias -> duplicate cancellation!
      ['p3', 'butacas'],
      ['p4', 'extintor'], // plausible-sounding but outside ranking -> 0 pts, NOT duplicate
    ]),
  });
  assert.equal(res1.submissions.find((s) => s.playerId === 'p1')!.outcome, 'DUPLICATE');
  assert.equal(res1.submissions.find((s) => s.playerId === 'p1')!.pointsAwarded, 0);
  assert.equal(res1.submissions.find((s) => s.playerId === 'p2')!.outcome, 'DUPLICATE');
  assert.equal(res1.submissions.find((s) => s.playerId === 'p2')!.pointsAwarded, 0);
  assert.equal(res1.submissions.find((s) => s.playerId === 'p3')!.outcome, 'VALID_UNIQUE');
  assert.equal(res1.submissions.find((s) => s.playerId === 'p3')!.pointsAwarded, 74);
  assert.equal(res1.submissions.find((s) => s.playerId === 'p4')!.outcome, 'OUTSIDE_RANKING');
  assert.equal(res1.submissions.find((s) => s.playerId === 'p4')!.pointsAwarded, 0);
  console.log('\n✅ Cancelación de duplicados por alias (palomitas/pochoclo) y respuesta fuera de ranking verificadas.');

  // 7. Multi-match simulation (200 matches × 15 rounds + 10 consecutive matches cross-match check)
  const eligible = getEligibleT5iQuestions({
    selectedCategories: T5I_CATEGORIES.map((c) => c.id),
    familyFriendlyOnly: true,
  });
  let exactMatchRepeats = 0;
  let consecutiveCatRepeats = 0;
  const sampledIds = new Set<string>();
  const simCatCounts: Record<string, number> = {};

  for (let m = 0; m < 200; m++) {
    let bag = createShuffledQuestionBag(eligible);
    const used = new Set<string>();
    const recentCats: typeof T5I_CATEGORIES[number]['id'][] = [];
    for (let r = 0; r < 15; r++) {
      const draw = drawNextQuestion({ bag, usedQuestionIds: used, eligibleQuestions: eligible, recentCategories: recentCats });
      assert.ok(draw.question && !draw.exhausted);
      if (used.has(draw.question.id)) exactMatchRepeats++;
      if (recentCats.length > 0 && recentCats[recentCats.length - 1] === draw.question.category) {
        consecutiveCatRepeats++;
      }
      used.add(draw.question.id);
      sampledIds.add(draw.question.id);
      simCatCounts[draw.question.category] = (simCatCounts[draw.question.category] || 0) + 1;
      recentCats.push(draw.question.category);
      bag = draw.remainingBag;
    }
  }

  // Consecutive matches cross-match test (10 matches × 10 rounds = 100 Qs, cap 120)
  const crossMatchIds: string[] = [];
  let crossMatchRepeats = 0;
  const seenAcross10 = new Set<string>();
  for (let m = 0; m < 10; m++) {
    let bag = createShuffledQuestionBag(eligible);
    const used = new Set<string>();
    const recentCats: typeof T5I_CATEGORIES[number]['id'][] = [];
    for (let r = 0; r < 10; r++) {
      const draw = drawNextQuestion({
        bag,
        usedQuestionIds: used,
        eligibleQuestions: eligible,
        recentCategories: recentCats,
        crossMatchUsedIds: new Set(crossMatchIds),
      });
      assert.ok(draw.question);
      if (seenAcross10.has(draw.question.id)) crossMatchRepeats++;
      seenAcross10.add(draw.question.id);
      used.add(draw.question.id);
      recentCats.push(draw.question.category);
      crossMatchIds.push(draw.question.id);
      bag = draw.remainingBag;
    }
  }

  assert.equal(exactMatchRepeats, 0, `Repeticiones exactas dentro de partida: ${exactMatchRepeats}`);
  assert.equal(consecutiveCatRepeats, 0, `Repeticiones consecutivas de categoría: ${consecutiveCatRepeats}`);
  assert.equal(crossMatchRepeats, 0, `Repeticiones entre 10 partidas consecutivas: ${crossMatchRepeats}`);

  console.log(`\n=== SIMULACIÓN DE 200 PARTIDAS (3.000 rondas) ===`);
  console.log(`Repeticiones exactas en partida: ${exactMatchRepeats}`);
  console.log(`Repeticiones consecutivas de categoría: ${consecutiveCatRepeats}`);
  console.log(`Repeticiones en 10 partidas consecutivas (100 Qs): ${crossMatchRepeats}`);
  console.log(`Cobertura única muestreada: ${sampledIds.size}/${eligible.length} (${((sampledIds.size / eligible.length) * 100).toFixed(1)}%)`);
  console.log('Distribución en simulación:', simCatCounts);

  console.log('\n🎉 AUDITORÍA INTEGRAL COMPLETADA CON ÉXITO.');
}

main();
