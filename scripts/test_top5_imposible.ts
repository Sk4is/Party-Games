import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { T5I_QUESTIONS, T5I_PROTOQA_QUESTIONS } from '../src/data/top5Imposible/questions';
import { matchSpanishAnswer } from '../src/data/top5Imposible/matcher';
import {
  applyRoundRevealToScores,
  computeT5iWinners,
  createDefaultT5iTeams,
  createShuffledQuestionBag,
  drawNextQuestion,
  getEligibleT5iQuestions,
  resolveT5iRound,
  validateCanStartT5iMatch,
} from '../src/data/top5Imposible/engine';
import {
  T5I_DEFAULT_CONFIG,
  T5I_GAME_NAME,
  T5iPlayer,
  T5iRoomState,
  T5iServerMessage,
} from '../src/types/top5Imposible';
import { Top5ImposibleServer } from '../server/top5ImposibleGameServer';

function makePlayer(id: string, name: string, teamId: string | null = null, isHost = false): T5iPlayer {
  return {
    id,
    name,
    avatar: '🧠',
    color: '#06b6d4',
    teamId,
    score: 0,
    validUniqueCount: 0,
    duplicateCount: 0,
    outsideRankingCount: 0,
    missingCount: 0,
    roundBestCount: 0,
    isHost,
    isConnected: true,
    isManual: false,
  };
}

function testBankIntegrity() {
  const verified = T5I_QUESTIONS.filter((q) => q.verificationStatus === 'verified_protoqa');
  const editorial = T5I_QUESTIONS.filter((q) => q.verificationStatus === 'editorial_ranking');
  const family = T5I_QUESTIONS.filter((q) => q.familyFriendly);
  const mature = T5I_QUESTIONS.filter((q) => !q.familyFriendly);

  assert.ok(T5I_QUESTIONS.length >= 500, `Expected >= 500 questions, got ${T5I_QUESTIONS.length}`);
  assert.equal(verified.length, 113, `Expected 113 verified_protoqa questions, got ${verified.length}`);
  assert.equal(verified.length, T5I_PROTOQA_QUESTIONS.length);
  assert.ok(editorial.length >= 387, `Expected >= 387 editorial questions, got ${editorial.length}`);
  assert.ok(family.length >= 500, `Expected >= 500 family-friendly questions, got ${family.length}`);
  assert.ok(mature.length >= 1, 'Expected at least 1 non-family-friendly question to validate filter');

  const seenQIds = new Set<string>();
  const seenSourceIds = new Set<string>();
  for (const q of T5I_QUESTIONS) {
    assert.ok(!seenQIds.has(q.id), `Duplicate question ID: ${q.id}`);
    seenQIds.add(q.id);
    assert.ok(!seenSourceIds.has(q.sourceId), `Duplicate sourceId: ${q.sourceId}`);
    seenSourceIds.add(q.sourceId);
    assert.equal(q.answers.length, 10, `Expected exactly 10 answers on ${q.id}, got ${q.answers.length}`);

    if (q.verificationStatus === 'verified_protoqa') {
      assert.equal(q.license, 'CC BY 4.0', `Missing CC BY 4.0 license on ${q.id}`);
      assert.ok(q.sourceUrl.includes('protoqa-data'), `Bad sourceUrl on ${q.id}`);
      const sumCount = q.answers
        .filter((a) => !a.isEstimatedSupplement)
        .reduce((acc, a) => acc + a.originalCount, 0);
      assert.equal(sumCount, q.totalResponses, `totalResponses mismatch on ${q.id}`);
    } else {
      assert.equal(q.totalResponses, 0, `Editorial ${q.id} must not fabricate totalResponses`);
    }

    const seenAIds = new Set<string>();
    for (let i = 0; i < q.answers.length; i++) {
      const a = q.answers[i];
      assert.ok(!seenAIds.has(a.id), `Duplicate answer ID: ${a.id}`);
      seenAIds.add(a.id);
      assert.equal(a.rank, i + 1, `Invalid rank on ${a.id}`);
      if (q.verificationStatus === 'verified_protoqa' && !a.isEstimatedSupplement) {
        assert.ok(a.originalCount > 0, `Non-positive count on ${a.id}`);
        const expectedPts = Math.max(1, Math.round((a.originalCount / q.totalResponses) * 100));
        assert.equal(a.points, expectedPts, `Points formula mismatch on ${a.id}`);
        if (i > 0 && !q.answers[i - 1].isEstimatedSupplement) {
          assert.ok(
            q.answers[i - 1].originalCount >= a.originalCount,
            `Answers not sorted descending on ${q.id}`
          );
        }
      } else {
        assert.equal(a.originalCount, 0, `Estimated ${a.id} must not fabricate originalCount`);
        assert.equal(a.percentage, 0, `Estimated ${a.id} must not fabricate percentage`);
        if (i > 0) {
          assert.ok(q.answers[i - 1].points >= a.points, `Points not sorted descending on ${q.id}`);
        }
      }
    }
  }
  console.log(`✅ [1/6] Bank integrity passed (${T5I_QUESTIONS.length} total: ${verified.length} ProtoQA + ${editorial.length} editorial, all strictly 10 answers)`);
}

