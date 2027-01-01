import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { T5I_QUESTIONS } from '../src/data/top5Imposible/questions';
import { matchSpanishAnswer } from '../src/data/top5Imposible/matcher';
import { resolveT5iRound } from '../src/data/top5Imposible/engine';
import type { T5iPlayer, T5iQuestion, T5iRoomState, T5iServerMessage } from '../src/types/top5Imposible';
import { Top5ImposibleServer } from '../server/top5ImposibleGameServer';

function makePlayer(id: string, name: string): T5iPlayer {
  return {
    id,
    name,
    avatar: '🧠',
    color: '#06b6d4',
    teamId: null,
    score: 0,
    validUniqueCount: 0,
    duplicateCount: 0,
    outsideRankingCount: 0,
    missingCount: 0,
    roundBestCount: 0,
    isHost: id === 'p1',
    isConnected: true,
    isManual: false,
  };
}

function makeSyntheticQuestion(id: string, prompt: string, labels: string[]): T5iQuestion {
  assert.equal(labels.length, 10, `Synthetic question ${id} must have 10 answers`);
  const scale = [100, 86, 74, 62, 52, 42, 33, 25, 18, 12];
  return {
    id,
    sourceId: id,
    prompt,
    originalQuestionEn: '',
    category: 'vida-cotidiana',
    familyFriendly: true,
    verificationStatus: 'editorial_ranking',
    sourceName: 'Test',
    sourceDataset: 'editorial_curated',
    sourceUrl: '',
    license: 'FAM2PLAY',
    totalResponses: 0,
    answers: labels.map((label, i) => ({
      id: `${id}_a${i + 1}`,
      label,
      originalLabelEn: '',
      originalCount: 0,
      percentage: 0,
      points: scale[i],
      rank: i + 1,
      synonyms: [label],
    })),
  };
}

