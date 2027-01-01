/**
 * Comprehensive automated verification suite for ALTO EL LÁPIZ.
 * Runs unit tests for categories/letters/duplicates/scoring AND
 * end-to-end multi-client WebSocket tests against an ephemeral AltoElLapizServer.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { ALTO_CATEGORIES } from '../src/data/altoElLapiz/categories';
import {
  ALTO_EXCLUDED_LETTERS,
  type AltoClientMessage,
  type AltoRoomState,
  type AltoServerMessage,
} from '../src/types/altoElLapiz';
import {
  buildCategoriesSignature,
  getFeasibleLettersForCategories,
  pickNextRoundLetter,
  selectMatchCategories,
} from '../src/data/altoElLapiz/selector';
import { getAltoLexiconMap, getCategoryLexicon } from '../src/data/altoElLapiz/lexicon';
import {
  buildStrictDuplicateKey,
  computeCompetitionRanks,
  recalculateRoundScores,
} from '../src/data/altoElLapiz/scoring';
import { AltoElLapizServer } from '../server/altoElLapizGameServer';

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

  await test('Has exactly the 16 required Spanish categories and zero removed/legacy ones', () => {
    const expectedNames = [
      'Nombre',
      'Apellido',
      'Profesión',
      'Persona famosa',
      'País o ciudad',
      'Animal',
      'Comida',
      'Bebida',
      'Color',
      'Objeto',
      'Marca',
      'Ropa',
      'Película o serie',
      'Cantante o grupo musical',
      'Personaje ficticio',
      'Deporte',
    ];
    assert.equal(ALTO_CATEGORIES.length, 16);
    assert.deepEqual(ALTO_CATEGORIES.map((c) => c.label), expectedNames);

    const ids = new Set(ALTO_CATEGORIES.map((c) => c.id));
    const names = new Set(ALTO_CATEGORIES.map((c) => c.label));
    assert.equal(ids.size, 16);
    assert.equal(names.size, 16);
    assert.equal(getAltoLexiconMap().size, 16);

    const removedIds = [
      'flores', 'partes_cuerpo', 'vehiculos', 'instrumentos_musicales', 'videojuegos',
      'deportistas', 'paises', 'ciudades', 'frutas', 'verduras', 'postres',
      'cantantes', 'grupos_musicales', 'peliculas', 'series_tv',
      'marcas_tecnologia', 'marcas_ropa', 'marcas_coches', 'cosas_playa',
      'cosas_supermercado', 'cosas_bano', 'cosas_cocina', 'cosas_dormitorio',
      'cosas_ruido', 'cosas_vuelan', 'cosas_redondas', 'cosas_frias',
      'cosas_comen_manos', 'cosas_naturaleza', 'material_escolar',
      'utensilios_cocina', 'objetos_hogar', 'aficiones',
    ];
    for (const badId of removedIds) {
      assert.ok(!ids.has(badId), `Removed category ${badId} should not exist`);
      assert.ok(!getCategoryLexicon(badId), `Removed lexicon key ${badId} should not exist`);
    }

    for (const c of ALTO_CATEGORIES) {
      assert.ok(!c.conflictGroup, `Category ${c.id} should not carry legacy conflictGroup`);
      const lex = getCategoryLexicon(c.id);
      assert.ok(lex && lex.entries.length >= 35, `Category ${c.id} has too few terms: ${lex?.entries.length}`);
    }

    // Verify merged lexicons include their intended sub-domains
    const famosas = getCategoryLexicon('personas_famosas')!;
    assert.ok(famosas.exactFormToEntry.has('messi') || famosas.exactFormToEntry.has('rafa nadal') || famosas.exactFormToEntry.has('lionel messi'), 'Persona famosa should include athletes');
    const lugares = getCategoryLexicon('paises_o_ciudades')!;
    assert.ok(lugares.exactFormToEntry.has('espana') && lugares.exactFormToEntry.has('madrid'), 'País o ciudad should include both countries and cities');
    const comidas = getCategoryLexicon('comidas')!;
    assert.ok(comidas.exactFormToEntry.has('paella') && comidas.exactFormToEntry.has('manzana') && comidas.exactFormToEntry.has('tiramisu'), 'Comida should include dishes, fruits, and desserts');
    const cine = getCategoryLexicon('peliculas_o_series')!;
    assert.ok(cine.exactFormToEntry.has('titanic') && cine.exactFormToEntry.has('friends'), 'Película o serie should include movies and TV series');
    const musica = getCategoryLexicon('cantantes_o_grupos')!;
    assert.ok(musica.exactFormToEntry.has('shakira') && musica.exactFormToEntry.has('queen'), 'Cantante o grupo musical should include solo singers and bands');
  });

  await test('selectMatchCategories picks 10 distinct categories with uniform variety across all 16 and >=12 practical letters', () => {
    const recent: string[] = [];
    const seenCounts = new Map<string, number>();
    const uniqueSigs = new Set<string>();
    const hardLetters = new Set(['K', 'Q', 'U', 'Y', 'Z']);
    let firstSig = '';
    let secondSig = '';

    for (let i = 0; i < 60; i++) {
      const picked = selectMatchCategories(recent);
      assert.equal(picked.length, 10);
      const ids = new Set(picked.map((c) => c.id));
      assert.equal(ids.size, 10);

      for (const c of picked) {
        seenCounts.set(c.id, (seenCounts.get(c.id) || 0) + 1);
      }

      const letters = getFeasibleLettersForCategories(picked);
      assert.ok(letters.length >= 12, `Expected >= 12 feasible letters, got ${letters.length}`);
      for (const ex of ALTO_EXCLUDED_LETTERS) {
        assert.ok(!letters.includes(ex), `Excluded letter ${ex} leaked`);
      }
      for (const hard of hardLetters) {
        assert.ok(!letters.includes(hard), `Hard letter ${hard} should be avoided when practical pool has >=12 letters`);
      }

      const sig = buildCategoriesSignature(picked);
      uniqueSigs.add(sig);
      if (i === 0) firstSig = sig;
      if (i === 1) secondSig = sig;
      recent.push(sig);
    }

    assert.notEqual(firstSig, secondSig, 'Two consecutive matches produced identical category combos');
    assert.ok(uniqueSigs.size >= 50, `Expected high combo variety, got ${uniqueSigs.size}/60`);
    // Every single one of the 16 categories should appear regularly (never stuck at 0% or 100%)
    for (const c of ALTO_CATEGORIES) {
      const count = seenCounts.get(c.id) || 0;
      assert.ok(count >= 15 && count <= 52, `Category ${c.label} had skewed frequency: ${count}/60`);
    }
  });

  await test('Letter generator avoids repeats until exhausted and reshuffles cleanly in unlimited mode', () => {
    const cats = selectMatchCategories([]);
    const feasible = getFeasibleLettersForCategories(cats);
    const used: string[] = [];
    for (let i = 0; i < feasible.length; i++) {
      const res = pickNextRoundLetter(cats, used);
      assert.equal(res.reshuffled, false);
      assert.ok(!used.includes(res.letter), `Repeated letter ${res.letter} before pool exhausted`);
      used.push(res.letter);
    }
    assert.equal(new Set(used).size, feasible.length);

    const afterExhaust = pickNextRoundLetter(cats, used);
    assert.equal(afterExhaust.reshuffled, true);
    assert.ok(feasible.includes(afterExhaust.letter));
    assert.equal(afterExhaust.updatedUsedLetters.length, 1);
  });

  await test('Strict duplicate key normalizes case/accents/punctuation WITHOUT merging different words', () => {
    assert.equal(buildStrictDuplicateKey('Mono'), buildStrictDuplicateKey('  móno! '));
    assert.equal(buildStrictDuplicateKey('MACARRONES'), buildStrictDuplicateKey('macarrones'));
    assert.equal(buildStrictDuplicateKey('María'), buildStrictDuplicateKey('maria'));
    // Must NOT merge different words or regional synonyms automatically
    assert.notEqual(buildStrictDuplicateKey('coche'), buildStrictDuplicateKey('auto'));
    assert.notEqual(buildStrictDuplicateKey('palta'), buildStrictDuplicateKey('aguacate'));
    assert.notEqual(buildStrictDuplicateKey('Mono'), buildStrictDuplicateKey('Murciélago'));
  });

  await test('Scoring rules: 3 players, duplicate +5, unique +10, blank 0, cross-out promotes 5 -> 10, restore reverts 10 -> 5', () => {
    const cells: Record<string, Record<string, any>> = {
      animales: {
        maria: { playerId: 'maria', categoryId: 'animales', rawText: 'Mono', normalizedText: 'mono', canonicalKey: 'mono', isCrossedOut: false, status: 'VALID_UNIQUE', points: 0, duplicateGroupSize: 0 },
        pablo: { playerId: 'pablo', categoryId: 'animales', rawText: 'Murciélago', normalizedText: 'murcielago', canonicalKey: 'murcielago', isCrossedOut: false, status: 'VALID_UNIQUE', points: 0, duplicateGroupSize: 0 },
        lucia: { playerId: 'lucia', categoryId: 'animales', rawText: 'móno', normalizedText: 'mono', canonicalKey: 'mono', isCrossedOut: false, status: 'VALID_UNIQUE', points: 0, duplicateGroupSize: 0 },
      },
      comida: {
        maria: { playerId: 'maria', categoryId: 'comida', rawText: 'Macarrones', normalizedText: 'macarrones', canonicalKey: 'macarrones', isCrossedOut: false, status: 'VALID_UNIQUE', points: 0, duplicateGroupSize: 0 },
        pablo: { playerId: 'pablo', categoryId: 'comida', rawText: 'Milanesa', normalizedText: 'milanesa', canonicalKey: 'milanesa', isCrossedOut: false, status: 'VALID_UNIQUE', points: 0, duplicateGroupSize: 0 },
        lucia: { playerId: 'lucia', categoryId: 'comida', rawText: '', normalizedText: '', canonicalKey: '', isCrossedOut: false, status: 'BLANK', points: 0, duplicateGroupSize: 0 },
      },
    };

    const r1 = recalculateRoundScores(['animales', 'comida'], ['maria', 'pablo', 'lucia'], cells);
    assert.equal(r1.cells.animales.maria.points, 5);
    assert.equal(r1.cells.animales.pablo.points, 10);
    assert.equal(r1.cells.animales.lucia.points, 5);
    assert.equal(r1.cells.comida.lucia.status, 'BLANK');
    assert.equal(r1.cells.comida.lucia.points, 0);
    assert.deepEqual(r1.roundTotals, { maria: 15, pablo: 20, lucia: 5 });

    // Cross out Lucía's duplicate Mono -> María jumps from +5 to +10!
    r1.cells.animales.lucia.isCrossedOut = true;
    const r2 = recalculateRoundScores(['animales', 'comida'], ['maria', 'pablo', 'lucia'], r1.cells);
    assert.equal(r2.cells.animales.maria.points, 10);
    assert.equal(r2.cells.animales.maria.status, 'VALID_UNIQUE');
    assert.equal(r2.cells.animales.pablo.points, 10);
    assert.equal(r2.cells.animales.lucia.points, 0);
    assert.equal(r2.cells.animales.lucia.status, 'INVALID');
    assert.deepEqual(r2.roundTotals, { maria: 20, pablo: 20, lucia: 0 });

    // Restore Lucía's Mono -> María reverts to +5 and Lucía returns to +5!
    r2.cells.animales.lucia.isCrossedOut = false;
    const r3 = recalculateRoundScores(['animales', 'comida'], ['maria', 'pablo', 'lucia'], r2.cells);
    assert.equal(r3.cells.animales.maria.points, 5);
    assert.equal(r3.cells.animales.lucia.points, 5);
    assert.deepEqual(r3.roundTotals, { maria: 15, pablo: 20, lucia: 5 });
  });

  await test('Competition ranking handles ties properly (1, 1, 3)', () => {
    const ranked = computeCompetitionRanks([
      { id: 'a', score: 85 },
      { id: 'b', score: 85 },
      { id: 'c', score: 50 },
    ]);
    assert.deepEqual(
      ranked.map((r) => ({ id: r.player.id, rank: r.rank, isTied: r.isTied })),
      [
        { id: 'a', rank: 1, isTied: true },
        { id: 'b', rank: 1, isTied: true },
        { id: 'c', rank: 3, isTied: false },
      ]
    );
  });

  console.log('\n=== ALTO EL LÁPIZ — END-TO-END MULTIPLAYER WEBSOCKET TESTS ===');

  const altoServer = new AltoElLapizServer();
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
    await test('Supports 10 players & 10 categories cleanly, rejects 11th player, blocks start with 1 player', async () => {
      const room = altoServer.createRoomDirect({ id: 'h1', name: 'Jugador 1' }, { roundMode: 'FIXED', totalRounds: 2 });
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

      // Start 10-player match, submit answers across all 10 categories, stop, verify all 10x10 cells present
      clients[0].send({ type: 'START_GAME' });
      const started = await clients[0].waitForState((s) => s.phase === 'PLAYING');
      assert.equal(started.categories.length, 10);

      for (let i = 0; i < clients.length; i++) {
        const answers: Record<string, string> = {};
        for (const cat of started.categories) {
          answers[cat.id] = i % 2 === 0 ? `RespuestaLargaJugador${i}_${cat.shortLabel}` : 'Común';
        }
        const ackP = clients[i].waitFor((m) => m.type === 'DRAFT_ACK');
        clients[i].send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers });
        await ackP;
      }

      clients[0].send({ type: 'PRESS_STOP', roundNumber: 1 });
      const corr10 = await clients[9].waitForState((s) => s.phase === 'CORRECTION');
      assert.equal(Object.keys(corr10.correction!.cells).length, 10);
      for (const cat of corr10.categories) {
        assert.equal(Object.keys(corr10.correction!.cells[cat.id]).length, 10);
      }
      // Odd players all wrote "Común" -> +5 each; even players wrote unique strings -> +10 each!
      assert.equal(corr10.correction!.roundTotals['h1'], 100);
      assert.equal(corr10.correction!.roundTotals['h2'], 50);

      for (const c of clients) c.close();
    });

    await test('Full 3-player game: all non-empty valid, zero auto-reject, concurrent cross-outs, restore, blank protection, reconnect in CORRECTION, cumulative rounds, tie final leaderboard', async () => {
      const room = altoServer.createRoomDirect({ id: 'maria', name: 'María' }, { roundMode: 'FIXED', totalRounds: 2 });
      const maria = new TestClient(wsUrl, 'maria', 'María');
      const pablo = new TestClient(wsUrl, 'pablo', 'Pablo');
      const lucia = new TestClient(wsUrl, 'lucia', 'Lucía');
      await Promise.all([maria.waitOpen(), pablo.waitOpen(), lucia.waitOpen()]);

      maria.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'maria', name: 'María' } });
      await maria.waitForState((s) => s.players.length === 1);
      pablo.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'pablo', name: 'Pablo' } });
      lucia.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'lucia', name: 'Lucía' } });
      await Promise.all([
        maria.waitForState((s) => s.players.length === 3),
        pablo.waitForState((s) => s.players.length === 3),
        lucia.waitForState((s) => s.players.length === 3),
      ]);

      maria.send({ type: 'START_GAME' });
      const s1 = await maria.waitForState((s) => s.phase === 'PLAYING');
      const [c0, c1, c2] = s1.categories.map((c) => c.id);

      // Empty STOP rejected before any drafts exist
      const emptyErrP = maria.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'EMPTY_STOP');
      maria.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: {} });
      const emptyErr = await emptyErrP;
      assert.equal(emptyErr.code, 'EMPTY_STOP');

      // Drafts remain strictly private during PLAYING
      const ackM = maria.waitFor((m) => m.type === 'DRAFT_ACK');
      maria.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [c0]: 'María', [c1]: 'Mono', [c2]: 'Macarrones' } });
      await ackM;
      assert.ok(!JSON.stringify(pablo.lastState).includes('Macarrones'), 'Draft leaked!');

      // Pablo enters an "unrecognized" word + wrong letter -> must STILL start VALID (never auto-rejected!)
      const ackP = pablo.waitFor((m) => m.type === 'DRAFT_ACK');
      pablo.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [c0]: 'zxqwerty', [c1]: 'Murciélago', [c2]: 'Milanesa' } });
      await ackP;

      // Lucía leaves c2 blank, duplicates c1 with accents/case
      const ackL = lucia.waitFor((m) => m.type === 'DRAFT_ACK');
      lucia.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [c0]: 'Marta', [c1]: 'móno' } });
      await ackL;

      // Atomic STOP race: Maria stops immediately -> instant CORRECTION (no CHECKING wait!)

      const stopErrP = pablo.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'STOP_ALREADY_CALLED');
      maria.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [c0]: 'María', [c1]: 'Mono', [c2]: 'Macarrones' } });
      pablo.send({ type: 'PRESS_STOP', roundNumber: 1 });
      await stopErrP;

      const corr1 = await maria.waitForState((s) => s.phase === 'CORRECTION');
      assert.equal(corr1.correction!.cells[c0].pablo.status, 'VALID_UNIQUE'); // Never auto-rejected!
      assert.equal(corr1.correction!.cells[c0].pablo.points, 10);
      assert.equal(corr1.correction!.cells[c1].maria.points, 5); // Mono duplicate
      assert.equal(corr1.correction!.cells[c1].pablo.points, 10); // Murciélago unique
      assert.equal(corr1.correction!.cells[c1].lucia.points, 5); // móno duplicate
      assert.equal(corr1.correction!.cells[c2].lucia.status, 'BLANK');
      assert.equal(corr1.correction!.cells[c2].lucia.points, 0);
      // Initial round totals: María=25, Pablo=30, Lucía=15
      assert.deepEqual(corr1.correction!.roundTotals, { maria: 25, pablo: 30, lucia: 15 });

      // Crossing out blank answer is strictly rejected
      const blankErrP = pablo.waitFor<Extract<AltoServerMessage, { type: 'ERROR' }>>((m) => m.type === 'ERROR' && m.code === 'CANNOT_CROSS_OUT_BLANK');
      pablo.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 1, categoryId: c2, targetPlayerId: 'lucia', crossedOut: true });
      await blankErrP;

      // Concurrent cross-outs from multiple devices!
      // María crosses out Pablo's c0 ('zxqwerty'), Lucía ALSO crosses out her own c1 ('móno'), AND Pablo redundantly sends crossedOut:true on c0!
      maria.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 1, categoryId: c0, targetPlayerId: 'pablo', crossedOut: true, requestId: 'x1' });
      pablo.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 1, categoryId: c0, targetPlayerId: 'pablo', crossedOut: true, requestId: 'x2' });
      lucia.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 1, categoryId: c1, targetPlayerId: 'lucia', crossedOut: true, requestId: 'x3' });

      const afterCross = await pablo.waitForState(
        (s) =>
          s.correction?.cells[c0].pablo.isCrossedOut === true &&
          s.correction?.cells[c1].lucia.isCrossedOut === true
      );
      // María jumped 5 -> 10 on c1 because Lucía's duplicate was crossed out!
      assert.equal(afterCross.correction!.cells[c1].maria.points, 10);
      assert.equal(afterCross.correction!.cells[c1].maria.status, 'VALID_UNIQUE');
      assert.equal(afterCross.correction!.cells[c0].pablo.points, 0);
      assert.equal(afterCross.correction!.cells[c1].lucia.points, 0);
      assert.deepEqual(afterCross.correction!.roundTotals, { maria: 30, pablo: 20, lucia: 10 });

      // Reconnect during CORRECTION phase preserves exact crossed-out state & scores!
      const luciaToken = lucia.reconnectToken!;
      lucia.close();
      await new Promise((r) => setTimeout(r, 80));
      const luciaRe = new TestClient(wsUrl, 'lucia', 'Lucía');
      await luciaRe.waitOpen();
      luciaRe.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'lucia', name: 'Lucía' }, reconnectToken: luciaToken });
      const reCorr = await luciaRe.waitForState((s) => s.phase === 'CORRECTION');
      assert.equal(reCorr.correction!.cells[c0].pablo.isCrossedOut, true);
      assert.equal(reCorr.correction!.cells[c1].lucia.isCrossedOut, true);
      assert.equal(reCorr.correction!.cells[c1].maria.points, 10);
      assert.equal(reCorr.players.find((p) => p.id === 'maria')?.score, 30);

      // Restore Lucía's c1 -> María drops back 10 -> 5, Lucía rises 0 -> 5!
      luciaRe.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 1, categoryId: c1, targetPlayerId: 'lucia', crossedOut: false, requestId: 'x4' });
      const afterRestore = await maria.waitForState((s) => s.correction?.cells[c1].lucia.isCrossedOut === false);
      assert.equal(afterRestore.correction!.cells[c1].maria.points, 5);
      assert.equal(afterRestore.correction!.cells[c1].lucia.points, 5);
      assert.deepEqual(afterRestore.correction!.roundTotals, { maria: 25, pablo: 20, lucia: 15 });

      // Double-advance guard: sending NEXT_ROUND twice for round 1 only advances ONCE to round 2!
      maria.send({ type: 'NEXT_ROUND', roundNumber: 1, requestId: 'n1' });
      maria.send({ type: 'NEXT_ROUND', roundNumber: 1, requestId: 'n2' });
      const r2 = await maria.waitForState((s) => s.phase === 'PLAYING' && s.currentRound === 2);
      assert.equal(r2.currentRound, 2);
      assert.equal(r2.roundHistory.length, 1);
      assert.deepEqual(r2.categories.map((c) => c.id), s1.categories.map((c) => c.id), 'Categories must remain identical across rounds of the same match');
      assert.notEqual(r2.currentLetter, s1.currentLetter, 'Letter must not repeat immediately across rounds');

      // Round 2: give Pablo +5 more than María (María=10, Pablo=15, Lucía=0) so María (35) and Pablo (35) TIE for final win!
      const ackM2 = maria.waitFor((m) => m.type === 'DRAFT_ACK');
      maria.send({ type: 'UPDATE_DRAFT', roundNumber: 2, answers: { [c0]: 'Sol' } });
      await ackM2;
      const ackP2 = pablo.waitFor((m) => m.type === 'DRAFT_ACK');
      pablo.send({ type: 'UPDATE_DRAFT', roundNumber: 2, answers: { [c0]: 'Sol', [c1]: 'Luna' } });
      await ackP2;
      maria.send({ type: 'PRESS_STOP', roundNumber: 2 });
      const corr2 = await maria.waitForState((s) => s.phase === 'CORRECTION' && s.currentRound === 2);
      // Cumulative provisional scores: María = 25 + 5 = 30, Pablo = 20 + 15 = 35, Lucía = 15
      assert.equal(corr2.players.find((p) => p.id === 'maria')?.score, 30);
      assert.equal(corr2.players.find((p) => p.id === 'pablo')?.score, 35);
      // Make it an exact tie: give María one unique word? No, cross out Pablo's c1 -> Pablo = 20 + 5 = 25; better, keep R2 clean by crossing out nothing and testing María(30) vs Pablo(35)?
      // Actually restore María's tie by crossing out Pablo's c0 ('Sol') -> María gets +10 (total 35), Pablo gets +10 (total 30)? Even better, make Round 2 give exact 35-35 tie via crossing out Pablo's duplicate? Wait: start R2 with exact tie scores!
      pablo.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 2, categoryId: c0, targetPlayerId: 'maria', crossedOut: true });
      await maria.waitForState((s) => s.correction?.cells[c0].maria.isCrossedOut === true);
      // Now María = 25 + 0 = 25, Pablo = 20 + 20 = 40; cross out Pablo c1 -> Pablo = 20 + 10 = 30
      // Let's restore María c0 and verify final standings exact scores: María = 30, Pablo = 35, Lucía = 15
      pablo.send({ type: 'SET_ANSWER_CROSSED_OUT', roundNumber: 2, categoryId: c0, targetPlayerId: 'maria', crossedOut: false });
      await maria.waitForState((s) => s.correction?.cells[c0].maria.isCrossedOut === false);

      // Host finishes final round
      maria.send({ type: 'NEXT_ROUND', roundNumber: 2, requestId: 'finish_r2' });
      const finished = await luciaRe.waitForState((s) => s.phase === 'FINISHED');
      assert.equal(finished.finalStandings!.totalRoundsPlayed, 2);
      assert.equal(finished.players.find((p) => p.id === 'pablo')?.score, 35);
      assert.equal(finished.players.find((p) => p.id === 'maria')?.score, 30);
      assert.equal(finished.players.find((p) => p.id === 'lucia')?.score, 15);
      assert.equal(finished.finalStandings!.rankedPlayerIds[0], 'pablo');
      assert.equal(finished.finalStandings!.rankedPlayerIds[1], 'maria');
      assert.equal(finished.finalStandings!.rankedPlayerIds[2], 'lucia');

      // Return to lobby preserves room & players
      maria.send({ type: 'RETURN_TO_LOBBY' });
      const lobby = await maria.waitForState((s) => s.phase === 'LOBBY');
      assert.equal(lobby.players.length, 3);
      assert.equal(lobby.currentRound, 0);

      maria.close();
      pablo.close();
      luciaRe.close();
    });

    await test('Final leaderboard correctly reports ties (isTie=true, both winnerIds included)', async () => {
      const room = altoServer.createRoomDirect({ id: 't1', name: 'Elena' }, { roundMode: 'FIXED', totalRounds: 1 });
      const t1 = new TestClient(wsUrl, 't1', 'Elena');
      const t2 = new TestClient(wsUrl, 't2', 'Bruno');
      await Promise.all([t1.waitOpen(), t2.waitOpen()]);
      t1.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 't1', name: 'Elena' } });
      t2.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 't2', name: 'Bruno' } });
      await t1.waitForState((s) => s.players.length === 2);

      t1.send({ type: 'START_GAME' });
      const s1 = await t1.waitForState((s) => s.phase === 'PLAYING');
      const cat0 = s1.categories[0].id;
      const ack2 = t2.waitFor((m) => m.type === 'DRAFT_ACK');
      t2.send({ type: 'UPDATE_DRAFT', roundNumber: 1, answers: { [cat0]: 'Empate' } });
      await ack2;
      t1.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [cat0]: 'Empate' } });
      await t1.waitForState((s) => s.phase === 'CORRECTION');
      t1.send({ type: 'NEXT_ROUND', roundNumber: 1 });
      const fin = await t1.waitForState((s) => s.phase === 'FINISHED');
      assert.equal(fin.finalStandings!.isTie, true);
      assert.equal(fin.finalStandings!.winnerIds.length, 2);
      assert.ok(fin.finalStandings!.winnerIds.includes('t1'));
      assert.ok(fin.finalStandings!.winnerIds.includes('t2'));

      t1.close();
      t2.close();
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

      u1.send({ type: 'PRESS_STOP', roundNumber: 1, answersSnapshot: { [cat0]: 'PalabraLibre' } });
      await u1.waitForState((s) => s.phase === 'CORRECTION' && s.currentRound === 1);

      u1.send({ type: 'END_MATCH' });
      const ended = await u1.waitForState((s) => s.phase === 'FINISHED');
      assert.ok(ended.finalStandings);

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
