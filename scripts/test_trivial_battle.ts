import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { TrivialBattleServer } from '../server/trivialBattleGameServer';
import { TRIVIAL_ALL_QUESTIONS } from '../src/data/trivialBattle/index';
import { selectMatchQuestions } from '../src/data/trivialBattle/selector';
import {
  TRIVIAL_BASE_POINTS,
  TRIVIAL_DEFAULT_CONFIG,
  TRIVIAL_MAX_SPEED_BONUS,
  type TrivialClientMessage,
  type TrivialQuestion,
  type TrivialRoomState,
  type TrivialServerMessage,
} from '../src/types/trivialBattle';

interface TestClient {
  id: string;
  name: string;
  ws: WebSocket;
  token?: string;
  latestState: TrivialRoomState | null;
  messages: TrivialServerMessage[];
  errors: Array<{ code: string; message: string }>;
  send: (msg: TrivialClientMessage) => void;
  waitForState: (pred: (s: TrivialRoomState) => boolean, timeoutMs?: number) => Promise<TrivialRoomState>;
  waitForError: (code: string, timeoutMs?: number) => Promise<{ code: string; message: string }>;
  close: () => Promise<void>;
}

function connectClient(url: string, id: string, name: string): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages: TrivialServerMessage[] = [];
    const errors: Array<{ code: string; message: string }> = [];
    let latestState: TrivialRoomState | null = null;
    const listeners = new Set<() => void>();

    const notify = () => {
      for (const fn of Array.from(listeners)) fn();
    };

    const client: TestClient = {
      id,
      name,
      ws,
      get latestState() {
        return latestState;
      },
      messages,
      errors,
      send: (msg) => ws.send(JSON.stringify(msg)),
      waitForState: (pred, timeoutMs = 6000) =>
        new Promise((res, rej) => {
          if (latestState && pred(latestState)) {
            res(latestState);
            return;
          }
          const timer = setTimeout(() => {
            listeners.delete(check);
            rej(new Error(`Timeout waiting for state on ${name}. Last phase=${latestState?.phase} round=${latestState?.currentRound}`));
          }, timeoutMs);
          const check = () => {
            if (latestState && pred(latestState)) {
              clearTimeout(timer);
              listeners.delete(check);
              res(latestState);
            }
          };
          listeners.add(check);
        }),
      waitForError: (code, timeoutMs = 4000) =>
        new Promise((res, rej) => {
          const hit = errors.find((e) => e.code === code);
          if (hit) {
            res(hit);
            return;
          }
          const timer = setTimeout(() => {
            listeners.delete(check);
            rej(new Error(`Timeout waiting for error ${code} on ${name}. Got: ${JSON.stringify(errors)}`));
          }, timeoutMs);
          const check = () => {
            const e = errors.find((item) => item.code === code);
            if (e) {
              clearTimeout(timer);
              listeners.delete(check);
              res(e);
            }
          };
          listeners.add(check);
        }),
      close: () =>
        new Promise((res) => {
          if (ws.readyState === WebSocket.CLOSED) {
            res();
            return;
          }
          ws.once('close', () => res());
          ws.close();
        }),
    };

    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw)) as TrivialServerMessage;
      messages.push(msg);
      if (msg.type === 'STATE_SYNC') {
        latestState = msg.state;
        if (msg.reconnectToken) client.token = msg.reconnectToken;
      } else if (msg.type === 'ERROR') {
        errors.push({ code: msg.code, message: msg.message });
      }
      notify();
    });

    ws.on('open', () => resolve(client));
    ws.on('error', reject);
  });
}

function makeMiniBank(): TrivialQuestion[] {
  return [
    {
      id: 'test_q1',
      category: 'geography',
      difficulty: 'easy',
      question: '¿Cuál es la capital de España?',
      options: ['Madrid', 'Barcelona', 'Sevilla', 'Bilbao'],
      correctIndex: 0,
      explanation: 'Madrid es la capital de España desde el siglo XVI.',
    },
    {
      id: 'test_q2',
      category: 'science',
      difficulty: 'easy',
      question: '¿Cuál es el planeta más cercano al Sol?',
      options: ['Venus', 'Mercurio', 'Marte', 'Tierra'],
      correctIndex: 1,
      explanation: 'Mercurio orbita a menor distancia del Sol.',
    },
    {
      id: 'test_q3',
      category: 'history',
      difficulty: 'easy',
      question: '¿En qué año llegó Colón a América?',
      options: ['1482', '1502', '1492', '1512'],
      correctIndex: 2,
      explanation: 'El primer viaje de Colón arribó en octubre de 1492.',
    },
  ];
}