function testPromptPositiveAndNegativeCases() {
  let posPassed = 0;
  let posTotal = 0;
  let negPassed = 0;
  let negTotal = 0;

  const expectMatch = (q: T5iQuestion, input: string, expectedLabel: string, desc: string) => {
    posTotal++;
    const res = matchSpanishAnswer(input, q);
    assert.ok(
      res.matched && res.answer?.label === expectedLabel,
      `[POS FAIL] ${desc}: "${input}" -> got matched=${res.matched} label="${res.answer?.label}" ambig=${res.ambiguous} type=${res.matchType} (expected "${expectedLabel}")`
    );
    posPassed++;
  };

  const expectNotLabel = (q: T5iQuestion, input: string, forbiddenLabel: string, desc: string) => {
    negTotal++;
    const res = matchSpanishAnswer(input, q);
    assert.ok(
      !res.matched || res.answer?.label !== forbiddenLabel,
      `[NEG FAIL] ${desc}: "${input}" WRONGLY matched "${forbiddenLabel}" (type=${res.matchType})`
    );
    negPassed++;
  };

  const expectReject = (q: T5iQuestion, input: string, desc: string) => {
    negTotal++;
    const res = matchSpanishAnswer(input, q);
    assert.ok(
      !res.matched,
      `[NEG FAIL] ${desc}: "${input}" WRONGLY matched "${res.answer?.label}" (type=${res.matchType})`
    );
    negPassed++;
  };

  // A. Real active question ed_p11_032 (ironing)
  const qIron = T5I_QUESTIONS.find((q) => q.sourceId === 'ed_p11_032')!;
  assert.ok(qIron && qIron.answers.length === 10);
  expectMatch(qIron, 'La ropa se arruga más', 'La ropa se arruga', 'real p11_032 wrinkle intensify');
  expectMatch(qIron, 'Queda más arrugada', 'La ropa se arruga', 'real p11_032 wrinkle paraphrase');
  expectMatch(qIron, 'Se forman arrugas', 'La ropa se arruga', 'real p11_032 wrinkle nominal');
  expectMatch(qIron, 'Quemarte', 'Quemarte', 'real p11_032 self-burn');
  expectMatch(qIron, 'Me quemo', 'Quemarte', 'real p11_032 1st person burn');
  expectMatch(qIron, 'Quemarse', 'Quemarte', 'real p11_032 infinitive reflexive burn');
  expectNotLabel(qIron, 'Quemar la ropa', 'Quemarte', 'real p11_032 object burn != self burn');
  expectNotLabel(qIron, 'La ropa se quema', 'La ropa se arruga', 'real p11_032 burn != wrinkle');
  expectNotLabel(qIron, 'La ropa se rompe', 'La ropa se arruga', 'real p11_032 tear != wrinkle');
  expectReject(qIron, 'No quemar la ropa', 'real p11_032 negated burn');
  expectReject(qIron, 'Sin arrugas', 'real p11_032 negation sin');

  // B. Real active question ed_p11_080 (sunlight)
  const qSun = T5I_QUESTIONS.find((q) => q.sourceId === 'ed_p11_080')!;
  assert.ok(qSun && qSun.answers.length === 10);
  expectMatch(qSun, 'Cerrar las cortinas', 'Echar las cortinas', 'real p11_080 cerrar cortinas');
  expectMatch(qSun, 'Correr las cortinas', 'Echar las cortinas', 'real p11_080 correr cortinas');
  expectNotLabel(qSun, 'Bajar la persiana', 'Echar las cortinas', 'real p11_080 persiana != cortinas');
  expectNotLabel(qSun, 'Abrir las cortinas', 'Echar las cortinas', 'real p11_080 abrir != echar');
  expectReject(qSun, 'No cerrar las cortinas', 'real p11_080 negated cerrar');
  expectReject(qSun, 'Nunca bajar la persiana', 'real p11_080 negated nunca');
  expectReject(qSun, 'Abrir la ventana', 'real p11_080 unrelated action');

  // C. Synthetic pure-label tests (NO custom synonyms!) to test the semantic validator itself
  const synIron = makeSyntheticQuestion('syn_iron', '¿Qué puede pasar si planchas mal?', [
    'La ropa se arruga',
    'Quemarse',
    'Olvidar desenchufar',
    'Manchar la prenda',
    'Dejar brillo',
    'Romper un botón',
    'Tirar agua',
    'Fundir la tela',
    'Tropezar con el cable',
    'Hacer humo',
  ]);
  expectMatch(synIron, 'La ropa se arruga más', 'La ropa se arruga', 'synthetic wrinkle intensify');
  expectMatch(synIron, 'Queda más arrugada', 'La ropa se arruga', 'synthetic wrinkle participle');
  expectMatch(synIron, 'Se forman arrugas', 'La ropa se arruga', 'synthetic wrinkle noun phrase');
  expectMatch(synIron, 'Quemarte', 'Quemarse', 'synthetic reflexive -te');
  expectMatch(synIron, 'Me quemo', 'Quemarse', 'synthetic reflexive me quemo');
  expectNotLabel(synIron, 'Quemar la ropa', 'Quemarse', 'synthetic object burn != reflexive');
  expectNotLabel(synIron, 'La ropa se quema', 'La ropa se arruga', 'synthetic ropa se quema != arruga');
  expectNotLabel(synIron, 'La ropa se rompe', 'La ropa se arruga', 'synthetic ropa se rompe != arruga');
  expectReject(synIron, 'No quemarse', 'synthetic negated reflexive');

  const synCurtains = makeSyntheticQuestion('syn_curtains', '¿Qué haces para que no entre sol?', [
    'Echar las cortinas',
    'Bajar el toldo',
    'Mover la silla',
    'Ponerte gafas',
    'Apagar la lámpara',
    'Cambiar de cuarto',
    'Usar gorra',
    'Cerrar los ojos',
    'Dar la espalda',
    'Tapar con la mano',
  ]);
  expectMatch(synCurtains, 'Cerrar las cortinas', 'Echar las cortinas', 'synthetic cerrar cortinas');
  expectMatch(synCurtains, 'Correr las cortinas', 'Echar las cortinas', 'synthetic correr cortinas');
  expectReject(synCurtains, 'Bajar la persiana', 'synthetic persiana != cortinas');
  expectReject(synCurtains, 'Abrir las cortinas', 'synthetic abrir != echar');
  expectReject(synCurtains, 'No cerrar las cortinas', 'synthetic negated cerrar');

  // D. Duplicate-scoring prevention across semantic paraphrases
  const dupRound = resolveT5iRound({
    roundNumber: 1,
    question: qIron,
    players: [makePlayer('p1', 'Ana'), makePlayer('p2', 'Luis'), makePlayer('p3', 'Marta')],
    teams: [],
    rawSubmissions: new Map([
      ['p1', 'La ropa se arruga más'],
      ['p2', 'Se forman arrugas'],
      ['p3', 'Quemar la ropa'],
    ]),
  });
  const s1 = dupRound.submissions.find((s) => s.playerId === 'p1')!;
  const s2 = dupRound.submissions.find((s) => s.playerId === 'p2')!;
  const s3 = dupRound.submissions.find((s) => s.playerId === 'p3')!;
  assert.equal(s1.outcome, 'DUPLICATE');
  assert.equal(s2.outcome, 'DUPLICATE');
  assert.equal(s1.canonicalAnswerId, s2.canonicalAnswerId);
  assert.equal(s1.pointsAwarded, 0);
  assert.equal(s2.pointsAwarded, 0);
  assert.equal(s3.outcome, 'VALID_UNIQUE');
  assert.notEqual(s3.canonicalAnswerId, s1.canonicalAnswerId);

  // E. Reflexive vs object burn must NOT cancel each other
  const burnRound = resolveT5iRound({
    roundNumber: 2,
    question: qIron,
    players: [makePlayer('p1', 'Ana'), makePlayer('p2', 'Luis')],
    teams: [],
    rawSubmissions: new Map([
      ['p1', 'Me quemo'],
      ['p2', 'Quemar la ropa'],
    ]),
  });
  assert.equal(burnRound.submissions[0].outcome, 'VALID_UNIQUE');
  assert.equal(burnRound.submissions[1].outcome, 'VALID_UNIQUE');
  assert.notEqual(burnRound.submissions[0].canonicalAnswerId, burnRound.submissions[1].canonicalAnswerId);

  // F. Persiana vs Cortinas must NOT cancel each other
  const sunRound = resolveT5iRound({
    roundNumber: 3,
    question: qSun,
    players: [makePlayer('p1', 'Ana'), makePlayer('p2', 'Luis'), makePlayer('p3', 'Eva')],
    teams: [],
    rawSubmissions: new Map([
      ['p1', 'Bajar la persiana'],
      ['p2', 'Cerrar las cortinas'],
      ['p3', 'Correr las cortinas'],
    ]),
  });
  const sp1 = sunRound.submissions.find((s) => s.playerId === 'p1')!;
  const sp2 = sunRound.submissions.find((s) => s.playerId === 'p2')!;
  const sp3 = sunRound.submissions.find((s) => s.playerId === 'p3')!;
  assert.equal(sp1.outcome, 'VALID_UNIQUE');
  assert.equal(sp2.outcome, 'DUPLICATE');
  assert.equal(sp3.outcome, 'DUPLICATE');
  assert.equal(sp2.canonicalAnswerId, sp3.canonicalAnswerId);
  assert.notEqual(sp1.canonicalAnswerId, sp2.canonicalAnswerId);

  console.log(`✅ Positive semantic cases: ${posPassed}/${posTotal} passed`);
  console.log(`✅ Negative & negation cases: ${negPassed}/${negTotal} passed`);
  console.log('✅ Duplicate-scoring prevention (paraphrases & distinct actions) passed');
}

