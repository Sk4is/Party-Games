/**
 * Comprehensive automated verification suite for ALTO EL LÁPIZ.
 * Runs unit tests for categories/letters/duplicates/scoring AND
 * end-to-end multi-client WebSocket tests against an ephemeral AltoElLapizServer.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import spanishWordsRaw from 'an-array-of-spanish-words';
import { ALTO_CATEGORIES } from '../src/data/altoElLapiz/categories';
import {
  ALTO_EXCLUDED_LETTERS,
  type AltoClientMessage,
  type AltoRoomState,
  type AltoServerMessage,
} from '../src/types/altoElLapiz';
import {
  getFeasibleLettersForCategories,
  pickNextRoundLetter,
  selectMatchCategories,
} from '../src/data/altoElLapiz/selector';
import { getCategoryLexicon } from '../src/data/altoElLapiz/lexicon';
import { buildDuplicateCanonicalKey, normalizeAltoText } from '../src/data/altoElLapiz/matcher';
import { recalculateRoundScores } from '../src/data/altoElLapiz/scoring';
import { AltoElLapizServer } from '../server/altoElLapizGameServer';

const wordsList: string[] = (spanishWordsRaw as any).default || spanishWordsRaw;
const spanishDict = new Set<string>(wordsList);

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

class TestClient {
  public ws: WebSocket;
  public messages: AltoServerMessage[] = [];
  public lastState: AltoRoomState | null = null;
  public reconnectToken: string | undefined;
  private waiters: Array<{
    pred: (msg: AltoServerMessage) => boolean;
    resolve: (msg: AltoServerMessage) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  constructor(url: string, public id: string, public name: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as AltoServerMessage;
      this.messages.push(msg);
      if (msg.type === 'STATE_SYNC') {
        this.lastState = msg.state;
        if (msg.reconnectToken) this.reconnectToken = msg.reconnectToken;
      }
      for (let i = this.waiters.length - 1; i >= 0; i--) {
        const w = this.waiters[i];
        if (w.pred(msg)) {
          clearTimeout(w.timer);
          this.waiters.splice(i, 1);
          w.resolve(msg);
        }
      }
    });
  }

  async waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  send(msg: AltoClientMessage): void {
    this.ws.send(JSON.stringify(msg));
  }

  waitFor<T extends AltoServerMessage = AltoServerMessage>(
    pred: (msg: AltoServerMessage) => boolean,
    label = 'message',
    timeoutMs = 5000
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`[${this.name}] Timeout waiting for ${label}`));
      }, timeoutMs);
      this.waiters.push({
        pred,
        resolve: (m) => resolve(m as T),
        reject,
        timer,
      });
    });
  }

  async waitForState(
    pred: (s: AltoRoomState) => boolean,
    label = 'state',
    timeoutMs = 5000
  ): Promise<AltoRoomState> {
    if (this.lastState && pred(this.lastState)) return this.lastState;
    const msg = await this.waitFor<Extract<AltoServerMessage, { type: 'STATE_SYNC' }>>(
      (m) => m.type === 'STATE_SYNC' && pred(m.state),
      label,
      timeoutMs
    );
    return msg.state;
  }

  close(): void {
    this.ws.close();
  }
}

async function run() {
  console.log('\n=== ALTO EL LÁPIZ — UNIT & DATA CHECKS ===');

  await test('Has 28 unique, classic, family-friendly Spanish categories with zero niche ones', () => {
    assert.equal(ALTO_CATEGORIES.length, 28);
    const ids = new Set(ALTO_CATEGORIES.map((c) => c.id));
    const names = new Set(ALTO_CATEGORIES.map((c) => c.label));
    assert.equal(ids.size, 28);
    assert.equal(names.size, 28);

    const forbiddenIds = [
      'marcas_tecnologia',
      'marcas_ropa',
      'marcas_coches',
      'cosas_playa',
      'cosas_supermercado',
      'cosas_bano',
      'cosas_cocina',
      'cosas_dormitorio',
      'cosas_ruido',
      'cosas_vuelan',
      'cosas_redondas',
      'cosas_frias',
      'cosas_comen_manos',
      'cosas_naturaleza',
      'material_escolar',
      'utensilios_cocina',
      'objetos_hogar',
      'aficiones',
    ];
    for (const badId of forbiddenIds) {
      assert.ok(!ids.has(badId), `Niche category ${badId} should have been removed`);
    }

    for (const c of ALTO_CATEGORIES) {
      assert.ok(c.label.trim().length >= 3);
      assert.ok(c.shortLabel.trim().length >= 2);
      assert.ok(c.themeGroup, `Category ${c.id} must have a themeGroup`);
      const lex = getCategoryLexicon(c.id);
      assert.ok(lex && lex.entries.length >= 35, `Category ${c.id} has too few terms: ${lex?.entries.length}`);
    }
  });

  await test('selectMatchCategories picks 10 unique balanced across all 6 pillars with zero conflictGroup collision and >=12 playable letters', () => {
    const recent: string[] = [];
    const requiredPillars = ['names', 'places', 'nature', 'food', 'objects', 'entertainment'];
    let firstSig = '';
    let secondSig = '';
    for (let i = 0; i < 25; i++) {
      const picked = selectMatchCategories(recent);
      assert.equal(picked.length, 10);
      const ids = new Set(picked.map((c) => c.id));
      assert.equal(ids.size, 10);

      const seenGroups = new Set<string>();
      const pillarCounts = new Map<string, number>();
      for (const c of picked) {
        if (c.conflictGroup) {
          assert.ok(!seenGroups.has(c.conflictGroup), `Conflict group repeated: ${c.conflictGroup}`);
          seenGroups.add(c.conflictGroup);
        }
        if (c.themeGroup) {
          pillarCounts.set(c.themeGroup, (pillarCounts.get(c.themeGroup) || 0) + 1);
        }
      }

      for (const pillar of requiredPillars) {
        const count = pillarCounts.get(pillar) || 0;
        assert.ok(count >= 1, `Missing pillar ${pillar} in match ${i + 1}`);
        assert.ok(count <= 2, `Too many (${count}) categories from pillar ${pillar} in match ${i + 1}`);
      }

      const letters = getFeasibleLettersForCategories(picked);
      assert.ok(letters.length >= 12, `Expected >= 12 feasible letters, got ${letters.length}`);
      for (const ex of ALTO_EXCLUDED_LETTERS) {
        assert.ok(!letters.includes(ex), `Excluded letter ${ex} leaked`);
      }

      const sig = picked.map((c) => c.id).sort().join('|');
      if (i === 0) firstSig = sig;
      if (i === 1) secondSig = sig;
      recent.push(sig);
    }
    assert.notEqual(firstSig, secondSig, 'Two consecutive matches produced identical category combos');
  });

  await test('Letter generator avoids repeats until exhausted and reshuffles cleanly in unlimited mode', () => {
    const cats = selectMatchCategories([]);
    const feasible = getFeasibleLettersForCategories(cats);
    console.log(`    Feasible letters sample (${feasible.length}): ${feasible.join(', ')}`);
    const used: string[] = [];
    for (let i = 0; i < feasible.length; i++) {
      const res = pickNextRoundLetter(cats, used);
      assert.equal(res.reshuffled, false);
      assert.ok(!used.includes(res.letter), `Repeated letter ${res.letter} before pool exhausted`);
      used.push(res.letter);
    }
    assert.equal(new Set(used).size, feasible.length);

    // Next pick must reshuffle cleanly
    const afterExhaust = pickNextRoundLetter(cats, used);
    assert.equal(afterExhaust.reshuffled, true);
    assert.ok(feasible.includes(afterExhaust.letter));
    assert.equal(afterExhaust.updatedUsedLetters.length, 1);
  });

  await test('Duplicate normalization folds accents, case, articles, -as plurals, and regional synonyms', () => {
    const animalLex = getCategoryLexicon('animales').aliasToCanonical;
    assert.equal(
      buildDuplicateCanonicalKey('Gato', animalLex),
      buildDuplicateCanonicalKey('el gáto', animalLex)
    );
    assert.equal(
      buildDuplicateCanonicalKey('gatos', animalLex),
      buildDuplicateCanonicalKey('GATO', animalLex)
    );

    const fruitLex = getCategoryLexicon('frutas').aliasToCanonical;
    assert.equal(
      buildDuplicateCanonicalKey('Manzanas', fruitLex),
      buildDuplicateCanonicalKey('manzana', fruitLex)
    );
    assert.equal(
      buildDuplicateCanonicalKey('fresa', fruitLex),
      buildDuplicateCanonicalKey('frutilla', fruitLex)
    );
    assert.equal(
      buildDuplicateCanonicalKey('aguacate', fruitLex),
      buildDuplicateCanonicalKey('palta', fruitLex)
    );

    const foodLex = getCategoryLexicon('comidas').aliasToCanonical;
    assert.equal(
      buildDuplicateCanonicalKey('patata', foodLex),
      buildDuplicateCanonicalKey('papa', foodLex)
    );

    const vehicleLex = getCategoryLexicon('vehiculos')?.aliasToCanonical;
    assert.equal(
      buildDuplicateCanonicalKey('coche', vehicleLex),
      buildDuplicateCanonicalKey('auto', vehicleLex)
    );

    const clothLex = getCategoryLexicon('prendas_ropa')?.aliasToCanonical;
    assert.equal(
      buildDuplicateCanonicalKey('jersey', clothLex),
      buildDuplicateCanonicalKey('suéter', clothLex)
    );

    // Invariant names ending in -as must NOT lose their trailing 's'
    const nameLex = getCategoryLexicon('nombres').aliasToCanonical;
    assert.notEqual(
      normalizeAltoText(buildDuplicateCanonicalKey('Lucas', nameLex)),
      'luca'
    );
  });

  await test('Scoring recalculation gives 10 unique / 5 duplicate / 0 invalid / 0 blank and promotes 5 -> 10 on invalidation', () => {
    const cells: Record<string, Record<string, any>> = {
      animales: {
        p1: { playerId: 'p1', categoryId: 'animales', rawText: 'Gato', normalizedText: 'gato', canonicalKey: 'gato', status: 'VALID_UNIQUE', autoStatus: 'VALID_UNIQUE', points: 0, reason: 'ok', validationSource: 'LOCAL', duplicateGroupSize: 0 },
        p2: { playerId: 'p2', categoryId: 'animales', rawText: 'el gáto', normalizedText: 'gato', canonicalKey: 'gato', status: 'VALID_UNIQUE', autoStatus: 'VALID_UNIQUE', points: 0, reason: 'ok', validationSource: 'LOCAL', duplicateGroupSize: 0 },
        p3: { playerId: 'p3', categoryId: 'animales', rawText: 'Gorila', normalizedText: 'gorila', canonicalKey: 'gorila', status: 'VALID_UNIQUE', autoStatus: 'VALID_UNIQUE', points: 0, reason: 'ok', validationSource: 'LOCAL', duplicateGroupSize: 0 },
        p4: { playerId: 'p4', categoryId: 'animales', rawText: '', normalizedText: '', canonicalKey: '', status: 'BLANK', autoStatus: 'BLANK', points: 0, reason: 'blank', validationSource: 'LOCAL', duplicateGroupSize: 0 },
      },
    };
    const r1 = recalculateRoundScores(['animales'], ['p1', 'p2', 'p3', 'p4'], cells);
    assert.equal(r1.cells.animales.p1.points, 5);
    assert.equal(r1.cells.animales.p2.points, 5);
    assert.equal(r1.cells.animales.p1.status, 'VALID_DUPLICATE');
    assert.equal(r1.cells.animales.p3.points, 10);
    assert.equal(r1.cells.animales.p3.status, 'VALID_UNIQUE');
    assert.equal(r1.cells.animales.p4.points, 0);
    assert.deepEqual(r1.roundTotals, { p1: 5, p2: 5, p3: 10, p4: 0 });

    // Invalidate p2 -> p1 MUST jump from 5 to 10!
    r1.cells.animales.p2.status = 'INVALID';
    const r2 = recalculateRoundScores(['animales'], ['p1', 'p2', 'p3', 'p4'], r1.cells);
    assert.equal(r2.cells.animales.p1.points, 10);
    assert.equal(r2.cells.animales.p1.status, 'VALID_UNIQUE');
    assert.equal(r2.cells.animales.p1.duplicateGroupSize, 1);
    assert.equal(r2.cells.animales.p2.points, 0);
    assert.deepEqual(r2.roundTotals, { p1: 10, p2: 0, p3: 10, p4: 0 });
  });

  console.log('\n=== ALTO EL LÁPIZ — END-TO-END MULTIPLAYER WEBSOCKET TESTS ===');

  const altoServer = new AltoElLapizServer({
    spanishDict,
    enableExternalLookup: false, // Deterministic offline test run
    validationDeadlineMs: 2500,
  });

  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws/alto-el-lapiz') {
      altoServer.wss.handleUpgrade(req, socket, head, (ws) => {
        altoServer.wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/alto-el-lapiz`;

  try {
    await test('Supports 2-10 players, rejects 11th player, blocks start with 1 player', async () => {
      const room = altoServer.createRoomDirect({ id: 'h1', name: 'Host' }, { roundMode: 'FIXED', totalRounds: 3 });
      const clients: TestClient[] = [];
      for (let i = 1; i <= 10; i++) {
        const c = new TestClient(wsUrl, `h${i}`, `Jugador ${i}`);
        await c.waitOpen();
        c.send({ type: 'JOIN_ROOM', code: room.code, player: { id: c.id, name: c.name } });
        await c.waitForState((s) => s.players.length === i, `player ${i} join`);
        clients.push(c);

        if (i === 1) {
          const errP = c.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR', 'MIN_PLAYERS error');
          c.send({ type: 'START_GAME' });
          const err = await errP;
          assert.equal(err.code, 'MIN_PLAYERS');
        }
      }

      // 11th player rejected
      const eleventh = new TestClient(wsUrl, 'h11', 'Extra');
      await eleventh.waitOpen();
      const fullErrP = eleventh.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR', 'ROOM_FULL error');
      eleventh.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'h11', name: 'Extra' } });
      const fullErr = await fullErrP;
      assert.equal(fullErr.code, 'ROOM_FULL');
      eleventh.close();

      for (const c of clients) c.close();
    });

    await test('Full 3-player game: no timer, private drafts, reconnect recovery, atomic STOP, scoring, challenges/voting, fixed end', async () => {
      const room = altoServer.createRoomDirect({ id: 'p1', name: 'Ana' }, { roundMode: 'FIXED', totalRounds: 2 });
      const p1 = new TestClient(wsUrl, 'p1', 'Ana');
      const p2 = new TestClient(wsUrl, 'p2', 'Luis');
      const p3 = new TestClient(wsUrl, 'p3', 'Marta');
      await Promise.all([p1.waitOpen(), p2.waitOpen(), p3.waitOpen()]);

      p1.send({ type: 'JOIN_ROOM', code: room.code, player: { id: p1.id, name: p1.name } });
      await p1.waitForState((s) => s.players.length === 1);
      p2.send({ type: 'JOIN_ROOM', code: room.code, player: { id: p2.id, name: p2.name } });
      p3.send({ type: 'JOIN_ROOM', code: room.code, player: { id: p3.id, name: p3.name } });
      await Promise.all([
        p1.waitForState((s) => s.players.length === 3),
        p2.waitForState((s) => s.players.length === 3),
        p3.waitForState((s) => s.players.length === 3),
      ]);

      // Start match
      p1.send({ type: 'START_GAME' });
      const [s1, s2, s3] = await Promise.all([
        p1.waitForState((s) => s.phase === 'PLAYING'),
        p2.waitForState((s) => s.phase === 'PLAYING'),
        p3.waitForState((s) => s.phase === 'PLAYING'),
      ]);

      assert.equal(s1.categories.length, 10);
      assert.equal(s1.currentLetter, s2.currentLetter);
      assert.equal(s1.currentLetter, s3.currentLetter);
      assert.equal('timer' in s1, false);
      assert.equal('deadline' in s1, false);
      assert.equal('countdown' in s1, false);

      const letter = s1.currentLetter!;
      const cat0 = s1.categories[0].id;
      const cat1 = s1.categories[1].id;
      const lex0 = getCategoryLexicon(cat0);
      const validTerms = lex0.entries
        .filter((e) => e.startingLetter === letter && e.label.length >= 3)
        .map((e) => e.label);
      assert.ok(validTerms.length >= 1, `Need >= 1 valid term in ${cat0} for letter ${letter}`);
      const dupWord = validTerms[0];
      const wrongLetterWord = letter === 'Z' ? 'avion' : 'zapato';

      // Empty STOP rejected
      const emptyErrP = p1.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR', 'EMPTY_STOP');
      p1.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: {} });
      const emptyErr = await emptyErrP;
      assert.equal(emptyErr.code, 'EMPTY_STOP');

      // Draft auto-save must NOT leak to p2/p3
      const ackP = p1.waitFor((m) => m.type === 'DRAFT_ACK', 'DRAFT_ACK');
      p1.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [cat0]: dupWord } });
      await ackP;

      assert.ok(!JSON.stringify(p2.lastState).includes(dupWord), 'Draft leaked to p2 during PLAYING!');
      assert.ok(!JSON.stringify(p3.lastState).includes(dupWord), 'Draft leaked to p3 during PLAYING!');

      // p2 saves duplicate + gibberish; p3 saves duplicate
      const ack2 = p2.waitFor((m) => m.type === 'DRAFT_ACK');
      p2.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [cat0]: dupWord.toUpperCase(), [cat1]: 'asdfqwer' } });
      await ack2;

      const ack3 = p3.waitFor((m) => m.type === 'DRAFT_ACK');
      p3.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [cat0]: dupWord, [cat1]: wrongLetterWord } });
      await ack3;

      // Reconnect test: p1 disconnects and reconnects mid-round, preserving draft
      const p1Token = p1.reconnectToken!;
      p1.close();
      await new Promise((r) => setTimeout(r, 120));
      const p1Re = new TestClient(wsUrl, 'p1', 'Ana');
      await p1Re.waitOpen();
      p1Re.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'p1', name: 'Ana' }, reconnectToken: p1Token });
      const reState = await p1Re.waitForState((s) => s.phase === 'PLAYING' && s.myDraftAnswers[cat0] === dupWord);
      assert.equal(reState.myDraftAnswers[cat0], dupWord);

      // Simultaneous STOP race: p1 and p2 press STOP back-to-back
      const stopBroadcastP1 = p1Re.waitFor<Extract<AltoServerMessage, { type: 'ROUND_STOPPED' }>>((m) => m.type === 'ROUND_STOPPED');
      const stopErrP2 = p2.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'STOP_ALREADY_CALLED');
      p1Re.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [cat0]: dupWord } });
      p2.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [cat0]: dupWord.toUpperCase(), [cat1]: 'asdfqwer' } });
      const stopped = await stopBroadcastP1;
      await stopErrP2;
      assert.equal(stopped.stoppedByPlayerId, 'p1');

      // Wait for correction phase
      const corr1 = await p1Re.waitForState((s) => s.phase === 'CORRECTION', 'CORRECTION');
      assert.ok(corr1.correction);
      assert.equal(corr1.correction.cells[cat0].p1.points, 5);
      assert.equal(corr1.correction.cells[cat0].p2.points, 5);
      assert.equal(corr1.correction.cells[cat0].p3.points, 5);
      assert.equal(corr1.correction.cells[cat1].p2.status, 'INVALID'); // gibberish
      assert.equal(corr1.correction.cells[cat1].p3.status, 'INVALID'); // wrong letter

      // Late draft edit after STOP is ignored
      p1Re.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [cat1]: 'late_cheat' } });
      await new Promise((r) => setTimeout(r, 100));
      assert.equal(p1Re.lastState?.correction?.cells[cat1].p1.rawText, '');

      // Blank cell cannot be challenged
      const blankErrP = p2.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'CANNOT_CHALLENGE');
      p2.send({ type: 'START_CHALLENGE', roundNumber: 1, categoryId: cat1, targetPlayerId: 'p1' });
      await blankErrP;

      // Challenge p2's cat0 cell; test author excluded, duplicate challenge blocked, NEXT_ROUND blocked while open
      p1Re.send({ type: 'START_CHALLENGE', roundNumber: 1, categoryId: cat0, targetPlayerId: 'p2', reason: 'Duda' });
      const chlState = await p1Re.waitForState((s) => (s.correction?.activeChallenges.length || 0) === 1);
      const chl = chlState.correction!.activeChallenges[0];

      // Block NEXT_ROUND while challenge open
      const openErrP = p1Re.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'OPEN_CHALLENGES');
      p1Re.send({ type: 'NEXT_ROUND' });
      await openErrP;

      // Author (p2) cannot vote on own challenge
      const authorErrP = p2.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'AUTHOR_CANNOT_VOTE');
      p2.send({ type: 'CAST_VOTE', challengeId: chl.id, verdict: 'VALID' });
      await authorErrP;

      // Duplicate challenge on same cell rejected
      const dupChlErrP = p3.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'CHALLENGE_EXISTS');
      p3.send({ type: 'START_CHALLENGE', roundNumber: 1, categoryId: cat0, targetPlayerId: 'p2' });
      await dupChlErrP;

      // p1 and p3 vote INVALID -> majority invalidates p2; p1 & p3 remain duplicate (5 pts)
      p1Re.send({ type: 'CAST_VOTE', challengeId: chl.id, verdict: 'INVALID' });
      await p1Re.waitForState((s) => s.correction?.activeChallenges[0]?.votes['p1'] === 'INVALID');

      // Duplicate vote rejected
      const dupVoteErrP = p1Re.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'DUPLICATE_VOTE');
      p1Re.send({ type: 'CAST_VOTE', challengeId: chl.id, verdict: 'VALID' });
      await dupVoteErrP;

      p3.send({ type: 'CAST_VOTE', challengeId: chl.id, verdict: 'INVALID' });
      const afterVote1 = await p1Re.waitForState((s) => s.correction?.resolvedChallenges.some((c) => c.id === chl.id) || false);
      assert.equal(afterVote1.correction!.cells[cat0].p2.status, 'INVALID');
      assert.equal(afterVote1.correction!.cells[cat0].p2.points, 0);
      assert.equal(afterVote1.correction!.cells[cat0].p1.points, 5);
      assert.equal(afterVote1.correction!.cells[cat0].p3.points, 5);

      // Now challenge p3's cat0 cell with a TIE (p1 = INVALID, p2 = VALID) -> tie keeps automatic VALID verdict
      p1Re.send({ type: 'START_CHALLENGE', roundNumber: 1, categoryId: cat0, targetPlayerId: 'p3' });
      const chlState2 = await p1Re.waitForState((s) => (s.correction?.activeChallenges.length || 0) === 1);
      const chl2 = chlState2.correction!.activeChallenges[0];
      p1Re.send({ type: 'CAST_VOTE', challengeId: chl2.id, verdict: 'INVALID' });
      p2.send({ type: 'CAST_VOTE', challengeId: chl2.id, verdict: 'VALID' });
      const afterTie = await p1Re.waitForState((s) => s.correction?.resolvedChallenges.some((c) => c.id === chl2.id) || false);
      const resolvedTie = afterTie.correction!.resolvedChallenges.find((c) => c.id === chl2.id)!;
      assert.equal(resolvedTie.status, 'RESOLVED_TIE_KEEP');
      assert.equal(afterTie.correction!.cells[cat0].p3.status, 'VALID_DUPLICATE');
      assert.equal(afterTie.correction!.cells[cat0].p3.points, 5);

      // Host uses HOST_RESOLVE_CELL on p3 to verify 5 -> 10 recalculation for p1!
      p1Re.send({ type: 'HOST_RESOLVE_CELL', roundNumber: 1, categoryId: cat0, targetPlayerId: 'p3', verdict: 'INVALID' });
      const afterHostResolve = await p1Re.waitForState((s) => s.correction?.cells[cat0].p3.status === 'INVALID');
      assert.equal(afterHostResolve.correction!.cells[cat0].p1.points, 10);
      assert.equal(afterHostResolve.correction!.cells[cat0].p1.status, 'VALID_UNIQUE');
      assert.equal(afterHostResolve.players.find((p) => p.id === 'p1')?.score, 10);

      // Advance to Round 2: same 10 categories, NEW letter
      const round1Cats = afterHostResolve.categories.map((c) => c.id).join(',');
      p1Re.send({ type: 'NEXT_ROUND' });
      const r2 = await p1Re.waitForState((s) => s.phase === 'PLAYING' && s.currentRound === 2);
      assert.equal(r2.categories.map((c) => c.id).join(','), round1Cats);
      assert.notEqual(r2.currentLetter, letter);

      // Play round 2 and finish fixed 2-round match
      const r2Term = lex0.entries.find((e) => e.startingLetter === r2.currentLetter! && e.label.length >= 3)!.label;
      p1Re.send({ type: 'PRESS_STOP', roundNumber: 2, answersSnapshot: { [cat0]: r2Term } });
      await p1Re.waitForState((s) => s.phase === 'CORRECTION' && s.currentRound === 2);
      p1Re.send({ type: 'NEXT_ROUND' });
      const finished = await p1Re.waitForState((s) => s.phase === 'FINISHED');
      assert.ok(finished.finalStandings);
      assert.equal(finished.finalStandings.rankedPlayerIds[0], 'p1');
      assert.equal(finished.players.find((p) => p.id === 'p1')?.score, 20);

      // Return to lobby preserves room & players
      p1Re.send({ type: 'RETURN_TO_LOBBY' });
      const lobby = await p1Re.waitForState((s) => s.phase === 'LOBBY');
      assert.equal(lobby.players.length, 3);
      assert.equal(lobby.currentRound, 0);

      p1Re.close();
      p2.close();
      p3.close();
    });

    await test('Unlimited mode continues across rounds until host sends END_MATCH; RESTART_MATCH picks fresh categories', async () => {
      const room = altoServer.createRoomDirect({ id: 'u1', name: 'Host' }, { roundMode: 'UNLIMITED', totalRounds: 5 });
      const u1 = new TestClient(wsUrl, 'u1', 'Host');
      const u2 = new TestClient(wsUrl, 'u2', 'Guest');
      await Promise.all([u1.waitOpen(), u2.waitOpen()]);
      u1.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'u1', name: 'Host' } });
      u2.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'u2', name: 'Guest' } });
      await u1.waitForState((s) => s.players.length === 2);

      u1.send({ type: 'START_GAME' });
      const s1 = await u1.waitForState((s) => s.phase === 'PLAYING');
      const firstCatSig = s1.categories.map((c) => c.id).sort().join('|');
      const cat0 = s1.categories[0].id;
      const lex0 = getCategoryLexicon(cat0);

      // Play round 1
      const w1 = lex0.entries.find((e) => e.startingLetter === s1.currentLetter! && e.label.length >= 3)!.label;
      u1.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [cat0]: w1 } });
      await u1.waitForState((s) => s.phase === 'CORRECTION' && s.currentRound === 1);

      // Host ends unlimited match cleanly
      u1.send({ type: 'END_MATCH' });
      const ended = await u1.waitForState((s) => s.phase === 'FINISHED');
      assert.ok(ended.finalStandings);

      // Host restarts match -> new 10 categories picked
      u1.send({ type: 'RESTART_MATCH' });
      const restarted = await u1.waitForState((s) => s.phase === 'PLAYING' && s.currentRound === 1);
      const restartedCatSig = restarted.categories.map((c) => c.id).sort().join('|');
      assert.notEqual(restartedCatSig, firstCatSig);

      u1.close();
      u2.close();
    });
  } finally {
    httpServer.close();
    altoServer.wss.close();
  }

  console.log(`\nALL ${passed} ALTO EL LÁPIZ TEST SUITES PASSED!\n`);
  process.exit(0);
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