function testSpanishMatcher() {
  const qWet = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q635')!; // computer, mobile phone, paper...
  const qGlasses = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q2231')!; // limpiarlas, dormir...
  const qBus = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q3567')!; // movil, bolso, mochila...
  const qMicrowave = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q7600')!; // palomitas...
  const qFridge = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q5258')!; // leche, yogur, nevera/luz...

  // Regional synonyms -> same canonical ID
  const m1 = matchSpanishAnswer('ordenador', qWet);
  const m2 = matchSpanishAnswer('COMPUTADORA', qWet);
  const m3 = matchSpanishAnswer('el pc', qWet);
  const m4 = matchSpanishAnswer('una laptop', qWet);
  assert.ok(m1.matched && m2.matched && m3.matched && m4.matched);
  assert.equal(m1.canonicalId, m2.canonicalId);
  assert.equal(m1.canonicalId, m3.canonicalId);
  assert.equal(m1.canonicalId, m4.canonicalId);

  // Mobile variants + accents + typo
  const p1 = matchSpanishAnswer('móvil', qBus);
  const p2 = matchSpanishAnswer('CELULAR', qBus);
  const p3 = matchSpanishAnswer('telefono movil', qBus);
  const p4 = matchSpanishAnswer('moivl', qBus); // transposition typo
  assert.ok(p1.matched && p2.matched && p3.matched && p4.matched);
  assert.equal(p1.canonicalId, p2.canonicalId);
  assert.equal(p1.canonicalId, p3.canonicalId);
  assert.equal(p1.canonicalId, p4.canonicalId);
  assert.equal(p4.matchedByTypo, true);

  // Popcorn Spain/LatAm variants
  for (const variant of ['palomitas', 'pochoclo', 'cotufas', 'cabritas', 'canguil']) {
    const mv = matchSpanishAnswer(variant, qMicrowave);
    assert.ok(mv.matched, `Expected ${variant} to match popcorn`);
  }

  // Regional synonym for gafas inside label/synonym
  const g1 = matchSpanishAnswer('limpiar los lentes', qGlasses);
  const g2 = matchSpanishAnswer('limpiar anteojos', qGlasses);
  const g3 = matchSpanishAnswer('limpiar las gafas', qGlasses);
  assert.ok(g1.matched && g2.matched && g3.matched);
  assert.equal(g1.canonicalId, g2.canonicalId);
  assert.equal(g1.canonicalId, g3.canonicalId);

  // Spelling variants + fridge synonym
  assert.ok(matchSpanishAnswer('yoghurt', qFridge).matched);
  assert.ok(matchSpanishAnswer('heladera', qFridge).matched);
  assert.ok(matchSpanishAnswer('refrigerador', qFridge).matched);

  // Conservative typo tolerance: must NOT match unrelated/garbage/short words
  assert.equal(matchSpanishAnswer('xyzzy', qWet).matched, false);
  assert.equal(matchSpanishAnswer('sol', qWet).matched, false);
  assert.equal(matchSpanishAnswer('mar', qBus).matched, false);
  assert.equal(matchSpanishAnswer('dinosaurio', qFridge).matched, false);

  // Typo on long word
  const typoComp = matchSpanishAnswer('conputadora', qWet);
  assert.ok(typoComp.matched && typoComp.matchedByTypo, 'Expected conputadora to fuzzy match computer');

  console.log('✅ [2/6] Spanish matcher pipeline passed');
}

