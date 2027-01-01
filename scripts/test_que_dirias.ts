/**
 * End-to-end test suite for ¿QUÉ DIRÍAS? (selector balance + WebSocket multiplayer/solo).
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { QD_ALL_QUESTIONS } from '../src/data/queDirias/index';
import { selectQdMatchQuestions } from '../src/data/queDirias/selector';
import { QueDiriasServer } from '../server/queDiriasGameServer';
import { QD_BASE_POINTS, QD_DEFAULT_CONFIG, QD_MAX_SPEED_BONUS, type QdRoomState, type QdServerMessage } from '../src/types/queDirias';

interface TestClient {
  ws: WebSocket;
  states: QdRoomState[];
  errors: Array<{ code: string; message: string }>;
  token?: string;
  latest: () => QdRoomState | undefined;
  send: (msg: any) => void;
  waitFor: (pred: (s: QdRoomState) => boolean, timeoutMs?: number) => Promise<QdRoomState>;
  waitForError: (code: string, timeoutMs?: number) => Promise<{ code: string; message: string }>;
  close: () => void;
}

function connectClient(port: number): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/que-dirias`);
    const states: QdRoomState[] = [];
    const errors: Array<{ code: string; message: string }> = [];
    const waiters: Array<() => void> = [];
    const errWaiters: Array<() => void> = [];

    const client: TestClient = {
      ws,
      states,
      errors,
      latest: () => states[states.length - 1],
      send: (msg: any) => ws.send(JSON.stringify(msg)),
      waitFor: (pred, timeoutMs = 7000) =>
        new Promise((res, rej) => {
          const hit = [...states].reverse().find(pred);
          if (hit) return res(hit);
          const timer = setTimeout(() => rej(new Error(`Timeout waiting for state condition (last=${states.at(-1)?.phase})`)), timeoutMs);
          waiters.push(() => {
            const match = states.at(-1);
            if (match && pred(match)) {
              clearTimeout(timer);
              res(match);
            }
          });
        }),
      waitForError: (code, timeoutMs = 4000) =>
        new Promise((res, rej) => {
          const hit = errors.find((e) => e.code === code);
          if (hit) return res(hit);
          const timer = setTimeout(() => rej(new Error(`Timeout waiting for error ${code}`)), timeoutMs);
          errWaiters.push(() => {
            const match = errors.find((e) => e.code === code);
            if (match) {
              clearTimeout(timer);
              res(match);
            }
          });
        }),
      close: () => ws.close(),
    };

    ws.on('open', () => resolve(client));
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw)) as QdServerMessage;
      if (msg.type === 'STATE_SYNC') {
        if (msg.reconnectToken) client.token = msg.reconnectToken;
        states.push(msg.state);
        for (const fn of [...waiters]) fn();
      } else if (msg.type === 'ERROR') {
        errors.push({ code: msg.code, message: msg.message });
        for (const fn of [...errWaiters]) fn();
      }
    });
  });
}

async function runSelectorTests() {
  const deck = selectQdMatchQuestions(QD_ALL_QUESTIONS, {
    ...QD_DEFAULT_CONFIG,
    totalQuestions: 20,
    difficulty: 'mixed',
    questionType: 'mixed',
  });
  assert.equal(deck.length, 20);
  const ids = new Set(deck.map((q) => q.id));
  assert.equal(ids.size, 20, 'Match deck must have zero duplicate questions');

  const ynCount = deck.filter((q) => q.type === 'yes_no').length;
  const hlCount = deck.filter((q) => q.type === 'higher_lower').length;
  assert.ok(Math.abs(ynCount - hlCount) <= 2, `Mixed type should be balanced, got yn=${ynCount}, hl=${hlCount}`);

  const ynAns0 = deck.filter((q) => q.type === 'yes_no' && q.correctAnswer === 0).length;
  const ynAns1 = deck.filter((q) => q.type === 'yes_no' && q.correctAnswer === 1).length;
  assert.ok(Math.abs(ynAns0 - ynAns1) <= 2, `SÍ/NO answers should be balanced, got 0=${ynAns0}, 1=${ynAns1}`);

  // Freshness test
  const deck2 = selectQdMatchQuestions(
    QD_ALL_QUESTIONS,
    { ...QD_DEFAULT_CONFIG, totalQuestions: 20, difficulty: 'mixed', questionType: 'mixed' },
    deck.map((q) => q.id)
  );
  const overlap = deck2.filter((q) => ids.has(q.id)).length;
  assert.equal(overlap, 0, 'Second match should avoid recently played IDs completely');

  // Strict type filter
  const onlyHL = selectQdMatchQuestions(QD_ALL_QUESTIONS, {
    ...QD_DEFAULT_CONFIG,
    totalQuestions: 15,
    difficulty: 'easy',
    questionType: 'higher_lower',
  });
  assert.equal(onlyHL.length, 15);
  assert.ok(onlyHL.every((q) => q.type === 'higher_lower' && q.difficulty === 'easy'));

  console.log(`Selector tests passed (mixed 20: yn=${ynCount}, hl=${hlCount}, SÍ=${ynAns0}/NO=${ynAns1}, overlap=${overlap})`);
}

async function main() {
  await runSelectorTests();

  // Deterministic 3-question bank for predictable scoring / tie / leak assertions
  const miniBank = [
    {
      id: 't1',
      question: '¿Test uno sí?',
      type: 'yes_no' as const,
      correctAnswer: 0 as const,
      explanation: 'Explicación 1',
      category: 'science' as const,
      difficulty: 'normal' as const,
      verifiedBasis: 'Test',
    },
    {
      id: 't2',
      question: 'Test dos mayor o menor',
      type: 'higher_lower' as const,
      correctAnswer: 1 as const,
      explanation: 'Explicación 2',
      category: 'geography' as const,
      difficulty: 'normal' as const,
      verifiedBasis: 'Test',
    },
    {
      id: 't3',
      question: '¿Test tres no?',
      type: 'yes_no' as const,
      correctAnswer: 1 as const,
      explanation: 'Explicación 3',
      category: 'space' as const,
      difficulty: 'normal' as const,
      verifiedBasis: 'Test',
    },
  ];

  const server = http.createServer();
  const qdServer = new QueDiriasServer({ questions: miniBank, persistRecent: false });
  server.on('upgrade', (req, socket, head) => {
    qdServer.wss.handleUpgrade(req, socket, head, (ws) => qdServer.wss.emit('connection', ws, req));
  });
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', res));
  const port = (server.address() as any).port;

  try {
    // 1. SOLO MATCH + NO ANSWER LEAKAGE
    const soloRoom = qdServer.createRoomDirect({ id: 'solo1', name: 'Ana' }, { totalQuestions: 2, timePerQuestionSec: 5 });
    const cSolo = await connectClient(port);
    cSolo.send({ type: 'JOIN_ROOM', code: soloRoom.code, player: { id: 'solo1', name: 'Ana' } });
    const lobby = await cSolo.waitFor((s) => s.phase === 'LOBBY' && s.players.length === 1);
    assert.equal(lobby.canStart, true, 'Solo player must be able to start immediately');
    assert.equal(lobby.players.length, 1, 'No fake opponents in solo');

    cSolo.send({ type: 'START_GAME', requestId: 's1' });
    const q1 = await cSolo.waitFor((s) => s.phase === 'QUESTION' && s.currentRound === 1);
    assert.ok(q1.currentQuestion, 'Current question present');
    assert.equal((q1.currentQuestion as any).correctAnswer, undefined, 'correctAnswer must NEVER leak during QUESTION');
    assert.equal((q1.currentQuestion as any).explanation, undefined, 'explanation must NEVER leak during QUESTION');

    // Submit correct answer -> instant reveal in solo
    const correct1 = miniBank.find((q) => q.id === q1.currentQuestion!.id)!.correctAnswer;
    cSolo.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: correct1 });
    const rev1 = await cSolo.waitFor((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 1);
    assert.equal(rev1.reveal!.playerResults['solo1'].isCorrect, true);
    assert.ok(rev1.reveal!.playerResults['solo1'].pointsAwarded >= QD_BASE_POINTS);
    assert.ok(rev1.reveal!.playerResults['solo1'].pointsAwarded <= QD_BASE_POINTS + QD_MAX_SPEED_BONUS);

    // Next -> Q2 -> timer expiry -> unanswered!
    cSolo.send({ type: 'NEXT_QUESTION', roundNumber: 1, requestId: 'n1' });
    await cSolo.waitFor((s) => s.phase === 'QUESTION' && s.currentRound === 2);
    const rev2 = await cSolo.waitFor((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 2, 7500);
    assert.deepEqual(rev2.reveal!.unansweredPlayerIds, ['solo1']);
    assert.equal(rev2.reveal!.playerResults['solo1'].pointsAwarded, 0);

    // Finish
    cSolo.send({ type: 'NEXT_QUESTION', roundNumber: 2, requestId: 'n2' });
    const fin = await cSolo.waitFor((s) => s.phase === 'FINISHED');
    assert.equal(fin.finalStandings!.stats.length, 1);
    assert.equal(fin.finalStandings!.stats[0].correctCount, 1);
    assert.equal(fin.finalStandings!.stats[0].unansweredCount, 1);
    assert.equal(fin.finalStandings!.stats[0].accuracyPercent, 50);
    cSolo.close();
    console.log('Solo E2E + timer expiry + zero-leak test passed!');

    // 2. MULTIPLAYER 3-PLAYER: host enforcement, duplicate guard, speed bonus, reconnect, restart
    const mpRoom = qdServer.createRoomDirect({ id: 'h1', name: 'Host' }, { totalQuestions: 2, timePerQuestionSec: 10 });
    const c1 = await connectClient(port);
    const c2 = await connectClient(port);
    const c3 = await connectClient(port);
    c1.send({ type: 'JOIN_ROOM', code: mpRoom.code, player: { id: 'h1', name: 'Host' } });
    c2.send({ type: 'JOIN_ROOM', code: mpRoom.code, player: { id: 'p2', name: 'Luis' } });
    c3.send({ type: 'JOIN_ROOM', code: mpRoom.code, player: { id: 'p3', name: 'Sara' } });
    await c1.waitFor((s) => s.players.length === 3);

    // Non-host cannot start
    c2.send({ type: 'START_GAME' });
    await c2.waitForError('NOT_HOST');

    c1.send({ type: 'START_GAME' });
    const mq1 = await c1.waitFor((s) => s.phase === 'QUESTION' && s.currentRound === 1);
    const mq1Ans = miniBank.find((q) => q.id === mq1.currentQuestion!.id)!.correctAnswer;
    const mq1Wrong: 0 | 1 = mq1Ans === 0 ? 1 : 0;

    // c1 answers fast (correct) + duplicate attempt (wrong) — first answer MUST stick
    c1.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: mq1Ans });
    c1.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: mq1Wrong });
    await c1.waitFor((s) => s.submittedCount === 1);

    // Reconnect c1 with token mid-question
    const savedToken = c1.token!;
    c1.close();
    const c1b = await connectClient(port);
    c1b.send({ type: 'JOIN_ROOM', code: mpRoom.code, player: { id: 'h1', name: 'Host' }, reconnectToken: savedToken });
    const synced = await c1b.waitFor((s) => s.phase === 'QUESTION' && s.mySubmittedChoice === mq1Ans);
    assert.equal(synced.mySubmittedChoice, mq1Ans, 'Reconnect must preserve locked choice');

    // Wait briefly so c2 gets lower speed bonus than c1
    await new Promise((r) => setTimeout(r, 250));
    c2.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: mq1Ans });
    c3.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: mq1Wrong });

    const mrev1 = await c1b.waitFor((s) => s.phase === 'REVEAL');
    assert.equal(mrev1.reveal!.playerResults['h1'].isCorrect, true, 'First valid submission must win over duplicate');
    assert.equal(mrev1.reveal!.playerResults['p3'].isCorrect, false);
    assert.ok(
      mrev1.reveal!.playerResults['h1'].pointsAwarded >= mrev1.reveal!.playerResults['p2'].pointsAwarded,
      'Faster player must earn >= speed bonus'
    );
    assert.equal(mrev1.reveal!.optionSelections[mq1Ans].length, 2);
    assert.deepEqual(mrev1.reveal!.optionSelections[mq1Wrong], ['p3']);

    // Restart match fresh
    c1b.send({ type: 'RESTART_MATCH', requestId: 'rst1' });
    const restarted = await c1b.waitFor(
      (s) =>
        s.stateVersion > mrev1.stateVersion &&
        s.phase === 'QUESTION' &&
        s.currentRound === 1 &&
        s.players.every((p) => p.score === 0)
    );
    assert.equal(restarted.submittedCount, 0);
    c1b.close();
    c2.close();
    c3.close();
    console.log('Multiplayer 3-player E2E + reconnect + duplicate guard + speed bonus test passed!');

    // 3. 10-PLAYER CAPACITY + 11TH REJECTED
    const fullRoom = qdServer.createRoomDirect({ id: 'u1', name: 'U1' });
    const tenClients: TestClient[] = [];
    for (let i = 1; i <= 10; i++) {
      const c = await connectClient(port);
      c.send({ type: 'JOIN_ROOM', code: fullRoom.code, player: { id: `u${i}`, name: `U${i}` } });
      tenClients.push(c);
    }
    await tenClients[0].waitFor((s) => s.players.length === 10);
    const c11 = await connectClient(port);
    c11.send({ type: 'JOIN_ROOM', code: fullRoom.code, player: { id: 'u11', name: 'U11' } });
    await c11.waitForError('ROOM_FULL');
    c11.close();
    tenClients.forEach((c) => c.close());
    console.log('10-player capacity + ROOM_FULL test passed!');

    console.log('ALL ¿QUÉ DIRÍAS? E2E TESTS PASSED!');
  } finally {
    qdServer.shutdown();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