function testBankSamplingAndPerformance() {
  const start = performance.now();
  let tested = 0;
  let matched = 0;
  // Deterministic stride across all 2,129 questions
  for (let i = 0; i < T5I_QUESTIONS.length; i += 7) {
    const q = T5I_QUESTIONS[i];
    for (const a of q.answers) {
      const res = matchSpanishAnswer(a.label, q);
      tested++;
      if (res.matched && res.canonicalId === a.id) matched++;
      else {
        throw new Error(`Sample round-trip fail in ${q.id}: "${a.label}" -> got ${res.canonicalId} (expected ${a.id})`);
      }
    }
  }
  const elapsedMs = performance.now() - start;
  const avgMs = elapsedMs / tested;
  assert.ok(avgMs < 2, `Matcher too slow: ${avgMs.toFixed(3)}ms/call`);
  console.log(`✅ Random-stride bank sampling: ${matched}/${tested} matched (${elapsedMs.toFixed(1)}ms total, ${avgMs.toFixed(3)}ms/call)`);
}

async function testTenPlayerWebSocketMatch() {
  const srv = new Top5ImposibleServer();
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    srv.wss.handleUpgrade(req, socket, head, (ws) => {
      srv.wss.emit('connection', ws, req);
    });
  });
  await new Promise<void>((res) => httpServer.listen(0, '127.0.0.1', () => res()));
  const addr = httpServer.address() as { port: number };
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/top-5-imposible`;

  const clients: WebSocket[] = [];
  const states: Array<T5iRoomState | null> = Array(10).fill(null);
  const waiters: Array<() => void> = [];

  const waitFor = async (pred: () => boolean, label: string, timeoutMs = 6000) => {
    const deadline = Date.now() + timeoutMs;
    while (!pred()) {
      const rem = deadline - Date.now();
      if (rem <= 0) throw new Error(`Timeout waiting for ${label}`);
      await new Promise<void>((res) => {
        const t = setTimeout(res, Math.min(rem, 150));
        waiters.push(() => {
          clearTimeout(t);
          res();
        });
      });
    }
  };

  try {
    const room = srv.createRoomDirect(
      { id: 'u0', name: 'J0', avatar: '😀', color: '#38bdf8' },
      { gameMode: 'INDIVIDUAL', deviceMode: 'MULTI', totalRounds: 1, answerTimerSeconds: 20 }
    );

    for (let i = 0; i < 10; i++) {
      const ws = new WebSocket(wsUrl);
      clients.push(ws);
      ws.on('message', (data) => {
        const msg = JSON.parse(String(data)) as T5iServerMessage;
        if (msg.type === 'ROOM_STATE') {
          states[i] = msg.state;
          const copy = [...waiters];
          waiters.length = 0;
          for (const fn of copy) fn();
        }
      });
      await new Promise<void>((res, rej) => {
        ws.once('open', () => res());
        ws.once('error', rej);
      });
      ws.send(JSON.stringify({ type: 'JOIN_ROOM', code: room.code, player: { id: `u${i}`, name: `J${i}`, avatar: '😀', color: '#38bdf8' } }));
    }

    await waitFor(() => states[0]?.players.length === 10, '10 players joined');
    clients[0].send(JSON.stringify({ type: 'START_GAME', requestId: 's10' }));
    await waitFor(() => states.every((s) => s?.phase === 'QUESTION_ACTIVE'), 'all 10 in QUESTION_ACTIVE');

    const qId = states[0]!.activeRound!.questionId;
    const roundId = states[0]!.activeRound!.roundId;
    const q = T5I_QUESTIONS.find((item) => item.id === qId)!;
    assert.equal(q.answers.length, 10, 'Active WS question must have strictly 10 canonical answers');

    // Privacy check before reveal
    const raw = JSON.stringify(states[1]);
    assert.ok(!raw.includes(q.answers[0].id), 'Answer ID leaked before reveal in 10-player WS room!');

    // Players 0 & 1 collide on rank 1; players 2..9 each pick distinct ranks 2..9
    const submissions = [
      q.answers[0].label,
      q.answers[0].synonyms[q.answers[0].synonyms.length - 1],
      ...q.answers.slice(1, 9).map((a) => a.label),
    ];
    for (let i = 0; i < 10; i++) {
      clients[i].send(JSON.stringify({ type: 'SUBMIT_ANSWER', roundId, text: submissions[i], requestId: `sub_${i}` }));
    }

    await waitFor(() => states.every((s) => s?.phase === 'ROUND_REVEAL'), 'all 10 in ROUND_REVEAL');
    const rev = states[0]!.lastReveal!;
    assert.equal(rev.rankedAnswers.length, 10, 'Reveal must show all 10 ranked answers');
    assert.equal(rev.submissions.filter((s) => s.outcome === 'DUPLICATE').length, 2);
    assert.equal(rev.submissions.filter((s) => s.outcome === 'VALID_UNIQUE').length, 8);
    console.log('✅ 10-player WebSocket concurrency test passed (privacy, 10 ranked answers, 2 duplicates + 8 unique)');
  } finally {
    clients.forEach((c) => c.close());
    await new Promise<void>((res) => httpServer.close(() => res()));
  }
}

async function main() {
  console.log('=== TEST SEMÁNTICO Y CONCURRENCIA: LA RESPUESTA POPULAR ===\n');
  testPromptPositiveAndNegativeCases();
  testBankSamplingAndPerformance();
  await testTenPlayerWebSocketMatch();
  console.log('\n🎉 ALL SEMANTIC & 10-PLAYER TESTS PASSED!');
}

main().catch((err) => {
  console.error('❌ Semantic test failed:', err);
  process.exit(1);
});