function testEngineIndividualAndTeamModes() {
  const qWet = T5I_QUESTIONS.find((q) => q.sourceId === 'train_q635')!;
  const paper = qWet.answers.find((a) => a.originalLabelEn === 'paper')!;
  const computer = qWet.answers.find((a) => a.originalLabelEn === 'computer')!;
  const clothes = qWet.answers.find((a) => a.originalLabelEn === 'clothes')!;
  const book = qWet.answers.find((a) => a.originalLabelEn === 'book')!;

  // 1) Individual mode with 4 players: exact/synonym duplicate, typo duplicate, valid unique, invalid
  const p1 = makePlayer('p1', 'Ana');
  const p2 = makePlayer('p2', 'Luis');
  const p3 = makePlayer('p3', 'Marta');
  const p4 = makePlayer('p4', 'Pepe');
  const reveal = resolveT5iRound({
    roundNumber: 1,
    question: qWet,
    players: [p1, p2, p3, p4],
    teams: [],
    rawSubmissions: new Map([
      ['p1', 'ordenador'],
      ['p2', 'conputadora'], // typo collision with ordenador!
      ['p3', 'ropa'],
      ['p4', 'elefante volador'],
    ]),
  });

  const s1 = reveal.submissions.find((s) => s.playerId === 'p1')!;
  const s2 = reveal.submissions.find((s) => s.playerId === 'p2')!;
  const s3 = reveal.submissions.find((s) => s.playerId === 'p3')!;
  const s4 = reveal.submissions.find((s) => s.playerId === 'p4')!;
  assert.equal(s1.outcome, 'DUPLICATE');
  assert.equal(s1.pointsAwarded, 0);
  assert.equal(s2.outcome, 'DUPLICATE');
  assert.equal(s2.pointsAwarded, 0);
  assert.equal(s3.outcome, 'VALID_UNIQUE');
  assert.equal(s3.pointsAwarded, clothes.points);
  assert.equal(s3.isRoundBest, true);
  assert.equal(s4.outcome, 'OUTSIDE_RANKING');
  assert.equal(s4.pointsAwarded, 0);

  // 2) Team mode with unequal team sizes (2 vs 1) + teammate collision cancellation!
  const teams = createDefaultT5iTeams(2);
  const t1 = teams[0];
  const t2 = teams[1];
  const tp1 = makePlayer('tp1', 'Sofia', t1.id);
  const tp2 = makePlayer('tp2', 'Diego', t1.id);
  const tp3 = makePlayer('tp3', 'Elena', t2.id);

  const teamReveal = resolveT5iRound({
    roundNumber: 1,
    question: qWet,
    players: [tp1, tp2, tp3],
    teams,
    rawSubmissions: new Map([
      ['tp1', 'papel'],
      ['tp2', 'hojas'], // same canonical answer as teammate tp1!
      ['tp3', 'libro'],
    ]),
  });

  assert.equal(teamReveal.submissions.find((s) => s.playerId === 'tp1')!.outcome, 'DUPLICATE');
  assert.equal(teamReveal.submissions.find((s) => s.playerId === 'tp1')!.teammateCollision, true);
  assert.equal(teamReveal.submissions.find((s) => s.playerId === 'tp2')!.outcome, 'DUPLICATE');
  assert.equal(teamReveal.submissions.find((s) => s.playerId === 'tp2')!.teammateCollision, true);
  assert.equal(teamReveal.teamRoundPoints[t1.id], 0);
  assert.equal(teamReveal.teamRoundPoints[t2.id], book.points);
  assert.equal(paper.rank, 1);

  const pMap = new Map([
    [tp1.id, tp1],
    [tp2.id, tp2],
    [tp3.id, tp3],
  ]);
  applyRoundRevealToScores(teamReveal, pMap, teams);
  const winners = computeT5iWinners([tp1, tp2, tp3], teams, 'TEAM');
  assert.deepEqual(winners.winningTeamIds, [t2.id]);
  assert.equal(winners.isTie, false);

  // 3) 10-player capacity validation
  const tenPlayers = Array.from({ length: 10 }, (_, i) => makePlayer(`x${i}`, `J${i}`));
  assert.equal(validateCanStartT5iMatch(T5I_DEFAULT_CONFIG, tenPlayers, []).ok, true);
  const elevenPlayers = [...tenPlayers, makePlayer('x10', 'J10')];
  assert.equal(validateCanStartT5iMatch(T5I_DEFAULT_CONFIG, elevenPlayers, []).ok, false);

  // 4) Non-repetition & graceful exhaustion
  const techEligible = getEligibleT5iQuestions({
    selectedCategories: ['tecnologia'],
    familyFriendlyOnly: true,
  });
  let bag = createShuffledQuestionBag(techEligible);
  const used = new Set<string>();
  for (let i = 0; i < techEligible.length; i++) {
    const draw = drawNextQuestion({ bag, usedQuestionIds: used, eligibleQuestions: techEligible });
    assert.equal(draw.exhausted, false);
    assert.ok(draw.question && !used.has(draw.question.id));
    used.add(draw.question!.id);
    bag = draw.remainingBag;
  }
  const exhausted = drawNextQuestion({ bag, usedQuestionIds: used, eligibleQuestions: techEligible });
  assert.equal(exhausted.exhausted, true);
  assert.equal(exhausted.question, null);
  assert.ok(computer.points > 0);

  console.log('✅ [3/6] Engine rules (individual, 10-player, unequal teams, teammate cancellation, exhaustion) passed');
}