function findCorrectIndex(bank: TrivialQuestion[], questionId: string, displayedOptions: string[]): number {
  const original = bank.find((q) => q.id === questionId);
  assert.ok(original, `Original question ${questionId} must exist`);
  const correctText = original.options[original.correctIndex];
  const idx = displayedOptions.indexOf(correctText);
  assert.ok(idx >= 0 && idx <= 3, `Correct option "${correctText}" must be present`);
  return idx;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function runTests() {
  const miniBank = makeMiniBank();
  const tbServer = new TrivialBattleServer({ questions: miniBank, persistRecent: false });
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    if (req.url === '/ws/trivial-battle') {
      tbServer.wss.handleUpgrade(req, socket, head, (ws) => {
        tbServer.wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address() as { port: number };
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/trivial-battle`;

  try {
    // 1. Test selector balance, zero duplicates, and transparent shortage notice
    {
      const cfg = {
        ...TRIVIAL_DEFAULT_CONFIG,
        totalQuestions: 26,
        difficulty: 'mixed' as const,
        useAllCategories: true,
      };
      const pick = selectMatchQuestions(TRIVIAL_ALL_QUESTIONS, cfg);
      assert.equal(pick.questions.length, 26);
      assert.equal(new Set(pick.questions.map((q) => q.id)).size, 26);
      const counts = new Map<string, number>();
      for (const q of pick.questions) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
      assert.equal(counts.size, 13, 'All 13 categories should be represented');
      for (const c of counts.values()) assert.equal(c, 2, 'Balanced round-robin should give 2 each');

      const shortageCfg = {
        ...TRIVIAL_DEFAULT_CONFIG,
        totalQuestions: 50,
        difficulty: 'hard' as const,
        useAllCategories: false,
        categories: ['geography' as const],
      };
      const shortage = selectMatchQuestions(TRIVIAL_ALL_QUESTIONS, shortageCfg);
      assert.equal(shortage.poolInfo.eligibleCount, 30);
      assert.equal(shortage.questions.length, 30);
      assert.ok(shortage.poolInfo.shortageNotice && shortage.poolInfo.shortageNotice.includes('30'));
      console.log('PASS Suite 1: Balanced 13-category selection, zero duplicates & shortage notice');
    }

    // 2. Test 2-player full match + zero leakage + lock-on-submit + speed bonus + double next guard + finish + restart + lobby
    {
      const room = tbServer.createRoomDirect({ id: 'host_1', name: 'Ana', avatar: '⚡', color: '#22d3ee' }, {
        totalQuestions: 2,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const p1 = await connectClient(wsUrl, 'host_1', 'Ana');
      const p2 = await connectClient(wsUrl, 'p_2', 'Luis');

      p1.send({ type: 'JOIN_ROOM', code: room.code, player: { id: p1.id, name: p1.name } });
      p2.send({ type: 'JOIN_ROOM', code: room.code, player: { id: p2.id, name: p2.name } });
      await p1.waitForState((s) => s.players.length === 2);
      await p2.waitForState((s) => s.players.length === 2);

      // Non-host cannot start
      p2.send({ type: 'START_GAME' });
      await p2.waitForError('HOST_ONLY');

      // Start match
      p1.send({ type: 'START_GAME', requestId: 'start_1' });
      const s1 = await p1.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);
      const s2 = await p2.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);

      // Simultaneous identical question & options
      assert.equal(s1.currentQuestion?.id, s2.currentQuestion?.id);
      assert.deepEqual(s1.currentQuestion?.options, s2.currentQuestion?.options);
      assert.equal(s1.currentQuestion?.options.length, 4);

      // Zero pre-reveal leakage
      const rawQ = s1.currentQuestion as unknown as Record<string, unknown>;
      assert.equal('correctIndex' in rawQ, false);
      assert.equal('explanation' in rawQ, false);
      assert.equal(s1.reveal, null);

      const correctIdx = findCorrectIndex(miniBank, s1.currentQuestion!.id, s1.currentQuestion!.options);
      const wrongIdx = (correctIdx + 1) % 4;

      // p1 answers immediately (correct), attempts duplicate/change → rejected
      p1.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: correctIdx });
      await p1.waitForState((s) => s.mySubmittedChoice === correctIdx && s.submittedCount === 1);
      const p2AfterP1 = await p2.waitForState((s) => s.submittedCount === 1);
      assert.equal(p2AfterP1.mySubmittedChoice, null, 'p2 must not see p1 choice');
      assert.equal(p2AfterP1.phase, 'QUESTION', 'Must NOT reveal until everyone answers or timer expires');

      p1.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: wrongIdx });
      await p1.waitForError('ALREADY_SUBMITTED');

      await delay(120);
      // p2 answers wrong → triggers immediate reveal
      p2.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: wrongIdx });
      const rev1 = await p1.waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 1);
      assert.ok(rev1.reveal);
      assert.equal(rev1.reveal.correctIndex, correctIdx);
      assert.deepEqual(rev1.reveal.optionSelections[correctIdx], ['host_1']);
      assert.deepEqual(rev1.reveal.optionSelections[wrongIdx], ['p_2']);
      assert.equal(rev1.reveal.unansweredPlayerIds.length, 0);
      const p1Res = rev1.reveal.playerResults['host_1'];
      const p2Res = rev1.reveal.playerResults['p_2'];
      assert.ok(p1Res.isCorrect);
      assert.ok(p1Res.pointsAwarded >= TRIVIAL_BASE_POINTS && p1Res.pointsAwarded <= TRIVIAL_BASE_POINTS + TRIVIAL_MAX_SPEED_BONUS);
      assert.equal(p2Res.pointsAwarded, 0);
      assert.equal(rev1.reveal.isLastQuestion, false);

      // Non-host cannot advance
      p2.send({ type: 'NEXT_QUESTION', roundNumber: 1 });
      await p2.waitForError('HOST_ONLY');

      // Double NEXT_QUESTION guard: send twice with same roundNumber
      p1.send({ type: 'NEXT_QUESTION', roundNumber: 1, requestId: 'nxt_a' });
      p1.send({ type: 'NEXT_QUESTION', roundNumber: 1, requestId: 'nxt_b' });
      const r2 = await p1.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 2);
      assert.notEqual(r2.currentQuestion?.id, s1.currentQuestion?.id, 'No repeated question inside match');
      assert.equal(r2.currentRound, 2, 'Double NEXT_QUESTION must not skip a round');

      // Round 2: both correct, p2 faster than p1? Give p2 instant submit and p1 delayed submit
      const c2 = findCorrectIndex(miniBank, r2.currentQuestion!.id, r2.currentQuestion!.options);
      p2.send({ type: 'SUBMIT_ANSWER', roundNumber: 2, optionIndex: c2 });
      await delay(350);
      p1.send({ type: 'SUBMIT_ANSWER', roundNumber: 2, optionIndex: c2 });
      const rev2 = await p1.waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 2);
      assert.ok(rev2.reveal);
      assert.ok(rev2.reveal.playerResults['p_2'].pointsAwarded > rev2.reveal.playerResults['host_1'].pointsAwarded, 'Faster correct answer must earn higher speed bonus');
      assert.equal(rev2.reveal.isLastQuestion, true);

      // Finish match
      p1.send({ type: 'NEXT_QUESTION', roundNumber: 2 });
      const fin = await p1.waitForState((s) => s.phase === 'FINISHED' && s.finalStandings !== null);
      assert.equal(fin.finalStandings?.stats.length, 2);
      assert.equal(fin.finalStandings?.totalQuestionsPlayed, 2);

      // Restart match
      p1.send({ type: 'RESTART_MATCH' });
      const restarted = await p1.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);
      assert.equal(restarted.players.every((p) => p.score === 0), true);

      // Return to lobby
      p1.send({ type: 'RETURN_TO_LOBBY' });
      const backLobby = await p1.waitForState((s) => s.phase === 'LOBBY');
      assert.equal(backLobby.players.length, 2);

      await p1.close();
      await p2.close();
      console.log('PASS Suite 2: 2p lifecycle, zero leakage, lock-on-submit, speed bonus, double-next guard, restart & lobby');
    }

    // 3. Test timer expiry, unanswered separation, late submit rejection, and reconnect preservation
    {
      const room = tbServer.createRoomDirect({ id: 't_host', name: 'Carlos' }, {
        totalQuestions: 2,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const h = await connectClient(wsUrl, 't_host', 'Carlos');
      const g = await connectClient(wsUrl, 't_guest', 'Elena');
      h.send({ type: 'JOIN_ROOM', code: room.code, player: { id: h.id, name: h.name } });
      g.send({ type: 'JOIN_ROOM', code: room.code, player: { id: g.id, name: g.name } });
      await h.waitForState((s) => s.players.length === 2);

      h.send({ type: 'START_GAME' });
      const qState = await h.waitForState((s) => s.phase === 'QUESTION');
      const cIdx = findCorrectIndex(miniBank, qState.currentQuestion!.id, qState.currentQuestion!.options);
      h.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: cIdx });

      // Guest disconnects without answering
      const guestToken = g.token!;
      await g.close();

      // Wait for server deadline expiry (~5s)
      const rev = await h.waitForState((s) => s.phase === 'REVEAL', 7500);
      assert.ok(rev.reveal);
      assert.deepEqual(rev.reveal.unansweredPlayerIds, ['t_guest'], 'Unanswered player must be separated');
      for (let i = 0; i < 4; i++) {
        assert.equal(rev.reveal.optionSelections[i].includes('t_guest'), false, 'Unanswered player must never be placed in an option square');
      }
      assert.equal(rev.reveal.playerResults['t_guest'].pointsAwarded, 0);

      // Guest reconnects and keeps room state & host's score
      const gRe = await connectClient(wsUrl, 't_guest', 'Elena');
      gRe.send({
        type: 'JOIN_ROOM',
        code: room.code,
        player: { id: 't_guest', name: 'Elena' },
        reconnectToken: guestToken,
      });
      const reState = await gRe.waitForState((s) => s.phase === 'REVEAL');
      const hostView = reState.players.find((p) => p.id === 't_host');
      assert.ok(hostView && hostView.score >= TRIVIAL_BASE_POINTS);

      // Late submit rejected
      gRe.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: cIdx });
      await gRe.waitForError('ROUND_CLOSED');

      await h.close();
      await gRe.close();
      console.log('PASS Suite 3: Timer expiry, unanswered separation, late submit rejection & reconnect');
    }

    // 4. Test 10-player capacity & 11th player rejection
    {
      const room = tbServer.createRoomDirect({ id: 'cap_0', name: 'P0' }, {
        totalQuestions: 1,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const clients: TestClient[] = [];
      for (let i = 0; i < 10; i++) {
        const c = await connectClient(wsUrl, `cap_${i}`, `P${i}`);
        c.send({ type: 'JOIN_ROOM', code: room.code, player: { id: c.id, name: c.name } });
        clients.push(c);
      }
      await clients[0].waitForState((s) => s.players.length === 10);

      const extra = await connectClient(wsUrl, 'cap_10', 'P10');
      extra.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'cap_10', name: 'P10' } });
      await extra.waitForError('ROOM_FULL');
      await extra.close();

      // Run a full 10-player round
      clients[0].send({ type: 'START_GAME' });
      const q = await clients[0].waitForState((s) => s.phase === 'QUESTION');
      const cIdx = findCorrectIndex(miniBank, q.currentQuestion!.id, q.currentQuestion!.options);
      clients.forEach((c, idx) => {
        c.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: idx % 2 === 0 ? cIdx : (cIdx + 1) % 4 });
      });
      const rev = await clients[0].waitForState((s) => s.phase === 'REVEAL');
      assert.ok(rev.reveal);
      const totalSelected = rev.reveal.optionSelections.reduce((sum, arr) => sum + arr.length, 0);
      assert.equal(totalSelected, 10, 'All 10 players must be mapped to their exact chosen square');
      assert.equal(rev.reveal.optionSelections[cIdx].length, 5);

      for (const c of clients) await c.close();
      console.log('PASS Suite 4: 10-player full room, 11th rejected, exact 10-chip reveal mapping');
    }

    // 5. Test shortage notice over WebSocket when config asks more than eligible pool
    {
      const room = tbServer.createRoomDirect({ id: 'sh_host', name: 'Host' }, {
        totalQuestions: 10,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const c1 = await connectClient(wsUrl, 'sh_host', 'Host');
      c1.send({ type: 'JOIN_ROOM', code: room.code, player: { id: c1.id, name: c1.name } });
      const st = await c1.waitForState((s) => s.phase === 'LOBBY');
      assert.equal(st.poolInfo.eligibleCount, 3);
      assert.equal(st.poolInfo.actualCount, 3);
      assert.ok(st.poolInfo.shortageNotice !== null);
      await c1.close();
      console.log('PASS Suite 5: Transparent shortage notice propagated in room state');
    }

    // 6. Test 1-player solo mode: immediate start, instant auto-reveal on answer, scoring, timeout, finish, restart, lobby
    {
      const room = tbServer.createRoomDirect({ id: 'solo_1', name: 'Lucía', avatar: '🧠', color: '#a855f7' }, {
        totalQuestions: 3,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const solo = await connectClient(wsUrl, 'solo_1', 'Lucía');
      solo.send({ type: 'JOIN_ROOM', code: room.code, player: { id: solo.id, name: solo.name } });
      const lobby = await solo.waitForState((s) => s.phase === 'LOBBY' && s.players.length === 1);
      assert.equal(lobby.canStart, true, '1-player lobby must allow immediate start');
      assert.equal(lobby.startBlockedReason, null, '1-player lobby must have no start blocker');

      // Start immediately with 1 player
      solo.send({ type: 'START_GAME', requestId: 'solo_start' });
      const q1 = await solo.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);
      assert.equal(q1.currentQuestion?.options.length, 4);
      const rawSoloQ = q1.currentQuestion as unknown as Record<string, unknown>;
      assert.equal('correctIndex' in rawSoloQ, false, 'No pre-reveal leakage in solo mode');
      assert.equal('explanation' in rawSoloQ, false, 'No explanation leakage in solo mode');

      // Round 1: answer correctly -> MUST reveal immediately without waiting for 5s timer
      const c1 = findCorrectIndex(miniBank, q1.currentQuestion!.id, q1.currentQuestion!.options);
      const t0 = Date.now();
      solo.send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: c1 });
      const rev1 = await solo.waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 1, 1500);
      const elapsedMs = Date.now() - t0;
      assert.ok(elapsedMs < 1500, `Solo answer must auto-reveal immediately (took ${elapsedMs}ms)`);
      assert.ok(rev1.reveal);
      assert.equal(rev1.reveal.correctIndex, c1);
      assert.deepEqual(rev1.reveal.optionSelections[c1], ['solo_1'], 'Solo player name must map to chosen option');
      assert.equal(rev1.reveal.unansweredPlayerIds.length, 0);
      const soloRes1 = rev1.reveal.playerResults['solo_1'];
      assert.ok(soloRes1.isCorrect);
      assert.ok(soloRes1.pointsAwarded >= TRIVIAL_BASE_POINTS && soloRes1.pointsAwarded <= TRIVIAL_BASE_POINTS + TRIVIAL_MAX_SPEED_BONUS);

      // Round 2: answer incorrectly -> immediate reveal, 0 points, chosen square recorded
      solo.send({ type: 'NEXT_QUESTION', roundNumber: 1 });
      const q2 = await solo.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 2);
      const c2 = findCorrectIndex(miniBank, q2.currentQuestion!.id, q2.currentQuestion!.options);
      const w2 = (c2 + 1) % 4;
      solo.send({ type: 'SUBMIT_ANSWER', roundNumber: 2, optionIndex: w2 });
      const rev2 = await solo.waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 2, 1500);
      assert.ok(rev2.reveal);
      assert.equal(rev2.reveal.correctIndex, c2);
      assert.deepEqual(rev2.reveal.optionSelections[w2], ['solo_1']);
      assert.equal(rev2.reveal.optionSelections[c2].length, 0);
      assert.equal(rev2.reveal.playerResults['solo_1'].pointsAwarded, 0);

      // Round 3: do NOT answer -> verify timer expires cleanly with zero infinite waiting
      solo.send({ type: 'NEXT_QUESTION', roundNumber: 2 });
      await solo.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 3);
      const rev3 = await solo.waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 3, 7500);
      assert.ok(rev3.reveal);
      assert.deepEqual(rev3.reveal.unansweredPlayerIds, ['solo_1']);
      for (let i = 0; i < 4; i++) {
        assert.equal(rev3.reveal.optionSelections[i].includes('solo_1'), false);
      }
      assert.equal(rev3.reveal.isLastQuestion, true);

      // Finish match -> personal stats verified
      solo.send({ type: 'NEXT_QUESTION', roundNumber: 3 });
      const fin = await solo.waitForState((s) => s.phase === 'FINISHED' && s.finalStandings !== null);
      assert.equal(fin.finalStandings?.stats.length, 1);
      const st1 = fin.finalStandings!.stats[0];
      assert.equal(st1.correctCount, 1);
      assert.equal(st1.wrongCount, 1);
      assert.equal(st1.unansweredCount, 1);
      assert.equal(st1.totalQuestions, 3);
      assert.equal(st1.accuracyPercent, 33);
      assert.equal(st1.score, soloRes1.pointsAwarded);
      assert.ok(st1.averageResponseTimeMs !== null);

      // Replay solo immediately
      solo.send({ type: 'RESTART_MATCH' });
      const reQ = await solo.waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);
      assert.equal(reQ.players[0].score, 0);

      // Return to lobby
      solo.send({ type: 'RETURN_TO_LOBBY' });
      const backLobby = await solo.waitForState((s) => s.phase === 'LOBBY');
      assert.equal(backLobby.canStart, true);

      await solo.close();
      console.log('PASS Suite 6: 1-player solo mode (start, instant reveal, scoring, timeout, finish, restart, lobby)');
    }

    // 7. Test 5-player full multiplayer match with wait-for-all, chip mapping, and finish standings
    {
      const room = tbServer.createRoomDirect({ id: 'p5_0', name: 'M0' }, {
        totalQuestions: 2,
        timePerQuestionSec: 5,
        difficulty: 'mixed',
      });
      const clients: TestClient[] = [];
      for (let i = 0; i < 5; i++) {
        const c = await connectClient(wsUrl, `p5_${i}`, `M${i}`);
        c.send({ type: 'JOIN_ROOM', code: room.code, player: { id: c.id, name: c.name } });
        clients.push(c);
      }
      await clients[0].waitForState((s) => s.players.length === 5);

      clients[0].send({ type: 'START_GAME' });
      const q1 = await clients[0].waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 1);
      const cIdx = findCorrectIndex(miniBank, q1.currentQuestion!.id, q1.currentQuestion!.options);

      // First 4 answer -> must stay in QUESTION phase
      for (let i = 0; i < 4; i++) {
        const opt = i < 2 ? cIdx : (cIdx + 1) % 4;
        clients[i].send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: opt });
      }
      const mid = await clients[0].waitForState((s) => s.submittedCount === 4);
      assert.equal(mid.phase, 'QUESTION', '5-player round must wait until all 5 answer or timer expires');

      // 5th answers -> immediate reveal
      clients[4].send({ type: 'SUBMIT_ANSWER', roundNumber: 1, optionIndex: cIdx });
      const rev = await clients[0].waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 1, 1500);
      assert.ok(rev.reveal);
      assert.equal(rev.reveal.optionSelections[cIdx].length, 3);
      assert.equal(rev.reveal.optionSelections[(cIdx + 1) % 4].length, 2);
      assert.equal(rev.reveal.unansweredPlayerIds.length, 0);

      // Round 2 & finish
      clients[0].send({ type: 'NEXT_QUESTION', roundNumber: 1 });
      const q2 = await clients[0].waitForState((s) => s.phase === 'QUESTION' && s.currentRound === 2);
      const c2 = findCorrectIndex(miniBank, q2.currentQuestion!.id, q2.currentQuestion!.options);
      clients.forEach((c, idx) => {
        c.send({ type: 'SUBMIT_ANSWER', roundNumber: 2, optionIndex: idx === 0 ? c2 : (c2 + 2) % 4 });
      });
      await clients[0].waitForState((s) => s.phase === 'REVEAL' && s.reveal?.roundNumber === 2, 1500);
      clients[0].send({ type: 'NEXT_QUESTION', roundNumber: 2 });
      const fin = await clients[0].waitForState((s) => s.phase === 'FINISHED' && s.finalStandings !== null);
      assert.equal(fin.finalStandings?.stats.length, 5);
      assert.equal(fin.finalStandings?.stats[0].playerId, 'p5_0');

      for (const c of clients) await c.close();
      console.log('PASS Suite 7: 5-player multiplayer match, wait-for-all, reveal chip mapping & final standings');
    }

    console.log('\nALL 7 TRIVIAL BATTLE SUITES PASSED!');
  } finally {
    tbServer.shutdown();
    httpServer.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
  });
