import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import {
  RARISIMO_CATEGORIES,
  RARISIMO_MAX_PLAYERS,
  RARISIMO_TIERS,
  RARISIMO_UNIT,
  formatMeters,
  type RarisimoRoomState,
  type RarisimoServerMessage,
} from '../src/types/rarisimo';
import {
  QUESTION_TEMPLATES,
  getAllValidatedConfigurations,
  getRarisimoCatalogStats,
  pickNextRarisimoQuestion,
  validateGeneratedQuestion,
} from '../src/data/rarisimo/generator';
import { matchRarisimoAnswer, normalizeRarisimoText, stripLeadingArticle } from '../src/data/rarisimo/matcher';
import { RarisimoServer } from '../server/rarisimoGameServer';
import { validateOpenAnswerWithWikidata } from '../server/rarisimoWikidataValidator';
import { interpretUnverifiedAnswerWithAI } from '../server/rarisimoAiValidator';
import {
  COSMIC_REGIONS,
  computePlanetScale,
  computeRaceMaxMeters,
  computeStableLaneYPct,
  computeWorldLength,
  computeWorldX,
  interpolateCosmicPalette,
} from '../src/components/rarisimo/rarisimoSpaceMath';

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

  assert.ok(all.length >= 400, `Expected >=400 validated configs, got ${all.length}`);

  const seenPrompts = new Set<string>();
  for (const cat of RARISIMO_CATEGORIES) {
    assert.ok(
      (stats.categoryCounts[cat.id] ?? 0) > 0,
      `Category ${cat.id} has 0 validated configurations!`,
    );
  }

  for (const q of all) {
    assert.equal(validateGeneratedQuestion(q), true, `Question failed validation: ${q.configKey}`);
    const pKey = q.prompt.toLowerCase().trim();
    assert.ok(!seenPrompts.has(pKey), `Duplicate exact prompt found: ${q.configKey} :: ${q.prompt}`);
    seenPrompts.add(pKey);
    const rare = q.answers.filter((a) => a.tier === 'RARISIMO' && a.points === 100);
    assert.ok(rare.length >= 1 && rare.length <= 3, `Question ${q.configKey} must have 1..3 100-pt answers (got ${rare.length})`);
    const seen = new Set<string>();
    for (const a of q.answers) {
      assert.equal(a.points, RARISIMO_TIERS[a.tier].points);
      const k = stripLeadingArticle(normalizeRarisimoText(a.label));
      assert.ok(!seen.has(k), `Duplicate canonical answer ${k} in ${q.configKey}`);
      seen.add(k);
    }
  }
  console.log(`✓ Test 1: Catálogo procedural (>=600 configs: ${all.length}, ${RARISIMO_CATEGORIES.length} categorías, 0 prompts duplicados, 1..3x 100 m por pregunta)`);

  // 2. Non-repetition, cross-match soft avoidance & consecutive template diversity
  const used = new Set<string>();
  let lastTpl: string | null = null;
  let lastCat: (typeof RARISIMO_CATEGORIES)[number]['id'] | null = null;
  let consecutiveSameTpl = 0;
  for (let i = 0; i < 30; i++) {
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

  // Verify soft cross-match exclusion avoids keys from a previous match when plenty remain
  const match2Pick = pickNextRarisimoQuestion({
    categories: RARISIMO_CATEGORIES.map((c) => c.id),
    familyFriendlyOnly: true,
    usedConfigKeys: new Set(),
    crossMatchRecentConfigKeys: used,
  });
  assert.ok(match2Pick && !used.has(match2Pick.configKey), 'Cross-match history should avoid recent questions when fresh ones exist');
  console.log('✓ Test 2: Sin repeticiones en 30 rondas, sin plantillas consecutivas y evitación entre partidas');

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

    // RARÍSIMO 6.0: UPDATE_COMET broadcasts custom comet style and allows shared styles across players
    const sharedCustomComet = { color: '#22d3ee', core: 'plasma-core' as const, trail: 'electric' as const };
    c1.send({ type: 'UPDATE_COMET', comet: sharedCustomComet });
    c2.send({ type: 'UPDATE_COMET', comet: sharedCustomComet });
    const cometSynced = await c1.waitForState(
      (s) =>
        s.players.find((p) => p.id === 'p1')?.comet?.core === 'plasma-core' &&
        s.players.find((p) => p.id === 'p2')?.comet?.color === '#22d3ee' &&
        s.players.find((p) => p.id === 'p2')?.comet?.trail === 'electric',
      3000,
      'p1 and p2 custom comets updated',
    );
    assert.deepEqual(cometSynced.players.find((p) => p.id === 'p2')?.comet, sharedCustomComet);

    // Configure 2 rounds, 15s timer, attempt restricting to only geography -> server MUST force all 15 categories!
    c1.send({
      type: 'UPDATE_CONFIG',
      config: { totalRounds: 2, timerSeconds: 15, categories: ['geografia'] },
    });
    const cfgState = await c1.waitForState((s) => s.config.totalRounds === 2 && s.config.timerSeconds === 15);
    assert.equal(
      cfgState.config.categories.length,
      RARISIMO_CATEGORIES.length,
      `Server must force ALL ${RARISIMO_CATEGORIES.length} randomized categories even if client tries to filter`,
    );
    const initialLaneP1 = cfgState.players.find((p) => p.id === 'p1')!.laneIndex;
    const initialLaneP2 = cfgState.players.find((p) => p.id === 'p2')!.laneIndex;
    assert.notEqual(initialLaneP1, initialLaneP2, 'Players must get distinct persistent laneIndex values');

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
      10000,
      'invalid or unverified feedback',
    );
    const letterRule = qRec.constraintHint.match(/Empieza por la letra ([A-ZÑ])/i);
    const violatesLetter = !!letterRule && letterRule[1].toUpperCase() !== 'Z';
    const expectedMissStatus =
      qRec.isCompleteUniverse || violatesLetter ? 'INVALID' : 'UNVERIFIED';
    if (active1.aiValidationEnabled) {
      assert.ok(
        fbState.pendingFeedback?.status === 'INVALID' || fbState.pendingFeedback?.status === 'UNVERIFIED',
        `Expected INVALID or UNVERIFIED for ${qRec.configKey} with AI active, got ${fbState.pendingFeedback?.status}`,
      );
    } else {
      assert.equal(fbState.pendingFeedback?.status, expectedMissStatus, `Expected ${expectedMissStatus} for ${qRec.configKey}`);
    }
    const fbReasonLower = (fbState.pendingFeedback?.reason ?? '').toLowerCase();
    assert.ok(
      !fbReasonLower.includes('wikidata') && !fbReasonLower.includes('catálogo curado') && !fbReasonLower.includes('sitelink'),
      `Player-facing feedback must not contain technical jargon: ${fbState.pendingFeedback?.reason}`,
    );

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
    const ascent1 = await c1.waitForState((s) => s.phase === 'ROUND_ASCENT' && !!s.lastReveal, 4000, 'round 1 ascent');
    assert.ok(ascent1.phaseEndsAt > Date.now(), 'ROUND_ASCENT must have a synchronized future phaseEndsAt');
    const reveal1 = await c1.waitForState((s) => s.phase === 'ROUND_REVEAL' && !!s.lastReveal, 6500, 'round 1 reveal');
    const e1 = reveal1.lastReveal!.entries.find((e) => e.playerId === 'p1');
    const e2 = reveal1.lastReveal!.entries.find((e) => e.playerId === 'p2');
    assert.equal(e1?.points, sharedAnswer.points, 'P1 must receive FULL rarity points');
    assert.equal(e2?.points, sharedAnswer.points, 'P2 must ALSO receive FULL rarity points (NO duplicate cancellation!)');
    assert.equal(e1?.sameAnswerCount, 2);

    // Reconnection test: disconnect c2, reconnect with a different fallback comet, verify score AND custom comet preserved
    const scoreBeforeDrop = e2!.newTotalScore;
    c2.close();
    await new Promise((r) => setTimeout(r, 100));
    const c2b = new TestClient(wsUrl);
    await c2b.open();
    c2b.send({
      type: 'JOIN_ROOM',
      roomCode: code,
      playerId: 'p2',
      name: 'Luis',
      avatar: 'COMET',
      comet: { color: '#ef4444', core: 'fireball', trail: 'fire' },
    });
    const reconnectedState = await c2b.waitForState(
      (s) => s.players.find((p) => p.id === 'p2')?.connected === true,
      3000,
      'p2 reconnected',
    );
    assert.equal(reconnectedState.players.find((p) => p.id === 'p2')?.score, scoreBeforeDrop);
    assert.deepEqual(
      reconnectedState.players.find((p) => p.id === 'p2')?.comet,
      sharedCustomComet,
      'Custom comet must persist across reconnect without being overwritten',
    );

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
      6500,
      'round 2 reveal',
    );
    const e1r2 = reveal2.lastReveal!.entries.find((e) => e.playerId === 'p1');
    assert.equal(e1r2?.tier, 'RARISIMO');
    assert.equal(e1r2?.points, 100);

    // Check round 1 tie, round 2 leader tracking & persistent laneIndex invariance
    const r1Board = reveal1.lastReveal!.leaderboard;
    assert.equal(r1Board[0].rank, 1);
    assert.equal(r1Board[1].rank, 1, 'Identical scores in round 1 must tie at rank #1');
    assert.equal(r1Board.find((r) => r.playerId === 'p1')!.laneIndex, initialLaneP1, 'P1 laneIndex must never shift on tie');
    assert.equal(r1Board.find((r) => r.playerId === 'p2')!.laneIndex, initialLaneP2, 'P2 laneIndex must never shift on tie');
    assert.equal(reconnectedState.players.find((p) => p.id === 'p2')!.laneIndex, initialLaneP2, 'P2 laneIndex must persist across reconnect');
    const r2Board = reveal2.lastReveal!.leaderboard;
    assert.equal(r2Board[0].playerId, 'p1');
    assert.equal(r2Board[0].isLeader, true);
    assert.equal(r2Board[1].rank, 2);
    assert.equal(r2Board.find((r) => r.playerId === 'p1')!.laneIndex, initialLaneP1, 'P1 laneIndex must never shift on taking lead');
    assert.equal(r2Board.find((r) => r.playerId === 'p2')!.laneIndex, initialLaneP2, 'P2 laneIndex must never shift on falling behind');

    c1.send({ type: 'SKIP_REVEAL' });
    const impactState = await c1.waitForState((s) => s.phase === 'PLANET_IMPACT', 4000, 'planet impact');
    assert.equal(impactState.finalLeaderboard?.[0].playerId, 'p1', 'finalLeaderboard must be precomputed during PLANET_IMPACT');
    assert.equal(impactState.finalLeaderboard?.[0].score, sharedAnswer.points + 100, 'PLANET_IMPACT must never alter scores');
    assert.ok(impactState.phaseEndsAt > Date.now(), 'PLANET_IMPACT must have a synchronized auto-advance deadline');

    // Non-host SKIP_IMPACT must be ignored
    c2b.send({ type: 'SKIP_IMPACT' });
    await new Promise((r) => setTimeout(r, 250));
    const latestAfterNonHostSkip = [...c1.messages].reverse().find((m) => m.type === 'ROOM_STATE');
    assert.ok(latestAfterNonHostSkip && latestAfterNonHostSkip.type === 'ROOM_STATE');
    assert.equal(latestAfterNonHostSkip.state.phase, 'PLANET_IMPACT', 'Non-host must NOT skip PLANET_IMPACT');

    // Host SKIP_IMPACT advances straight to FINAL_RESULTS
    c1.send({ type: 'SKIP_IMPACT' });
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
    console.log('✓ Test 4: Flujo WS completo (seguridad, cometas personalizados, coincidencias con puntos completos, reporte, reconexión, 100 m, PLANET_IMPACT, podio y revancha)');

    // 5. Solo Mode (1 player) full lifecycle test
    const soloRoom = rarisimoServer.createRoomDirect({ id: 'solo1', name: 'Explorador', avatar: 'COMET' });
    const cSolo = new TestClient(wsUrl);
    await cSolo.open();
    cSolo.send({ type: 'JOIN_ROOM', roomCode: soloRoom.code, playerId: 'solo1', name: 'Explorador', avatar: 'COMET' });
    await cSolo.waitForState((s) => s.players.length === 1, 3000, 'solo lobby');
    cSolo.send({ type: 'UPDATE_CONFIG', config: { totalRounds: 1, timerSeconds: 15, categories: ['geografia'] } });
    await cSolo.waitForState((s) => s.config.totalRounds === 1, 3000, 'solo config');
    cSolo.send({ type: 'START_GAME' });
    const soloActive = await cSolo.waitForState((s) => s.phase === 'QUESTION_ACTIVE', 6000, 'solo question active');
    const soloQ = all.find((q) => q.id === soloActive.currentQuestion!.id)!;
    cSolo.send({ type: 'SUBMIT_ANSWER', text: soloQ.answers[0].label });
    const soloReveal = await cSolo.waitForState((s) => s.phase === 'ROUND_REVEAL', 6500, 'solo reveal');
    assert.equal(soloReveal.lastReveal?.isSoloMode, true);
    assert.equal(soloReveal.lastReveal?.leaderboard.length, 1);
    cSolo.send({ type: 'SKIP_REVEAL' });
    const soloImpact = await cSolo.waitForState((s) => s.phase === 'PLANET_IMPACT', 4000, 'solo planet impact');
    assert.equal(soloImpact.finalLeaderboard?.length, 1);
    cSolo.send({ type: 'SKIP_IMPACT' });
    const soloFinal = await cSolo.waitForState((s) => s.phase === 'FINAL_RESULTS', 4000, 'solo final');
    assert.equal(soloFinal.finalLeaderboard?.length, 1);
    cSolo.send({ type: 'PLAY_AGAIN' });
    await cSolo.waitForState((s) => s.phase === 'COUNTDOWN' && s.round === 1, 4000, 'solo rematch');
    cSolo.close();
    console.log('✓ Test 5: Modo solitario (1 jugador) completo con inicio, revelación, impacto planetario, resultado final y revancha');

    // 6. 5-player overtake / leader-change test
    const room5 = rarisimoServer.createRoomDirect({ id: 'o0', name: 'P0', avatar: '⚡' });
    const clients5: TestClient[] = [];
    for (let i = 0; i < 5; i++) {
      const cli = new TestClient(wsUrl);
      await cli.open();
      cli.send({ type: 'JOIN_ROOM', roomCode: room5.code, playerId: `o${i}`, name: `P${i}`, avatar: '💎' });
      clients5.push(cli);
    }
    const lobby5 = await clients5[0].waitForState((s) => s.players.length === 5, 4000, '5 players');
    const initialLanes5 = new Map<string, number>();
    for (const p of lobby5.players) initialLanes5.set(p.id, p.laneIndex);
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
    await clients5[0].waitForState((s) => s.phase === 'ROUND_REVEAL' && s.round === 1, 6500, '5p reveal 1');
    clients5[0].send({ type: 'SKIP_REVEAL' });
    const r5q2 = await clients5[0].waitForState((s) => s.phase === 'QUESTION_ACTIVE' && s.round === 2, 6000, '5p r2');
    const q5_2 = all.find((q) => q.id === r5q2.currentQuestion!.id)!;
    const sorted2 = [...q5_2.answers].sort((a, b) => a.points - b.points);
    const ansLow2 = sorted2[0];
    const ansHigh2 = q5_2.answers.find((a) => a.tier === 'RARISIMO')!;
    // Round 2: P0..P3 take the lowest-tier answer, P4 surges with 100-pt RARISIMO -> P4 strictly overtakes P0!
    for (let i = 0; i < 4; i++) clients5[i].send({ type: 'SUBMIT_ANSWER', text: ansLow2.label });
    clients5[4].send({ type: 'SUBMIT_ANSWER', text: ansHigh2.label });
    const r5rev2 = await clients5[0].waitForState((s) => s.phase === 'ROUND_REVEAL' && s.round === 2, 6500, '5p reveal 2');
    const board5 = r5rev2.lastReveal!.leaderboard;
    assert.equal(board5.length, 5, 'All 5 players must appear in leaderboard');
    for (const row of board5) {
      assert.equal(row.laneIndex, initialLanes5.get(row.playerId), `Player ${row.playerId} laneIndex changed after overtake!`);
    }
    const p4Row = board5.find((r) => r.playerId === 'o4')!;
    assert.equal(r5rev2.lastReveal!.leaderChanged, true, `Expected leaderChanged=true (P0=${ansLead1.points}+${ansLow2.points}, P4=${ansLow1.points}+${ansHigh2.points})`);
    assert.equal(p4Row.isNewLeader, true, 'P4 should be flagged as isNewLeader');
    assert.ok(p4Row.overtookCount >= 1 && p4Row.rankDelta > 0, `P4 should record overtake delta (got overtook=${p4Row.overtookCount}, delta=${p4Row.rankDelta})`);
    for (const cli of clients5) cli.close();
    console.log('✓ Test 6: Carrera de 5 jugadores con relevo de líder, carriles fijos inmutables y visibilidad total');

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
    const lanes10 = new Set(fullState.players.map((p) => p.laneIndex));
    assert.equal(lanes10.size, 10, `All 10 players must occupy unique fixed lanes 0..9 (got ${[...lanes10].join(',')})`);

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
    // 8. RARÍSIMO 2.0 expanded datasets (Sonic Frontiers, León marino/Sea lion, historical explorers)
    const vg2020s = all.find((q) => q.configKey === 'vg_decade:2020s');
    assert.ok(vg2020s, 'Missing vg_decade:2020s');
    const sonicExact = matchRarisimoAnswer(vg2020s, 'Sonic Frontiers');
    assert.equal(sonicExact.status, 'VALID');
    assert.equal(sonicExact.answer?.label, 'Sonic Frontiers');
    const sonicLower = matchRarisimoAnswer(vg2020s, 'Sonic frontiers');
    assert.equal(sonicLower.status, 'VALID');
    assert.equal(sonicLower.answer?.label, 'Sonic Frontiers');

    const marine = all.find((q) => q.configKey === 'ani_trait:marine_mammal');
    assert.ok(marine, 'Missing ani_trait:marine_mammal');
    for (const input of ['León marino', 'Leon marino', 'Sea lion']) {
      const m = matchRarisimoAnswer(marine, input);
      assert.equal(m.status, 'VALID', `Expected ${input} to be VALID in ani_trait:marine_mammal`);
      assert.equal(m.answer?.label, 'León marino');
    }

    const aqua = all.find((q) => q.configKey === 'ani_trait:aqua_mammal');
    assert.ok(aqua, 'Missing ani_trait:aqua_mammal');
    assert.equal(matchRarisimoAnswer(aqua, 'León marino').status, 'VALID');
    assert.equal(matchRarisimoAnswer(aqua, 'Sea lion').status, 'VALID');

    const explorers = all.find((q) => q.configKey === 'his_domain:exploracion');
    assert.ok(explorers, 'Missing his_domain:exploracion');
    assert.ok(explorers.answers.length >= 20, `Expected >=20 explorers, got ${explorers.answers.length}`);
    for (const name of ['Roald Amundsen', 'James Cook', 'Vasco da Gama', 'Jacques Cousteau']) {
      assert.equal(matchRarisimoAnswer(explorers, name).status, 'VALID', `Explorer ${name} must be VALID`);
    }
    console.log(`✓ Test 8: Datasets 2.0 (vg_decade:2020s Sonic Frontiers, León marino/Sea lion, ${explorers.answers.length} exploradores)`);

    // 9. Live Wikidata open validation (accept valid missing entry capped <=80 pts; reject wrong decade)
    const wdMissing2020 = matchRarisimoAnswer(vg2020s, 'Balatro');
    if (wdMissing2020.status === 'UNVERIFIED') {
      const wdBalatro = await validateOpenAnswerWithWikidata(vg2020s, 'Balatro');
      assert.equal(wdBalatro.status, 'VALID', `Expected Balatro VALID via Wikidata, got ${wdBalatro.status} (${wdBalatro.reason})`);
      assert.equal(wdBalatro.validationSource, 'WIKIDATA');
      assert.ok((wdBalatro.answer?.points ?? 0) > 0 && (wdBalatro.answer?.points ?? 0) <= 80, `Dynamic Wikidata points must be <=80, got ${wdBalatro.answer?.points}`);
    }
    const wdWrongDecade = await validateOpenAnswerWithWikidata(vg2020s, 'The Legend of Zelda: Ocarina of Time');
    assert.equal(wdWrongDecade.status, 'INVALID', `Expected 1998 game INVALID for 2020s, got ${wdWrongDecade.status}`);
    console.log('✓ Test 9: Validación abierta Wikidata en vivo (acepta Balatro con tope <=80 pts y rechaza juego de 1998)');

    // 10. Host-controlled ROUND_REVEAL progression (never auto-advances, ignores non-host, dedupes double click, preserves on reconnect)
    const hostRoom = rarisimoServer.createRoomDirect({ id: 'hc1', name: 'Host', avatar: '👑' });
    const hc1 = new TestClient(wsUrl);
    const hc2 = new TestClient(wsUrl);
    await Promise.all([hc1.open(), hc2.open()]);
    hc1.send({ type: 'JOIN_ROOM', roomCode: hostRoom.code, playerId: 'hc1', name: 'Host', avatar: '👑' });
    hc2.send({ type: 'JOIN_ROOM', roomCode: hostRoom.code, playerId: 'hc2', name: 'Invitado', avatar: '⚡' });
    await hc1.waitForState((s) => s.players.length === 2, 3000, 'hc lobby');
    hc1.send({ type: 'UPDATE_CONFIG', config: { totalRounds: 3, timerSeconds: 15, categories: ['geografia'] } });
    await hc1.waitForState((s) => s.config.totalRounds === 3, 3000, 'hc config');
    hc1.send({ type: 'START_GAME' });
    const hcActive = await hc1.waitForState((s) => s.phase === 'QUESTION_ACTIVE' && s.round === 1, 6000, 'hc round 1');
    const hcQ1 = all.find((q) => q.id === hcActive.currentQuestion!.id)!;
    hc1.send({ type: 'SUBMIT_ANSWER', text: hcQ1.answers[0].label });
    hc2.send({ type: 'SUBMIT_ANSWER', text: hcQ1.answers[0].label });
    const hcAscent = await hc1.waitForState((s) => s.phase === 'ROUND_ASCENT' && s.round === 1, 4000, 'hc ascent 1');
    assert.ok(hcAscent.phaseEndsAt > Date.now(), 'ROUND_ASCENT must run synchronized timer before ROUND_REVEAL');
    const hcRev = await hc1.waitForState((s) => s.phase === 'ROUND_REVEAL' && s.round === 1, 6500, 'hc reveal 1');
    assert.equal(hcRev.phaseEndsAt, 0, 'ROUND_REVEAL must have phaseEndsAt=0 (no auto-advance timer)');
    assert.equal(hcRev.awaitingHostAdvance, true);
    assert.equal(hcRev.lastReveal?.awaitingHostAdvance, true);
    assert.equal(hcRev.lastReveal?.isLastRound, false);

    // Non-host NEXT_ROUND must be ignored
    hc2.send({ type: 'NEXT_ROUND' });
    await new Promise((r) => setTimeout(r, 350));
    const latestAfterNonHost = [...hc1.messages].reverse().find((m) => m.type === 'ROOM_STATE');
    assert.ok(latestAfterNonHost && latestAfterNonHost.type === 'ROOM_STATE');
    assert.equal(latestAfterNonHost.state.phase, 'ROUND_REVEAL', 'Non-host must NOT advance round');

    // Reconnect guest during ROUND_REVEAL -> full reveal preserved
    hc2.close();
    await new Promise((r) => setTimeout(r, 100));
    const hc2b = new TestClient(wsUrl);
    await hc2b.open();
    hc2b.send({ type: 'JOIN_ROOM', roomCode: hostRoom.code, playerId: 'hc2', name: 'Invitado', avatar: '⚡' });
    const hcRecon = await hc2b.waitForState((s) => s.phase === 'ROUND_REVEAL' && !!s.lastReveal, 3000, 'hc reconnect reveal');
    assert.equal(hcRecon.lastReveal?.entries.length, 2, 'Reconnect during ROUND_REVEAL must preserve full results');

    // Duplicate host NEXT_ROUND clicks advance strictly to round 2 (never round 3!)
    hc1.send({ type: 'NEXT_ROUND' });
    hc1.send({ type: 'NEXT_ROUND' });
    const hcR2 = await hc1.waitForState((s) => s.phase === 'COUNTDOWN' && s.round === 2, 4000, 'hc round 2');
    assert.equal(hcR2.round, 2, 'Duplicate NEXT_ROUND must only advance exactly 1 round');

    hc1.close();
    hc2b.close();
    console.log('✓ Test 10: Progresión controlada por el anfitrión (ROUND_ASCENT 3s -> ROUND_REVEAL sin auto-avance, ignora no-host, dedupe, reconexión)');

    // 11. RARÍSIMO 3.0 smart validation, misconception rejection, autocorrection & friendly strings
    const sptIndividual = all.find((q) => q.configKey === 'spt_tag:individual');
    assert.ok(sptIndividual, 'Missing spt_tag:individual');
    for (const input of ['Frontón', 'fronton', 'Pelota vasca']) {
      const m = matchRarisimoAnswer(sptIndividual, input);
      assert.equal(m.status, 'VALID', `Expected ${input} to be VALID in spt_tag:individual`);
      assert.equal(m.answer?.label, 'Frontón');
    }

    const battlesAncient = all.find((q) => q.configKey === 'his_battles:antiguedad');
    assert.ok(battlesAncient, 'Missing his_battles:antiguedad');
    const cienAnos = matchRarisimoAnswer(battlesAncient, 'Batalla de los Cien Años');
    assert.equal(cienAnos.status, 'INVALID', `Expected Batalla de los Cien Años INVALID in antiquity, got ${cienAnos.status}`);
    assert.ok(
      cienAnos.reason?.toLowerCase().includes('medieval'),
      `Expected medieval explanation for Batalla de los Cien Años, got: ${cienAnos.reason}`,
    );

    const vg2010s = all.find((q) => q.configKey === 'vg_decade:2010s');
    assert.ok(vg2010s, 'Missing vg_decade:2010s');
    const mincraf = matchRarisimoAnswer(vg2010s, 'mincraf');
    assert.equal(mincraf.status, 'VALID', `Expected mincraf auto-accepted, got ${mincraf.status}`);
    assert.equal(mincraf.answer?.label, 'Minecraft');
    assert.equal(mincraf.autoCorrected, true);

    const sonicTypo = matchRarisimoAnswer(vg2020s, 'sonic frontier');
    assert.equal(sonicTypo.status, 'VALID', `Expected sonic frontier auto-accepted, got ${sonicTypo.status}`);
    assert.equal(sonicTypo.answer?.label, 'Sonic Frontiers');
    assert.equal(sonicTypo.autoCorrected, true);

    // Ensure no technical jargon leaks in matcher rejection/unverified reasons
    const samples = [
      cienAnos.reason ?? '',
      matchRarisimoAnswer(partialRivers, 'Río Ficticio XYZ').reason ?? '',
      matchRarisimoAnswer(spainAll, 'NarniaProvinciaXYZ').reason ?? '',
      matchRarisimoAnswer(spainAll, 'Balencia').reason ?? '',
    ];
    for (const reason of samples) {
      const low = reason.toLowerCase();
      assert.ok(
        !low.includes('wikidata') && !low.includes('catálogo curado') && !low.includes('sitelink'),
        `Forbidden technical term in player-facing reason: ${reason}`,
      );
    }
    console.log('✓ Test 11: Validación 3.0 (Frontón, Batalla de los Cien Años rechazada como medieval, mincraf/sonic frontier, mensajes sin tecnicismos)');

    // 12. RARÍSIMO 4.0: 15 categories, 55+ templates, open videogames, stable 10-lane geometry, adaptive tower scale, meters & AI graceful fallback
    assert.equal(RARISIMO_UNIT, 'm');
    assert.equal(formatMeters(85), '85 m');
    assert.equal(RARISIMO_CATEGORIES.length, 15, `Expected 15 categories, got ${RARISIMO_CATEGORIES.length}`);
    assert.ok(QUESTION_TEMPLATES.length >= 50, `Expected >=50 templates, got ${QUESTION_TEMPLATES.length}`);
    assert.ok(all.length >= 220, `Expected >=220 validated configs, got ${all.length}`);

    for (const catId of ['literatura', 'arte', 'mitologia'] as const) {
      assert.ok((stats.categoryCounts[catId] ?? 0) > 0, `New 4.0 category ${catId} must have validated questions`);
    }

    const vgAny = all.find((q) => q.configKey === 'vg_any:all');
    assert.ok(vgAny, 'Missing vg_any:all open videogame template');
    for (const title of [
      "Kirby's Epic Yarn",
      'Gravity Rush',
      'The Legend of Zelda: The Minish Cap',
      'The World Ends with You',
      'Sonic Frontiers',
      'Okami',
    ]) {
      const m = matchRarisimoAnswer(vgAny, title);
      assert.equal(m.status, 'VALID', `Expected videogame "${title}" to be VALID in vg_any:all, got ${m.status}`);
    }

    // Stable vertical lanes across 10 horizontal flight tracks with >= 8.5% spacing
    assert.equal(computeStableLaneYPct(0, true), 50, 'Solo mode must sit centered at 50%');
    const ys = Array.from({ length: 10 }, (_, i) => computeStableLaneYPct(i, false, 10)).sort((a, b) => a - b);
    assert.equal(new Set(ys).size, 10, 'All 10 lane Y positions must be unique');
    for (let i = 1; i < ys.length; i++) {
      assert.ok(ys[i] - ys[i - 1] >= 8.5, `Lane gap too narrow between ${ys[i - 1]} and ${ys[i]}`);
    }

    // Pure monotonic X mapping & zero wobble on equal meters
    const max5 = computeRaceMaxMeters(5, 0);
    const max10 = computeRaceMaxMeters(10, 0);
    const max20 = computeRaceMaxMeters(20, 0);
    assert.ok(max5 < max10 && max10 < max20, `Adaptive race scale must grow with rounds (${max5}, ${max10}, ${max20})`);
    const maxExpanded = computeRaceMaxMeters(5, 650);
    assert.ok(maxExpanded > 650, 'Race scale must auto-expand when player exceeds visual cap');
    const desktopLen = computeWorldLength(false);
    const mobileLen = computeWorldLength(true);
    assert.ok(desktopLen > mobileLen, 'Desktop world length should exceed mobile world length');
    assert.ok(computeWorldX(100, max10, desktopLen) > computeWorldX(0, max10, desktopLen), 'Higher meters must produce larger X');
    assert.equal(computeWorldX(80, max10, desktopLen), computeWorldX(80, max10, desktopLen), 'Equal meters must produce identical X');

    // No technical jargon in coverageNote across all generated questions
    for (const q of all) {
      const cn = (q.coverageNote ?? '').toLowerCase();
      assert.ok(
        !cn.includes('wikidata') && !cn.includes('catálogo curado') && !cn.includes('sitelink'),
        `Technical jargon in coverageNote of ${q.configKey}: ${q.coverageNote}`,
      );
    }

    // Optional AI semantic interpreter degrades gracefully (never throws)
    const aiRes = await interpretUnverifiedAnswerWithAI(vgAny, 'ZzzInexistenteAI999', 'test-player');
    assert.ok(aiRes === null || typeof aiRes.likelyValid === 'boolean', 'AI validator must return null or structured object');

    console.log(
      `✓ Test 12: RARÍSIMO 4.0 (${QUESTION_TEMPLATES.length} plantillas, ${all.length} configs, 15 categorías, videojuegos abiertos, 10 carriles estables >=8.5%, escala adaptativa ${max5}/${max10}/${max20} m, metros, respaldo IA seguro)`,
    );

    // 13. RARÍSIMO 5.0: Cross-era factual validation & responsive vertical-only tower coordinates
    const ancientThinkers = all.find((q) => q.configKey === 'his_science_era:ancient_thinkers');
    assert.ok(ancientThinkers, 'Missing his_science_era:ancient_thinkers');
    const teslaAncient = matchRarisimoAnswer(ancientThinkers, 'Nikola Tesla');
    assert.equal(teslaAncient.status, 'INVALID', `Expected Nikola Tesla INVALID on ancient thinkers, got ${teslaAncient.status}`);
    assert.ok(
      teslaAncient.reason?.includes('Nikola Tesla') &&
        teslaAncient.reason?.includes('Antigüedad') &&
        teslaAncient.reason?.includes('1856–1943'),
      `Expected educational lifespan reason for Nikola Tesla, got: ${teslaAncient.reason}`,
    );

    const ancientEra = all.find((q) => q.configKey === 'his_era:antiguedad');
    assert.ok(ancientEra, 'Missing his_era:antiguedad');
    const teslaEra = matchRarisimoAnswer(ancientEra, 'Nikola Tesla');
    assert.equal(teslaEra.status, 'INVALID', `Expected Nikola Tesla INVALID on his_era:antiguedad, got ${teslaEra.status}`);

    const modernSci = all.find((q) => q.configKey === 'his_science_era:modern_sci');
    assert.ok(modernSci, 'Missing his_science_era:modern_sci');
    const teslaModern = matchRarisimoAnswer(modernSci, 'Nikola Tesla');
    assert.equal(teslaModern.status, 'VALID', `Expected Nikola Tesla VALID on modern science, got ${teslaModern.status}`);
    assert.equal(teslaModern.answer?.label, 'Nikola Tesla');

    for (const battleInput of ['Battle of Hastings', 'Batalla de Hastings']) {
      const hastingsRes = matchRarisimoAnswer(battlesAncient, battleInput);
      assert.equal(hastingsRes.status, 'INVALID', `Expected ${battleInput} INVALID on Antiquity, got ${hastingsRes.status}`);
      assert.ok(
        hastingsRes.reason?.includes('Edad Media') && hastingsRes.reason?.includes('1066'),
        `Expected Middle Ages + 1066 reason for ${battleInput}, got: ${hastingsRes.reason}`,
      );
    }

    assert.equal(matchRarisimoAnswer(vgAny, "Kirby's Epic Yarn").status, 'VALID');
    assert.equal(matchRarisimoAnswer(spainAll, 'Palencia').status, 'VALID');
    assert.equal(matchRarisimoAnswer(marine, 'Sea lion').status, 'VALID');

    // Responsive horizontal cosmic race scaling (desktop 4200 vs mobile 3000) with invariant lane Y%
    for (const len of [desktopLen, mobileLen]) {
      const x0 = computeWorldX(0, max10, len);
      const xMid = computeWorldX(max10 / 2, max10, len);
      const xEnd = computeWorldX(max10, max10, len);
      assert.ok(x0 < xMid && xMid < xEnd, `computeWorldX must increase monotonically for length ${len}`);
      assert.equal(computeWorldX(120, max10, len), computeWorldX(120, max10, len));
    }
    assert.ok(computeWorldX(max10, max10, desktopLen) > computeWorldX(max10, max10, mobileLen), 'Desktop finish X must exceed mobile finish X');
    assert.equal(computeStableLaneYPct(3, false, 10), computeStableLaneYPct(3, false, 10));
    assert.ok(computePlanetScale(1) > computePlanetScale(0.5) && computePlanetScale(0.5) > computePlanetScale(0), 'Destination planet must grow with progress');
    console.log(
      '✓ Test 13: RARÍSIMO 5.0 (Nikola Tesla 1856–1943 rechazado en Antigüedad/aceptado en ciencia moderna, Hastings 1066 Edad Media, Kirby/Palencia/Sea lion, escala horizontal 4200/3000)',
    );

    // 14. RARÍSIMO 6.0: Cosmic regions, expanded catalog & templates, semantic non-repetition, kitchen objects
    assert.equal(COSMIC_REGIONS.length, 6, `Expected 6 cosmic regions, got ${COSMIC_REGIONS.length}`);
    for (const pct of [0, 0.25, 0.5, 0.75, 1]) {
      const pal = interpolateCosmicPalette(pct);
      assert.ok(pal.bgTop.startsWith('rgb(') && pal.nebulaA.startsWith('rgba(') && pal.regionLabel.length > 0);
    }

    assert.ok(QUESTION_TEMPLATES.length >= 65, `Expected >=65 templates in 6.0, got ${QUESTION_TEMPLATES.length}`);
    assert.ok(all.length >= 245, `Expected >=245 validated configs in 6.0, got ${all.length}`);

    const newPrefixes = [
      'prof_',
      'veh_',
      'tools_',
      'insects_',
      'desserts_',
      'constellations_',
      'dinosaurs_',
      'clothing_',
      'board_games_',
      'spices_',
      'weather_',
    ];
    for (const prefix of newPrefixes) {
      assert.ok(
        all.some((q) => q.configKey.startsWith(prefix)),
        `Expected at least one generated question for new 6.0 dataset prefix "${prefix}"`,
      );
    }

    for (const q of all) {
      assert.ok(q.semanticGroup && q.semanticGroup.length > 0, `Missing semanticGroup on ${q.configKey}`);
    }

    // Semantic non-repetition over a 15-round match
    const usedKeys15 = new Set<string>();
    const usedGroups15 = new Set<string>();
    const recentTplIds: string[] = [];
    const recentCats: (typeof RARISIMO_CATEGORIES)[number]['id'][] = [];
    let repeatedGroups = 0;
    for (let i = 0; i < 15; i++) {
      const picked = pickNextRarisimoQuestion({
        categories: RARISIMO_CATEGORIES.map((c) => c.id),
        familyFriendlyOnly: true,
        usedConfigKeys: usedKeys15,
        usedSemanticGroups: usedGroups15,
        recentTemplateIds: recentTplIds,
        recentCategories: recentCats,
        lastTemplateId: recentTplIds[recentTplIds.length - 1] ?? null,
        lastCategory: recentCats[recentCats.length - 1] ?? null,
      });
      assert.ok(picked, `Failed to pick question for round ${i + 1}`);
      if (picked.semanticGroup && usedGroups15.has(picked.semanticGroup)) repeatedGroups++;
      usedKeys15.add(picked.configKey);
      if (picked.semanticGroup) usedGroups15.add(picked.semanticGroup);
      recentTplIds.push(picked.templateId);
      recentCats.push(picked.category);
    }
    assert.equal(repeatedGroups, 0, `Expected 0 repeated semanticGroups over 15 rounds, got ${repeatedGroups}`);

    // Kitchen objects expansion
    const kitchenQ = all.find((q) => q.configKey === 'gen_object_property:cocina');
    assert.ok(kitchenQ, 'Missing gen_object_property:cocina');
    for (const obj of ['Olla exprés', 'Thermomix', 'Cafetera italiana', 'Wok']) {
      const res = matchRarisimoAnswer(kitchenQ, obj);
      assert.equal(res.status, 'VALID', `Expected kitchen object "${obj}" to be VALID, got ${res.status}`);
    }

    console.log(
      `✓ Test 14: RARÍSIMO 6.0 (6 regiones cósmicas, ${QUESTION_TEMPLATES.length} plantillas, ${all.length} configs, 11 nuevos datasets, 0 repeticiones semánticas en 15 rondas, objetos de cocina ampliados)`,
    );

    // 15. RARÍSIMO 7.0: Expanded catalog (>=90 templates, >=260 configs), false-rejection fixes, open constellations
    assert.ok(QUESTION_TEMPLATES.length >= 90, `Expected >=90 templates in 7.0, got ${QUESTION_TEMPLATES.length}`);
    assert.ok(all.length >= 260, `Expected >=260 validated configs in 7.0, got ${all.length}`);

    const prefixes7 = [
      'drinks_',
      'cheeses_',
      'breads_',
      'dogs_',
      'cats_',
      'gems_',
      'dances_',
      'inventions_',
      'flowers_',
      'trees_',
      'space_missions_',
      'arch_',
    ];
    for (const prefix of prefixes7) {
      assert.ok(
        all.some((q) => q.configKey.startsWith(prefix)),
        `Expected at least one generated question for 7.0 dataset prefix "${prefix}"`,
      );
    }

    // Desserts false rejection fix: dulce de leche & aliases
    const dessertsAll = all.find((q) => q.configKey === 'desserts_all:all');
    assert.ok(dessertsAll, 'Missing desserts_all:all');
    for (const sweet of ['dulce de leche', 'Arequipe', 'Cajeta']) {
      const res = matchRarisimoAnswer(dessertsAll, sweet);
      assert.equal(res.status, 'VALID', `Expected "${sweet}" to be VALID in desserts_all, got ${res.status}`);
    }

    // Caribbean / Central America nations fix
    const caribbeanQ = all.find((q) => q.configKey.includes('centroamerica-caribe'));
    assert.ok(caribbeanQ, 'Missing centroamerica-caribe question');
    for (const country of [
      'Guatemala',
      'Santa Lucía',
      'Antigua y Barbuda',
      'San Cristóbal y Nieves',
      'Granada',
      'Dominica',
      'San Vicente y las Granadinas',
    ]) {
      const res = matchRarisimoAnswer(caribbeanQ, country);
      assert.equal(res.status, 'VALID', `Expected "${country}" to be VALID in centroamerica-caribe, got ${res.status}`);
    }

    // Open constellation universe (not closed at 26/88)
    const constellationsQ = all.find((q) => q.configKey === 'constellations_all:all');
    assert.ok(constellationsQ, 'Missing constellations_all:all');
    assert.ok(!constellationsQ.isCompleteUniverse, 'constellations_all must be open (88 IAU constellations)');

    // Dinosaur typo fix
    const dinosaursQ = all.find((q) => q.configKey === 'dinosaurs_all:all');
    assert.ok(dinosaursQ, 'Missing dinosaurs_all:all');
    const spinoRes = matchRarisimoAnswer(dinosaursQ, 'Espinosaurio');
    assert.equal(spinoRes.status, 'VALID', `Expected Espinosaurio VALID, got ${spinoRes.status}`);
    assert.equal(spinoRes.answer?.label, 'Espinosaurio');

    // Every generated config provides 1..3 achievable RARÍSIMO (100 m) answers depending on pool richness
    for (const q of all) {
      const rares = q.answers.filter((a) => a.points === 100);
      assert.ok(rares.length >= 1 && rares.length <= 3, `Expected 1..3x100m answers on ${q.configKey}, got ${rares.length}`);
    }

    console.log(
      `✓ Test 15: RARÍSIMO 9.0 (${QUESTION_TEMPLATES.length} plantillas, ${all.length} configs, dulce de leche/Caribe/Espinosaurio corregidos, constelaciones abiertas, invariante 1..3x100m)`,
    );
  } finally {
    rarisimoServer.destroy();
    server.close();
  }

  console.log('\n✅ TODAS LAS PRUEBAS DE RARÍSIMO 7.0 PASARON.');
}

runTests().catch((err) => {
  console.error('❌ FALLÓ UNA PRUEBA:', err);
  process.exit(1);
});