class TestWsClient {
  public ws: WebSocket;
  public lastState: T5iRoomState | null = null;
  public rawMessages: T5iServerMessage[] = [];
  private waiters: Array<() => void> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as T5iServerMessage;
      this.rawMessages.push(msg);
      if (msg.type === 'ROOM_STATE') {
        this.lastState = msg.state;
      }
      const ws = [...this.waiters];
      this.waiters = [];
      for (const fn of ws) fn();
    });
  }

  async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((res, rej) => {
      this.ws.once('open', () => res());
      this.ws.once('error', rej);
    });
  }

  send(msg: Record<string, unknown>) {
    this.ws.send(JSON.stringify(msg));
  }

  async waitFor(predicate: (msg: T5iServerMessage) => boolean, timeoutMs = 4000): Promise<T5iServerMessage> {
    let checked = 0;
    const deadline = Date.now() + timeoutMs;
    while (true) {
      while (checked < this.rawMessages.length) {
        const msg = this.rawMessages[checked++];
        if (predicate(msg)) return msg;
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        throw new Error(
          `WS wait timeout | lastPhase=${this.lastState?.phase} | players=${this.lastState?.players.length} | msgs=${this.rawMessages.map((x) => x.type).join(',')}`
        );
      }
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => {
          reject(
            new Error(
              `WS wait timeout | lastPhase=${this.lastState?.phase} | players=${this.lastState?.players.length} | msgs=${this.rawMessages.map((x) => x.type).join(',')}`
            )
          );
        }, remaining);
        this.waiters.push(() => {
          clearTimeout(t);
          resolve();
        });
      });
    }
  }

  async waitForState(predicate: (s: T5iRoomState) => boolean, timeoutMs = 4000): Promise<T5iRoomState> {
    if (this.lastState && predicate(this.lastState)) return this.lastState;
    const msg = await this.waitFor(
      (m) => m.type === 'ROOM_STATE' && predicate(m.state),
      timeoutMs
    );
    return (msg as { type: 'ROOM_STATE'; state: T5iRoomState }).state;
  }

  close() {
    this.ws.close();
  }
}

