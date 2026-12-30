import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import {
  RARISIMO_CATEGORIES,
  RARISIMO_MAX_PLAYERS,
  RARISIMO_TIERS,
  type RarisimoRoomState,
  type RarisimoServerMessage,
} from '../src/types/rarisimo';
import {
  getAllValidatedConfigurations,
  getRarisimoCatalogStats,
  pickNextRarisimoQuestion,
  validateGeneratedQuestion,
} from '../src/data/rarisimo/generator';
import { matchRarisimoAnswer, normalizeRarisimoText, stripLeadingArticle } from '../src/data/rarisimo/matcher';
import { RarisimoServer } from '../server/rarisimoGameServer';

class TestClient {
  public ws: WebSocket;
  public messages: RarisimoServerMessage[] = [];
  private checked = 0;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => {
      try {
        this.messages.push(JSON.parse(String(raw)) as RarisimoServerMessage);
      } catch {
        // ignore
      }
    });
  }

  public async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', (err) => reject(err));
    });
  }

  public send(msg: object): void {
    this.ws.send(JSON.stringify(msg));
  }

  public async waitForState(
    predicate: (s: RarisimoRoomState) => boolean,
    timeoutMs = 8000,
    label = 'state',
  ): Promise<RarisimoRoomState> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      while (this.checked < this.messages.length) {
        const m = this.messages[this.checked++];
        if (m.type === 'ROOM_STATE' && predicate(m.state)) {
          return m.state;
        }
      }
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error(`Timeout waiting for ${label}`);
  }

  public close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function runTests() {
  console.log('=== PRUEBAS DE RARÍSIMO ===\n');

  // 1. Catalog & Procedural Validation
  const stats = getRarisimoCatalogStats();
  const all = getAllValidatedConfigurations();

  console.log('Estadísticas del catálogo:');
  console.log(`- Plantillas totales: ${stats.totalTemplates}`);
  console.log(`- Configuraciones validadas: ${stats.totalValidatedConfigurations}`);
  console.log(`- Universos completos: ${stats.completeUniverseConfigurations}`);
  console.log(`- Aptas para familia: ${stats.familyFriendlyConfigurations}`);
  console.log('- Por categoría:', JSON.stringify(stats.categoryCounts));
  if (stats.datasetCounts) {
    console.log('- Cobertura de datasets:', JSON.stringify(stats.datasetCounts));
  }

  assert.ok(all.length >= 100, `Expected >=100 validated configs, got ${all.length}`);

  for (const cat of RARISIMO_CATEGORIES) {
    assert.ok(
      (stats.categoryCounts[cat.id] ?? 0) > 0,
      `Category ${cat.id} has 0 validated configurations!`,
    );
  }

  for (const q of all) {
    assert.equal(validateGeneratedQuestion(q), true, `Question failed validation: ${q.configKey}`);
    const rare = q.answers.filter((a) => a.tier === 'RARISIMO' && a.points === 100);
    assert.equal(rare.length, 1, `Question ${q.configKey} must have EXACTLY 1 100-pt answer (got ${rare.length})`);
    const seen = new Set<string>();
    for (const a of q.answers) {
      assert.equal(a.points, RARISIMO_TIERS[a.tier].points);
      const k = stripLeadingArticle(normalizeRarisimoText(a.label));
      assert.ok(!seen.has(k), `Duplicate canonical answer ${k} in ${q.configKey}`);
      seen.add(k);
    }
  }
  console.log('✓ Test 1: Catálogo procedural (>=100 configs, 12 categorías, exactamente 1 respuesta de 100 pts por pregunta)');

  // 2. Non-repetition & consecutive template diversity
  const used = new Set<string>();
  let lastTpl: string | null = null;
  let lastCat: (typeof RARISIMO_CATEGORIES)[number]['id'] | null = null;
  let consecutiveSameTpl = 0;
  for (let i = 0; i < 20; i++) {
    const q = pickNextRarisimoQuestion({
      categories: RARISIMO_CATEGORIES.map((c) => c.id),
      familyFriendlyOnly: true,
      usedConfigKeys: used,
      lastTemplateId: lastTpl,
      lastCategory: lastCat,
    });
    assert.ok(q, `Round ${i + 1} failed to pick a question`);
    assert.ok(!used.has(q.configKey), `Repeated configKey ${q.configKey}`);
    if (q.templateId === lastTpl) consecutiveSameTpl++;
    used.add(q.configKey);
    lastTpl = q.templateId;
    lastCat = q.category;
  }
  assert.equal(consecutiveSameTpl, 0, 'Consecutive rounds should not repeat templateId');
  console.log('✓ Test 2: Sin repeticiones ni plantillas consecutivas idénticas en 20 rondas');

  // 3. Spanish normalization, regional synonyms, autocorrection & ambiguity
  const geoAmerica = all.find((q) => q.configKey === 'geo_country_continent:america');
  assert.ok(geoAmerica, 'Missing geo_country_continent:america');
  assert.equal(matchRarisimoAnswer(geoAmerica, 'EE. UU.').answer?.label, 'Estados Unidos');
  assert.equal(matchRarisimoAnswer(geoAmerica, 'USA').answer?.label, 'Estados Unidos');
  assert.equal(matchRarisimoAnswer(geoAmerica, 'Estados Unidos').answer?.label, 'Estados Unidos');
  assert.equal(matchRarisimoAnswer(geoAmerica, 'mexico').answer?.label, 'México');
  assert.equal(matchRarisimoAnswer(geoAmerica, 'Brasill').autoCorrected, true);
  assert.equal(matchRarisimoAnswer(geoAmerica, 'Brasill').answer?.label, 'Brasil');

  const techDev = all.find((q) => q.configKey === 'tec_kind:dispositivo');
  assert.ok(techDev, 'Missing tec_kind:dispositivo');
  assert.equal(matchRarisimoAnswer(techDev, 'celular').answer?.label, 'Teléfono móvil');
  assert.equal(matchRarisimoAnswer(techDev, 'móvil').answer?.label, 'Teléfono móvil');
  assert.equal(matchRarisimoAnswer(techDev, 'computadora').answer?.label, 'Ordenador');
  assert.equal(matchRarisimoAnswer(techDev, 'PC').answer?.label, 'Ordenador');

  const fruits = all.find((q) => q.configKey === 'foo_kind:fruta');
  assert.ok(fruits, 'Missing foo_kind:fruta');
  assert.equal(matchRarisimoAnswer(fruits, 'palta').answer?.label, 'Aguacate');
  assert.equal(matchRarisimoAnswer(fruits, 'frutilla').answer?.label, 'Fresa');
  assert.equal(matchRarisimoAnswer(fruits, 'durazno').answer?.label, 'Melocotón');

  const glass = all.find((q) => q.configKey === 'gen_object_property:transparent');
  assert.ok(glass, 'Missing gen_object_property:transparent');
  assert.equal(matchRarisimoAnswer(glass, 'lentes').answer?.label, 'Gafas');
  assert.equal(matchRarisimoAnswer(glass, 'anteojos').answer?.label, 'Gafas');

  const letterM = all.find((q) => q.configKey === 'geo_country_letter:M');
  assert.ok(letterM, 'Missing geo_country_letter:M');
  const invalidLetter = matchRarisimoAnswer(letterM, 'Francia');
  assert.equal(invalidLetter.status, 'INVALID');
  assert.ok(invalidLetter.reason?.includes('M'), 'Should explain starting letter constraint');

  const africa = all.find((q) => q.configKey === 'geo_country_continent:africa');
  assert.ok(africa, 'Missing geo_country_continent:africa');
  const typoMad = matchRarisimoAnswer(africa, 'Madagazcr');
  assert.ok(
    typoMad.status === 'VALID' || typoMad.status === 'NEEDS_CLARIFICATION',
    'Minor typo on Madagascar should auto-correct or ask clarification',
  );

  // Aliases: EEUU, UK, Méjico
  const eeuu = matchRarisimoAnswer(geoAmerica, 'EEUU');
  assert.equal(eeuu.status, 'VALID');
  assert.equal(eeuu.answer?.label, 'Estados Unidos');
  assert.equal(eeuu.autoCorrected, true);

  const mejico = matchRarisimoAnswer(geoAmerica, 'Méjico');
  assert.equal(mejico.status, 'VALID');
  assert.equal(mejico.answer?.label, 'México');
  assert.equal(mejico.autoCorrected, true);

  const geoEurope = all.find((q) => q.configKey === 'geo_country_continent:europa');
  assert.ok(geoEurope, 'Missing geo_country_continent:europa');
  const uk = matchRarisimoAnswer(geoEurope, 'UK');
  assert.equal(uk.status, 'VALID');
  assert.equal(uk.answer?.label, 'Reino Unido');
  assert.equal(uk.autoCorrected, true);

  console.log('✓ Test 3: Normalización, sinónimos España/LatAm (EEUU, UK, Méjico), autocorrección y restricciones');

  // 3b. Complete Spanish provinces (50) + confusable pair guardrail + 118 IUPAC elements
  const spainAll = all.find((q) => q.configKey === 'geo_spain_provinces:all');
  assert.ok(spainAll, 'Missing geo_spain_provinces:all');
  assert.equal(spainAll.isCompleteUniverse, true, 'Spanish provinces must be marked as complete universe');
  assert.equal(spainAll.answers.length, 50, `Expected 50 Spanish provinces, got ${spainAll.answers.length}`);

  const mustAcceptProvinces = ['Palencia', 'Valencia', 'Soria', 'Teruel', 'Lugo', 'Cuenca', 'Huesca', 'Zamora', 'Cádiz', 'Burgos'];
  for (const prov of mustAcceptProvinces) {
    const m = matchRarisimoAnswer(spainAll, prov);
    assert.equal(m.status, 'VALID', `Province ${prov} must be VALID`);
    assert.equal(m.answer?.label, prov, `Province ${prov} must map to exact canonical ${prov}, got ${m.answer?.label}`);
  }

  // Paléncia (accent typo) -> Palencia with autoCorrected: true
  const palenciaAccent = matchRarisimoAnswer(spainAll, 'Paléncia');
  assert.equal(palenciaAccent.status, 'VALID');
  assert.equal(palenciaAccent.answer?.label, 'Palencia');
  assert.equal(palenciaAccent.autoCorrected, true);

  // Sevila (typo) -> Sevilla with autoCorrected: true
  const sevila = matchRarisimoAnswer(spainAll, 'Sevila');
  assert.equal(sevila.status, 'VALID');
  assert.equal(sevila.answer?.label, 'Sevilla');
  assert.equal(sevila.autoCorrected, true);

  // Balencia -> NEEDS_CLARIFICATION with BOTH Valencia & Palencia (never silently swapped!)
  const balencia = matchRarisimoAnswer(spainAll, 'Balencia');
  assert.equal(balencia.status, 'NEEDS_CLARIFICATION', `Expected NEEDS_CLARIFICATION for Balencia, got ${balencia.status}`);
  const candLabels = (balencia.candidates ?? []).map((c) => c.label);
  assert.ok(candLabels.includes('Valencia') && candLabels.includes('Palencia'), `Expected both Valencia & Palencia in candidates, got ${candLabels.join(', ')}`);

  // Castilla y León subset
  const spainCyL = all.find((q) => q.configKey === 'geo_spain_provinces:cyl');
  assert.ok(spainCyL, 'Missing geo_spain_provinces:cyl');
  assert.equal(spainCyL.answers.length, 9, `Expected 9 CyL provinces, got ${spainCyL.answers.length}`);
  assert.equal(matchRarisimoAnswer(spainCyL, 'Palencia').status, 'VALID');
  assert.equal(matchRarisimoAnswer(spainCyL, 'Soria').status, 'VALID');

  // Complete universe miss -> INVALID
  const invalidProv = matchRarisimoAnswer(spainAll, 'NarniaProvinciaXYZ');
  assert.equal(invalidProv.status, 'INVALID', 'Miss inside complete universe must be INVALID');

  // Partial curated dataset miss -> UNVERIFIED (must NOT falsely claim factual error)
  const partialRivers = all.find((q) => q.configKey.startsWith('geo_rivers:') && !q.isCompleteUniverse);
  assert.ok(partialRivers, 'Missing partial rivers question');
  const unverifiedRiver = matchRarisimoAnswer(partialRivers, 'Río Ficticio de Prueba QZX');
  assert.equal(unverifiedRiver.status, 'UNVERIFIED', `Expected UNVERIFIED on partial curated dataset, got ${unverifiedRiver.status}`);

  // ALL 118 IUPAC chemical elements
  const elementsAll = all.find((q) => q.configKey === 'sci_element_group:all');
  assert.ok(elementsAll, 'Missing sci_element_group:all');
  assert.equal(elementsAll.isCompleteUniverse, true, 'All elements must be marked as complete universe');
  assert.equal(elementsAll.answers.length, 118, `Expected 118 chemical elements, got ${elementsAll.answers.length}`);

  console.log('✓ Test 3b: 50 provincias (Palencia/Valencia protegidas, Paléncia/Sevila), 118 elementos IUPAC, INVALID vs UNVERIFIED');

  // 4. WebSocket Integration Test (2 players: security, duplicate FULL POINTS, report, reconnect, rematch)
  const server = http.createServer();
  const rarisimoServer = new RarisimoServer();
  server.on('upgrade', (req, socket, head) => {
    rarisimoServer.wss.handleUpgrade(req, socket, head, (ws) => {
      rarisimoServer.wss.emit('connection', ws, req);
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/rarisimo`;

  try {
    const created = rarisimoServer.createRoomDirect({ id: 'p1', name: 'Ana', avatar: '⚡' });
    const code = created.code;

    const c1 = new TestClient(wsUrl);
    const c2 = new TestClient(wsUrl);
    await Promise.all([c1.open(), c2.open()]);

    c1.send({ type: 'JOIN_ROOM', roomCode: code, playerId: 'p1', name: 'Ana', avatar: '⚡' });
    c2.send({ type: 'JOIN_ROOM', roomCode: code, playerId: 'p2', name: 'Luis', avatar: '💎' });

    await c1.waitForState((s) => s.players.length === 2, 4000, '2 players in lobby');

    // Configure 2 rounds, 15s timer, only geography
    c1.send({
      type: 'UPDATE_CONFIG',
      config: { totalRounds: 2, timerSeconds: 15, categories: ['geografia'] },
    });
    await c1.waitForState((s) => s.config.totalRounds === 2 && s.config.timerSeconds === 15);

    c1.send({ type: 'START_GAME' });
    const active1 = await c1.waitForState((s) => s.phase === 'QUESTION_ACTIVE', 6000, 'round 1 active');

    // STRICT SECURITY: No answer catalog leaked before reveal!
    const rawActiveJson = JSON.stringify(active1);
    assert.ok(!rawActiveJson.includes('"answers":'), 'Must never leak answer catalog before reveal!');
    assert.ok(active1.currentQuestion, 'Current question should exist');

    // Look up the authoritative question record ONLY inside test runner to test identical-answer scoring
    const qRec = all.find((q) => q.id === active1.currentQuestion!.id);
    assert.ok(qRec, 'Question record should exist in generator');
    const sharedAnswer = qRec.answers[0]; // Both players submit the exact same valid answer!

    // Missing answer report test (must not alter active scoring)
    c2.send({ type: 'REPORT_MISSING_ANSWER', text: 'Atlántida', note: 'Prueba' });
    const reportedState = await c2.waitForState((s) => !!s.reportConfirmation, 3000, 'report confirmation');
    assert.ok(reportedState.reportConfirmation?.text.includes('Atlántida'));
    assert.equal(rarisimoServer.getMissingAnswerReports(code).length, 1);

    // Invalid / unverified answer allows retry and matches universe completeness
    c1.send({ type: 'SUBMIT_ANSWER', text: 'ZzzNoExiste999' });
    const fbState = await c1.waitForState(
      (s) => s.pendingFeedback?.status === 'INVALID' || s.pendingFeedback?.status === 'UNVERIFIED',
      3000,
      'invalid or unverified feedback',
    );
    const expectedMissStatus = qRec.isCompleteUniverse ? 'INVALID' : 'UNVERIFIED';
    assert.equal(fbState.pendingFeedback?.status, expectedMissStatus, `Expected ${expectedMissStatus} for ${qRec.configKey}`);

    // Both submit IDENTICAL valid answer -> BOTH MUST RECEIVE FULL RARITY POINTS!
    c1.send({ type: 'SUBMIT_ANSWER', text: sharedAnswer.label });
    await c1.waitForState((s) => !!s.ownSubmission, 3000, 'p1 locked');

    // Ensure p2 cannot see p1's answer before reveal
    const p2StateBeforeReveal = await c2.waitForState(
      (s) => s.submittedPlayerIds.includes('p1'),
      3000,
      'p2 sees p1 submitted flag only',
    );
    assert.ok(!JSON.stringify(p2StateBeforeReveal).includes(sharedAnswer.label) || qRec.prompt.includes(sharedAnswer.label));

    c2.send({ type: 'SUBMIT_ANSWER', text: sharedAnswer.label });
    const reveal1 = await c1.waitForState((s) => s.phase === 'ROUND_REVEAL' && !!s.lastReveal, 4000, 'round 1 reveal');
    const e1 = reveal1.lastReveal!.entries.find((e) => e.playerId === 'p1');
    const e2 = reveal1.lastReveal!.entries.find((e) => e.playerId === 'p2');
    assert.equal(e1?.points, sharedAnswer.points, 'P1 must receive FULL rarity points');
    assert.equal(e2?.points, sharedAnswer.points, 'P2 must ALSO receive FULL rarity points (NO duplicate cancellation!)');
    assert.equal(e1?.sameAnswerCount, 2);

    // Reconnection test: disconnect c2, reconnect, verify score preserved
    const scoreBeforeDrop = e2!.newTotalScore;
    c2.close();
    await new Promise((r) => setTimeout(r, 100));
    const c2b = new TestClient(wsUrl);
    await c2b.open();
    c2b.send({ type: 'JOIN_ROOM', roomCode: code, playerId: 'p2', name: 'Luis', avatar: '💎' });
    const reconnectedState = await c2b.waitForState(
      (s) => s.players.find((p) => p.id === 'p2')?.connected === true,
      3000,
      'p2 reconnected',
    );
    assert.equal(reconnectedState.players.find((p) => p.id === 'p2')?.score, scoreBeforeDrop);

    // Skip reveal -> Round 2 -> hit the 100-pt RARÍSIMO answer -> Final Results
    c1.send({ type: 'SKIP_REVEAL' });
    const active2 = await c1.waitForState(
      (s) => s.phase === 'QUESTION_ACTIVE' && s.round === 2,
      6000,
      'round 2 active',
    );
    const qRec2 = all.find((q) => q.id === active2.currentQuestion!.id);
    assert.ok(qRec2);
    const jackpot = qRec2.answers.find((a) => a.tier === 'RARISIMO')!;
    c1.send({ type: 'SUBMIT_ANSWER', text: jackpot.label });
    c2b.send({ type: 'SUBMIT_ANSWER', text: qRec2.answers[0].label });
    const reveal2 = await c1.waitForState(
      (s) => s.phase === 'ROUND_REVEAL' && s.round === 2,
      4000,
      'round 2 reveal',
    );
    const e1r2 = reveal2.lastReveal!.entries.find((e) => e.playerId === 'p1');
    assert.equal(e1r2?.tier, 'RARISIMO');
    assert.equal(e1r2?.points, 100);

    // Check round 1 tie & round 2 leader tracking
    const r1Board = reveal1.lastReveal!.leaderboard;
    assert.equal(r1Board[0].rank, 1);
    assert.equal(r1Board[1].rank, 1, 'Identical scores in round 1 must tie at rank #1');
    const r2Board = reveal2.lastReveal!.leaderboard;
    assert.equal(r2Board[0].playerId, 'p1');
    assert.equal(r2Board[0].isLeader, true);
    assert.equal(r2Board[1].rank, 2);

    c1.send({ type: 'SKIP_REVEAL' });
    const finalState = await c1.waitForState((s) => s.phase === 'FINAL_RESULTS', 4000, 'final results');
    assert.equal(finalState.finalLeaderboard?.[0].playerId, 'p1');
    assert.equal(finalState.finalLeaderboard?.[0].score, sharedAnswer.points + 100);

    // Rematch test
    c1.send({ type: 'PLAY_AGAIN' });
    const rematchState = await c1.waitForState(
      (s) => s.phase === 'COUNTDOWN' && s.round === 1,
      4000,
      'rematch started',
    );
    assert.equal(rematchState.players[0].score, 0);

    c1.close();
    c2b.close();
    console.log('✓ Test 4: Flujo WS completo (seguridad, coincidencias con puntos completos, reporte, reconexión, 100 pts, podio y revancha)');

    // 5. Solo Mode (1 player) full lifecycle test
    const soloRoom = rarisimoServer.createRoomDirect({ id: 'solo1', name: 'Explorador', avatar: '🚀' });
    const cSolo = new TestClient(wsUrl);
    await cSolo.open();
    cSolo.send({ type: 'JOIN_ROOM', roomCode: soloRoom.code, playerId: 'solo1', name: 'Explorador', avatar: '🚀' });
    await cSolo.waitForState((s) => s.players.length === 1, 3000, 'solo lobby');
    cSolo.send({ type: 'UPDATE_CONFIG', config: { totalRounds: 1, timerSeconds: 15, categories: ['geografia'] } });
    await cSolo.waitForState((s) => s.config.totalRounds === 1, 3000, 'solo config');
    cSolo.send({ type: 'START_GAME' });
    const soloActive = await cSolo.waitForState((s) => s.phase === 'QUESTION_ACTIVE', 6000, 'solo question active');
    const soloQ = all.find((q) => q.id === soloActive.currentQuestion!.id)!;
    cSolo.send({ type: 'SUBMIT_ANSWER', text: soloQ.answers[0].label });
    const soloReveal = await cSolo.waitForState((s) => s.phase === 'ROUND_REVEAL', 4000, 'solo reveal');
    assert.equal(soloReveal.lastReveal?.isSoloMode, true);
    assert.equal(soloReveal.lastReveal?.leaderboard.length, 1);
    cSolo.send({ type: 'SKIP_REVEAL' });
    const soloFinal = await cSolo.waitForState((s) => s.phase === 'FINAL_RESULTS', 4000, 'solo final');
    assert.equal(soloFinal.finalLeaderboard?.length, 1);
    cSolo.send({ type: 'PLAY_AGAIN' });
    await cSolo.waitForState((s) => s.phase === 'COUNTDOWN' && s.round === 1, 4000, 'solo rematch');
    cSolo.close();
    console.log('✓ Test 5: Modo solitario (1 jugador) completo con inicio, revelación, resultado final y revancha');

    // 6. 5-player overtake / leader-change test
    const room5 = rarisimoServer.createRoomDirect({ id: 'o0', name: 'P0', avatar: '⚡' });
    const clients5: TestClient[] = [];
    for (let i = 0; i < 5; i++) {
      const cli = new TestClient(wsUrl);
      await cli.open();
      cli.send({ type: 'JOIN_ROOM', roomCode: room5.code, playerId: `o${i}`, name: `P${i}`, avatar: '💎' });
      clients5.push(cli);
    }
    await clients5[0].waitForState((s) => s.players.length === 5, 4000, '5 players');
    clients5[0].send({ type: 'UPDATE_CONFIG', config: { totalRounds: 2, timerSeconds: 15, categories: ['geografia', 'ciencia'] } });
    await clients5[0].waitForState((s) => s.config.totalRounds === 2, 3000, '5p config');
    clients5[0].send({ type: 'START_GAME' });
    const r5q1 = await clients5[0].waitForState((s) => s.phase === 'QUESTION_ACTIVE' && s.round === 1, 6000, '5p r1');
    const q5_1 = all.find((q) => q.id === r5q1.currentQuestion!.id)!;
    // Round 1: P0 leads with a mid-tier answer (35-55), P1..P4 take the lowest-tier answer (10-20)
    const sorted1 = [...q5_1.answers].sort((a, b) => a.points - b.points);
    const ansLow1 = sorted1[0];
    const ansLead1 = sorted1.find((a) => a.points >= 35 && a.points <= 55) ?? sorted1.find((a) => a.points > ansLow1.points && a.points < 100) ?? sorted1[sorted1.length - 1];
    clients5[0].send({ type: 'SUBMIT_ANSWER', text: ansLead1.label });
    for (let i = 1; i < 5; i++) clients5[i].send({ type: 'SUBMIT_ANSWER', text: ansLow1.label });
    await clients5[0].waitForState((s) => s.phase === 'ROUND_REVEAL' && s.round === 1, 4000, '5p reveal 1');
    clients5[0].send({ type: 'SKIP_REVEAL' });
    const r5q2 = await clients5[0].waitForState((s) => s.phase === 'QUESTION_ACTIVE' && s.round === 2, 6000, '5p r2');
    const q5_2 = all.find((q) => q.id === r5q2.currentQuestion!.id)!;
    const sorted2 = [...q5_2.answers].sort((a, b) => a.points - b.points);
    const ansLow2 = sorted2[0];
    const ansHigh2 = q5_2.answers.find((a) => a.tier === 'RARISIMO')!;
    // Round 2: P0..P3 take the lowest-tier answer, P4 surges with 100-pt RARISIMO -> P4 strictly overtakes P0!
    for (let i = 0; i < 4; i++) clients5[i].send({ type: 'SUBMIT_ANSWER', text: ansLow2.label });
    clients5[4].send({ type: 'SUBMIT_ANSWER', text: ansHigh2.label });
    const r5rev2 = await clients5[0].waitForState((s) => s.phase === 'ROUND_REVEAL' && s.round === 2, 4000, '5p reveal 2');
    const board5 = r5rev2.lastReveal!.leaderboard;
    assert.equal(board5.length, 5, 'All 5 players must appear in leaderboard');
    const p4Row = board5.find((r) => r.playerId === 'o4')!;
    assert.equal(r5rev2.lastReveal!.leaderChanged, true, `Expected leaderChanged=true (P0=${ansLead1.points}+${ansLow2.points}, P4=${ansLow1.points}+${ansHigh2.points})`);
    assert.equal(p4Row.isNewLeader, true, 'P4 should be flagged as isNewLeader');
    assert.ok(p4Row.overtookCount >= 1 && p4Row.rankDelta > 0, `P4 should record overtake delta (got overtook=${p4Row.overtookCount}, delta=${p4Row.rankDelta})`);
    for (const cli of clients5) cli.close();
    console.log('✓ Test 6: Carrera de 5 jugadores con relevo de líder, adelantamientos, deltas de ranking y visibilidad total');

    // 7. 10-player room capacity & full visibility test
    const room10 = rarisimoServer.createRoomDirect({ id: 'h0', name: 'Host0', avatar: '⚡' });
    const clients10: TestClient[] = [];
    for (let i = 0; i < RARISIMO_MAX_PLAYERS; i++) {
      const cli = new TestClient(wsUrl);
      await cli.open();
      cli.send({ type: 'JOIN_ROOM', roomCode: room10.code, playerId: `m${i}`, name: `J${i}`, avatar: '💎' });
      clients10.push(cli);
    }
    const fullState = await clients10[0].waitForState((s) => s.players.length === 10, 5000, '10 players');
    assert.equal(fullState.players.length, 10);

    // 11th player must be rejected
    const extra = new TestClient(wsUrl);
    await extra.open();
    extra.send({ type: 'JOIN_ROOM', roomCode: room10.code, playerId: 'm10', name: 'Extra', avatar: '🔥' });
    await new Promise((r) => setTimeout(r, 200));
    const roomFullErr = extra.messages.find((m) => m.type === 'ERROR' && m.code === 'ROOM_FULL');
    assert.ok(roomFullErr, '11th player should receive ROOM_FULL error');
    extra.close();
    for (const cli of clients10) cli.close();
    console.log('✓ Test 7: Capacidad máxima de 10 jugadores y rechazo del 11.º jugador');
  } finally {
    rarisimoServer.destroy();
    server.close();
  }

  console.log('\n✅ TODAS LAS PRUEBAS DE RARÍSIMO PASARON.');
}

runTests().catch((err) => {
  console.error('❌ FALLÓ UNA PRUEBA:', err);
  process.exit(1);
});