async function createTestServer() {
  const srv = new Top5ImposibleServer();
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    srv.wss.handleUpgrade(req, socket, head, (ws) => {
      srv.wss.emit('connection', ws, req);
    });
  });
  await new Promise<void>((res) => httpServer.listen(0, '127.0.0.1', () => res()));
  const addr = httpServer.address() as { port: number };
  return {
    srv,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws/top-5-imposible`,
    close: () => new Promise<void>((res) => httpServer.close(() => res())),
  };
}

async function testWebSocketMultiModeAndSecurity() {
  const { srv, wsUrl, close } = await createTestServer();
  const clients: TestWsClient[] = [];
  try {
    const room = srv.createRoomDirect(
      { id: 'h1', name: 'Host', avatar: '🧠', color: '#06b6d4' },
      { gameMode: 'INDIVIDUAL', deviceMode: 'MULTI', totalRounds: 2, answerTimerSeconds: 20 }
    );

    const host = new TestWsClient(wsUrl);
    const p2 = new TestWsClient(wsUrl);
    const p3 = new TestWsClient(wsUrl);
    clients.push(host, p2, p3);
    await Promise.all(clients.map((c) => c.open()));

    host.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'h1', name: 'Host', avatar: '🧠', color: '#06b6d4' } });
    p2.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'p2', name: 'Ana', avatar: '🦊', color: '#fb7185' } });
    p3.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'p3', name: 'Carlos', avatar: '🐼', color: '#34d399' } });

    await host.waitForState((s) => s.players.length === 3);

    host.send({ type: 'START_GAME', requestId: 'start_1' });
    const roundStateHost = await host.waitForState((s) => s.phase === 'QUESTION_ACTIVE');
    const roundStateP2 = await p2.waitForState((s) => s.phase === 'QUESTION_ACTIVE');
    const roundId = roundStateHost.activeRound!.roundId;
    const question = T5I_QUESTIONS.find((q) => q.id === roundStateHost.activeRound!.questionId)!;

    // SECURITY CHECK: Before reveal, no ranked answers or canonical IDs in payload
    const rawHostPayload = JSON.stringify(roundStateHost);
    assert.ok(!rawHostPayload.includes(question.answers[0].id), 'Canonical answer ID leaked before reveal!');
    assert.equal(roundStateHost.lastReveal, null);

    // Host submits rank 1 answer; p2 must NOT see host's text!
    host.send({ type: 'SUBMIT_ANSWER', roundId, text: question.answers[0].label, requestId: 'sub_h1' });
    const afterHostSubP2 = await p2.waitForState(
      (s) => s.activeRound?.submittedPlayerIds.includes('h1') ?? false
    );
    assert.ok(
      !JSON.stringify(afterHostSubP2).includes(question.answers[0].label),
      'Other player submission text leaked before reveal!'
    );

    // Locking check: Host cannot overwrite their answer
    host.send({ type: 'SUBMIT_ANSWER', roundId, text: question.answers[1].label, requestId: 'sub_h1_edit' });
    const ackReject = await host.waitFor((m) => m.type === 'ANSWER_ACK' && m.requestId === 'sub_h1_edit');
    assert.equal((ackReject as any).accepted, false);

    // Reconnect mid-round preserves locked submission
    host.close();
    const hostReconnected = new TestWsClient(wsUrl);
    clients.push(hostReconnected);
    await hostReconnected.open();
    hostReconnected.send({ type: 'RECONNECT', code: room.code, playerId: 'h1' });
    const reconState = await hostReconnected.waitForState((s) => s.phase === 'QUESTION_ACTIVE');
    assert.equal(reconState.activeRound?.mySubmissionLocked, true);
    assert.equal(reconState.activeRound?.mySubmittedText, question.answers[0].label);

    // p2 collides with host using synonym or same label; p3 picks rank 2 uniquely
    const collideSyn = question.answers[0].synonyms[question.answers[0].synonyms.length - 1];
    p2.send({ type: 'SUBMIT_ANSWER', roundId, text: collideSyn, requestId: 'sub_p2' });
    p3.send({ type: 'SUBMIT_ANSWER', roundId, text: question.answers[1].label, requestId: 'sub_p3' });

    const revealState = await hostReconnected.waitForState((s) => s.phase === 'ROUND_REVEAL');
    const rev = revealState.lastReveal!;
    assert.equal(rev.submissions.find((s) => s.playerId === 'h1')!.pointsAwarded, 0);
    assert.equal(rev.submissions.find((s) => s.playerId === 'p2')!.pointsAwarded, 0);
    assert.equal(rev.submissions.find((s) => s.playerId === 'p3')!.outcome, 'VALID_UNIQUE');
    assert.equal(rev.submissions.find((s) => s.playerId === 'p3')!.isRoundBest, true);
    assert.equal(
      revealState.players.find((p) => p.id === 'p3')!.score,
      question.answers[1].points
    );

    // Host skip animation & rematch flow
    hostReconnected.send({ type: 'SKIP_REVEAL_ANIMATION', roundId, requestId: 'skip_1' });
    const skipped = await hostReconnected.waitForState((s) => Boolean(s.lastReveal?.animationSkipped));
    assert.equal(skipped.lastReveal?.animationSkipped, true);

    hostReconnected.send({ type: 'PLAY_AGAIN', requestId: 'rematch_1' });
    const rematch = await hostReconnected.waitForState(
      (s) => s.phase === 'QUESTION_ACTIVE' && s.currentRound === 1 && s.activeRound?.roundId !== roundId
    );
    assert.equal(rematch.players.find((p) => p.id === 'p3')!.score, 0, 'Rematch must reset scores');

    console.log('✅ [4/6] WebSocket MULTI mode (privacy, locking, reconnect, synonym collision, skip, rematch) passed');
  } finally {
    clients.forEach((c) => c.close());
    await close();
  }
}

async function testWebSocketSharedDeviceMode() {
  const { srv, wsUrl, close } = await createTestServer();
  const host = new TestWsClient(wsUrl);
  try {
    const room = srv.createRoomDirect(
      { id: 'sh1', name: 'HostLocal', avatar: '🧠', color: '#06b6d4' },
      { gameMode: 'INDIVIDUAL', deviceMode: 'SHARED', totalRounds: 2, answerTimerSeconds: 20 }
    );
    await host.open();
    host.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'sh1', name: 'HostLocal', avatar: '🧠', color: '#06b6d4' } });
    host.send({ type: 'ADD_MANUAL_PLAYER', name: 'Lucas', requestId: 'add_1' });
    host.send({ type: 'ADD_MANUAL_PLAYER', name: 'Eva', requestId: 'add_2' });
    await host.waitForState((s) => s.players.length === 3);

    host.send({ type: 'START_GAME', requestId: 'sh_start' });
    let state = await host.waitForState((s) => s.phase === 'SHARED_HANDOFF');
    // Prompt MUST be hidden during handoff
    assert.equal(state.activeRound?.prompt, '');
    const rId = state.activeRound!.roundId;
    const q = T5I_QUESTIONS.find((item) => item.id === state.activeRound!.questionId)!;

    // Sequential turns for all 3 players
    for (let idx = 0; idx < 3; idx++) {
      const turnPlayer = state.activeRound!.sharedActivePlayerId!;
      host.send({ type: 'BEGIN_SHARED_TURN', roundId: rId, playerId: turnPlayer, requestId: `beg_${idx}` });
      state = await host.waitForState(
        (s) => s.phase === 'QUESTION_ACTIVE' && s.activeRound?.sharedTurnIndex === idx
      );
      assert.equal(state.activeRound?.prompt, q.prompt);

      host.send({
        type: 'SUBMIT_ANSWER',
        roundId: rId,
        forPlayerId: turnPlayer,
        text: q.answers[idx].label,
        requestId: `sh_sub_${idx}`,
      });

      if (idx < 2) {
        state = await host.waitForState(
          (s) => s.phase === 'SHARED_HANDOFF' && s.activeRound?.sharedTurnIndex === idx + 1
        );
        assert.equal(state.activeRound?.prompt, '');
      } else {
        state = await host.waitForState((s) => s.phase === 'ROUND_REVEAL');
      }
    }

    assert.equal(state.lastReveal?.submissions.filter((s) => s.outcome === 'VALID_UNIQUE').length, 3);
    console.log('✅ [5/6] WebSocket SHARED pass-and-play mode passed');
  } finally {
    host.close();
    await close();
  }
}

async function testWebSocketExhaustion() {
  const { srv, wsUrl, close } = await createTestServer();
  const h = new TestWsClient(wsUrl);
  const p = new TestWsClient(wsUrl);
  try {
    // Request 15 rounds in `tecnologia` and verify 0 repeats across all rounds;
    // direct engine exhaustion test already verifies graceful stop when pool empties.
    const techEligible = getEligibleT5iQuestions({
      selectedCategories: ['tecnologia'],
      familyFriendlyOnly: true,
    });
    const roundsToPlay = Math.min(15, techEligible.length);
    const room = srv.createRoomDirect(
      { id: 'ex1', name: 'H', avatar: '🧠', color: '#06b6d4' },
      {
        gameMode: 'INDIVIDUAL',
        deviceMode: 'MULTI',
        totalRounds: roundsToPlay,
        selectedCategories: ['tecnologia'],
        answerTimerSeconds: 20,
      }
    );
    await Promise.all([h.open(), p.open()]);
    h.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'ex1', name: 'H', avatar: '🧠', color: '#06b6d4' } });
    p.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'ex2', name: 'P', avatar: '⚡', color: '#34d399' } });
    await h.waitForState((s) => s.players.length === 2);

    const seenQuestionIds = new Set<string>();
    h.send({ type: 'START_GAME', requestId: 'ex_start' });

    for (let round = 1; round <= roundsToPlay; round++) {
      const st = await h.waitForState((s) => s.phase === 'QUESTION_ACTIVE' && s.currentRound === round);
      const qid = st.activeRound!.questionId;
      assert.ok(!seenQuestionIds.has(qid), `Question repeated in round ${round}: ${qid}`);
      seenQuestionIds.add(qid);
      const rId = st.activeRound!.roundId;
      h.send({ type: 'SUBMIT_ANSWER', roundId: rId, text: 'algo', requestId: `ex_h_${round}` });
      p.send({ type: 'SUBMIT_ANSWER', roundId: rId, text: 'otro', requestId: `ex_p_${round}` });
      await h.waitForState((s) => s.phase === 'ROUND_REVEAL' && s.currentRound === round);
      h.send({ type: 'NEXT_ROUND', requestId: `ex_next_${round}` });
    }

    const finalState = await h.waitForState((s) => s.phase === 'FINAL_RESULTS');
    assert.equal(finalState.finalStandings?.totalRoundsPlayed, roundsToPlay);
    assert.equal(seenQuestionIds.size, roundsToPlay);

    console.log(`✅ [6/6] WebSocket non-repetition passed (${roundsToPlay} rounds in tecnologia, 0 repeats, ${techEligible.length} available)`);
  } finally {
    h.close();
    p.close();
    await close();
  }
}

function testFalseDuplicateRegressions() {
  assert.equal(T5I_GAME_NAME, 'La Respuesta Popular', 'Visible game name must be La Respuesta Popular');

  const q235 = T5I_QUESTIONS.find((q) => q.id === 't5i_train_q235');
  assert.ok(q235, 'Expected t5i_train_q235 to exist');
  const mAbrigo = matchSpanishAnswer('abrigo', q235);
  const mBufanda = matchSpanishAnswer('bufanda', q235);
  assert.ok(
    !(mAbrigo.matched && mBufanda.matched && mAbrigo.answer?.id === mBufanda.answer?.id),
    'bufanda and abrigo must NEVER be treated as duplicate answers!'
  );
  const mGuantes = matchSpanishAnswer('guantes', q235);
  const mGorro = matchSpanishAnswer('gorro', q235);
  assert.ok(
    !(mGuantes.matched && mGorro.matched && mGuantes.answer?.id === mGorro.answer?.id),
    'guantes and gorro must NEVER be treated as duplicate answers!'
  );
  const mJersey = matchSpanishAnswer('jersey', q235);
  const mSudadera = matchSpanishAnswer('sudadera', q235);
  assert.ok(
    !(mJersey.matched && mSudadera.matched && mJersey.answer?.id === mSudadera.answer?.id),
    'jersey and sudadera must NEVER be treated as duplicate answers!'
  );

  const q3567 = T5I_QUESTIONS.find((q) => q.id === 't5i_train_q3567');
  assert.ok(q3567, 'Expected t5i_train_q3567 to exist');
  const cChaqueta = matchSpanishAnswer('chaqueta', q3567);
  const cAbrigo = matchSpanishAnswer('abrigo', q3567);
  const cSudadera = matchSpanishAnswer('sudadera', q3567);
  assert.ok(
    !(cChaqueta.matched && cAbrigo.matched && cChaqueta.answer?.id === cAbrigo.answer?.id),
    'chaqueta and abrigo must NOT collide in t5i_train_q3567!'
  );
  assert.ok(
    !(cChaqueta.matched && cSudadera.matched && cChaqueta.answer?.id === cSudadera.answer?.id),
    'chaqueta and sudadera must NOT collide in t5i_train_q3567!'
  );

  const q7927 = T5I_QUESTIONS.find((q) => q.id === 't5i_train_q7927');
  if (q7927) {
    const mTv = matchSpanishAnswer('televisión', q7927);
    const mWifi = matchSpanishAnswer('wifi', q7927);
    const mWhatsapp = matchSpanishAnswer('whatsapp', q7927);
    assert.ok(!(mTv.matched && mWifi.matched && mTv.answer?.id === mWifi.answer?.id), 'wifi must not collide with televisión');
    assert.ok(!(mTv.matched && mWhatsapp.matched && mTv.answer?.id === mWhatsapp.answer?.id), 'whatsapp must not collide with televisión');
  }

  // Round-level check: bufanda & abrigo submitted by 2 players must NOT cancel each other
  const res = resolveT5iRound({
    roundNumber: 1,
    question: q235,
    players: [makePlayer('a', 'Ana'), makePlayer('b', 'Luis')],
    teams: [],
    rawSubmissions: new Map([
      ['a', 'abrigo'],
      ['b', 'bufanda'],
    ]),
  });
  const subA = res.submissions.find((s) => s.playerId === 'a')!;
  const subB = res.submissions.find((s) => s.playerId === 'b')!;
  assert.notEqual(subA.outcome, 'DUPLICATE_COLLISION', 'abrigo must not be flagged as duplicate of bufanda');
  assert.notEqual(subB.outcome, 'DUPLICATE_COLLISION', 'bufanda must not be flagged as duplicate of abrigo');

  // Regressions on p11_032 (ironing) and p11_080 (sunlight)
  const qIron = T5I_QUESTIONS.find((q) => q.sourceId === 'ed_p11_032');
  assert.ok(qIron, 'Expected ed_p11_032');
  assert.equal(matchSpanishAnswer('quemarte', qIron).answer?.label, 'Quemarte');
  assert.equal(matchSpanishAnswer('quemar la ropa', qIron).answer?.label, 'Quemar la ropa');
  assert.equal(matchSpanishAnswer('la ropa se arruga más', qIron).answer?.label, 'La ropa se arruga');
  assert.equal(matchSpanishAnswer('la ropa se rompe', qIron).answer?.label, 'La ropa se rompe');

  const qSun = T5I_QUESTIONS.find((q) => q.sourceId === 'ed_p11_080');
  assert.ok(qSun, 'Expected ed_p11_080');
  assert.equal(matchSpanishAnswer('bajar la persiana', qSun).answer?.label, 'Bajar la persiana');
  assert.equal(matchSpanishAnswer('cerrar las cortinas', qSun).answer?.label, 'Echar las cortinas');
  assert.equal(matchSpanishAnswer('correr las cortinas', qSun).answer?.label, 'Echar las cortinas');

  console.log('✅ [7/7] False-duplicate regressions (bufanda/abrigo, guantes/gorro, chaqueta/sudadera, wifi/whatsapp, p11_032/p11_080, rename) passed');
}

async function runAll() {
  testBankIntegrity();
  testSpanishMatcher();
  testEngineIndividualAndTeamModes();
  await testWebSocketMultiModeAndSecurity();
  await testWebSocketSharedDeviceMode();
  await testWebSocketExhaustion();
  testFalseDuplicateRegressions();
  console.log('\n🎉 ALL LA RESPUESTA POPULAR TESTS PASSED!');
}

runAll().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
