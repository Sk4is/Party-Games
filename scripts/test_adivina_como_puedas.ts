import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import {
  ACP_CATEGORIES,
  ACP_DEFAULT_CONFIG,
  AcpClientMessage,
  AcpPlayer,
  AcpServerMessage,
} from '../src/types/adivinaComoPuedas';
import {
  balancePlayersAcrossTeams,
  canTransitionPhase,
  computeWinners,
  computeWordPointsDelta,
  countRemainingEligibleWords,
  createDefaultTeams,
  createShuffledWordBag,
  getEligiblePoolForConfig,
  getNextTurnPointer,
  isTurnExpired,
  isWordCompatibleWithMode,
  normalizeAcpConfig,
  pickNextWordAndMode,
  selectNextClueGiver,
  validateCanStartMatch,
} from '../src/data/adivinaComoPuedas/engine';
import {
  ACP_ALL_WORDS,
  ACP_WORDS_BY_CATEGORY,
  getAcpCategoryPool,
  getCanonicalAnswerKey,
} from '../src/data/adivinaComoPuedas/words';
import { AdivinaComoPuedasServer } from '../server/adivinaComoPuedasGameServer';

function makePlayer(id: string, teamId: string, isConnected = true, isHost = false): AcpPlayer {
  return {
    id,
    name: `Player ${id}`,
    avatar: '🎭',
    color: '#3b82f6',
    teamId,
    isHost,
    isConnected,
    isManual: false,
  };
}

class TestWsClient {
  public ws: WebSocket;
  public messages: AcpServerMessage[] = [];
  private waiters: Array<(msg: AcpServerMessage) => boolean> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString('utf8')) as AcpServerMessage;
      this.messages.push(msg);
      this.waiters = this.waiters.filter((fn) => !fn(msg));
    });
  }

  public open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  public send(msg: AcpClientMessage): void {
    this.ws.send(JSON.stringify(msg));
  }

  public waitFor<T extends AcpServerMessage>(
    predicate: (msg: AcpServerMessage) => msg is T,
    timeoutMs = 5000
  ): Promise<T> {
    // Check last few messages first? No, use fresh predicate or clear when needed
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timed out waiting for WebSocket message (${timeoutMs}ms)`));
      }, timeoutMs);

      this.waiters.push((msg) => {
        if (predicate(msg)) {
          clearTimeout(timer);
          resolve(msg);
          return true;
        }
        return false;
      });
    });
  }

  public close(): Promise<void> {
    return new Promise((resolve) => {
      if (this.ws.readyState === WebSocket.CLOSED) return resolve();
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

async function runUnitTests() {
  console.log('--- Unit Tests: Engine & Word Bank ---');

  // 1. State machine transitions
  assert.equal(canTransitionPhase('LOBBY', 'TURN_PREPARATION'), true);
  assert.equal(canTransitionPhase('LOBBY', 'TURN_ACTIVE'), false);
  assert.equal(canTransitionPhase('TURN_PREPARATION', 'TURN_ACTIVE'), true);
  assert.equal(canTransitionPhase('TURN_ACTIVE', 'TURN_RESULTS'), true);
  assert.equal(canTransitionPhase('TURN_RESULTS', 'FINAL_RESULTS'), true);
  assert.equal(canTransitionPhase('FINAL_RESULTS', 'TURN_PREPARATION'), true);

  // 2. Config validation & clamping
  const emptyCat = normalizeAcpConfig(ACP_DEFAULT_CONFIG, { selectedCategories: [] });
  assert.equal(emptyCat.valid, false);
  assert.ok(emptyCat.config.selectedCategories.length > 0, 'Falls back to non-empty categories');

  const clamped = normalizeAcpConfig(ACP_DEFAULT_CONFIG, {
    teamCount: 99,
    totalRounds: 0,
    turnDurationSeconds: 5,
    skipPenalty: -20,
    buzzerVolume: 2.5,
  });
  assert.equal(clamped.valid, false);
  assert.equal(clamped.config.teamCount, 8);
  assert.equal(clamped.config.totalRounds, ACP_DEFAULT_CONFIG.totalRounds);
  assert.equal(clamped.config.turnDurationSeconds, 10);
  assert.equal(clamped.config.skipPenalty, 0);
  assert.equal(clamped.config.buzzerVolume, 1);

  // 3. Expanded word bank validation across all 9 categories
  assert.equal(ACP_CATEGORIES.length, 9);
  const minByCategory: Record<string, number> = {
    peliculas: 120,
    series: 120,
    videojuegos: 120,
    'artistas-musicales': 150,
    famosos: 120,
    'personajes-ficticios': 120,
    animales: 120,
    objetos: 120,
    deportes: 120,
  };
  const globalIds = new Set<string>();
  const globalCanonicalKeys = new Set<string>();
  let totalCount = 0;

  for (const cat of ACP_CATEGORIES) {
    const entries = ACP_WORDS_BY_CATEGORY[cat.id];
    const min = minByCategory[cat.id];
    assert.ok(entries.length >= min, `Category ${cat.id} should have >=${min} words, got ${entries.length}`);
    totalCount += entries.length;
    for (const entry of entries) {
      assert.ok(typeof entry.text === 'string' && entry.text.trim().length > 0, `Empty word in ${cat.id}`);
      assert.equal(entry.text, entry.text.trim(), `Untrimmed word "${entry.text}" in ${cat.id}`);
      assert.equal(entry.category, cat.id, `Mismatched category for "${entry.text}"`);
      assert.ok(Array.isArray(entry.allowedModes) && entry.allowedModes.length > 0, `No allowedModes for "${entry.text}"`);
      assert.equal(globalIds.has(entry.id), false, `Duplicate ID ${entry.id}`);
      globalIds.add(entry.id);
      const canonical = getCanonicalAnswerKey(entry.text);
      assert.ok(canonical.length > 0, `Empty canonical key for "${entry.text}"`);
      assert.equal(
        globalCanonicalKeys.has(canonical),
        false,
        `Duplicate canonical answer "${entry.text}" (key: "${canonical}") in ${cat.id}`
      );
      globalCanonicalKeys.add(canonical);
    }
  }
  assert.ok(totalCount >= 1110, `Expected >=1110 total entries, got ${totalCount}`);
  assert.equal(ACP_ALL_WORDS.length, totalCount);

  // Alias & normalization checks
  assert.equal(getCanonicalAnswerKey('Prisión Break'), getCanonicalAnswerKey('Prison Break'));
  assert.equal(getCanonicalAnswerKey('Teléfonos móvil'), getCanonicalAnswerKey('Teléfono móvil'));
  assert.equal(getCanonicalAnswerKey('Rolling Stones'), getCanonicalAnswerKey('The Rolling Stones'));
  assert.equal(getCanonicalAnswerKey('La Roca'), getCanonicalAnswerKey('Dwayne Johnson'));
  assert.equal(getCanonicalAnswerKey('Mr. Bean (Rowan Atkinson)'), getCanonicalAnswerKey('Rowan Atkinson'));
  assert.equal(getCanonicalAnswerKey('Assassins Creed'), getCanonicalAnswerKey("Assassin's Creed"));
  assert.equal(getCanonicalAnswerKey('Five Nights at Freddys'), getCanonicalAnswerKey("Five Nights at Freddy's"));
  assert.equal(getCanonicalAnswerKey('Pokémon'), getCanonicalAnswerKey('pokemon'));
  assert.equal(getCanonicalAnswerKey('Spiderman'), getCanonicalAnswerKey('Spider-Man'));
  assert.equal(getCanonicalAnswerKey('Globos'), getCanonicalAnswerKey('Globo'));
  assert.equal(getCanonicalAnswerKey('Merlina'), getCanonicalAnswerKey('Wednesday'));

  // Category separation spot checks
  assert.ok(ACP_WORDS_BY_CATEGORY.famosos.some((w) => w.text === 'Rowan Atkinson'));
  assert.ok(ACP_WORDS_BY_CATEGORY['personajes-ficticios'].some((w) => w.text === 'Mr. Bean'));
  assert.ok(ACP_WORDS_BY_CATEGORY.objetos.some((w) => w.text === 'Vela'));
  assert.ok(ACP_WORDS_BY_CATEGORY.deportes.some((w) => w.text === 'Navegación a vela'));
  assert.ok(ACP_WORDS_BY_CATEGORY.animales.some((w) => w.text === 'Zorro'));
  assert.ok(ACP_WORDS_BY_CATEGORY['personajes-ficticios'].some((w) => w.text === 'El Zorro'));

  // 4. Match validation
  const teams2 = createDefaultTeams(2);
  const p1 = makePlayer('p1', teams2[0].id, true, true);
  assert.equal(validateCanStartMatch([p1], teams2, ACP_DEFAULT_CONFIG).ok, false, 'Rejects empty team');

  const p2Offline = makePlayer('p2', teams2[1].id, false);
  assert.equal(
    validateCanStartMatch([p1, p2Offline], teams2, { ...ACP_DEFAULT_CONFIG, deviceMode: 'SHARED' }).ok,
    true,
    'SHARED allows offline/manual members'
  );
  assert.equal(
    validateCanStartMatch([p1, p2Offline], teams2, { ...ACP_DEFAULT_CONFIG, deviceMode: 'MULTI' }).ok,
    false,
    'MULTI rejects team with zero connected players'
  );

  // 5. Fair clue-giver rotation with unequal team sizes (4, 5, 3)
  const teams3 = createDefaultTeams(3);
  const tA = teams3[0];
  const teamAPlayers = ['a1', 'a2', 'a3', 'a4'].map((id) => makePlayer(id, tA.id));
  const seenCycle1 = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const res = selectNextClueGiver(tA, teamAPlayers, 'MULTI');
    assert.ok(res.player);
    assert.equal(seenCycle1.has(res.player.id), false, 'No repeats before everyone has gone');
    seenCycle1.add(res.player.id);
    tA.usedClueGiverIds = res.updatedUsedIds;
  }
  assert.equal(seenCycle1.size, 4);
  const cycle2First = selectNextClueGiver(tA, teamAPlayers, 'MULTI');
  assert.equal(cycle2First.cycleReset, true, 'Resets cleanly after full rotation');
  assert.ok(cycle2First.player);

  // Disconnected players skipped in MULTI mode
  const teamB = teams3[1];
  const teamBPlayers = [
    makePlayer('b1', teamB.id, false),
    makePlayer('b2', teamB.id, true),
    makePlayer('b3', teamB.id, true),
  ];
  const multiPick = selectNextClueGiver(teamB, teamBPlayers, 'MULTI');
  assert.notEqual(multiPick.player?.id, 'b1', 'Skips disconnected player in MULTI mode');

  // 6. Auto-balance teams
  const all12 = Array.from({ length: 12 }, (_, i) => makePlayer(`x${i}`, teams3[0].id));
  const balanced = balancePlayersAcrossTeams(all12, teams3);
  for (const team of teams3) {
    assert.equal(balanced.filter((p) => p.teamId === team.id).length, 4);
  }

  // 7. True randomized Fisher-Yates shuffle bag & zero repeats across entire 1,189-word match
  const allCats = ACP_CATEGORIES.map((c) => c.id);
  const bag1 = createShuffledWordBag(allCats, 'ALEATORIO');
  const bag2 = createShuffledWordBag(allCats, 'ALEATORIO');
  assert.equal(bag1.length, totalCount);
  assert.equal(bag2.length, totalCount);
  assert.notDeepEqual(bag1, bag2, 'Two independent shuffles produce different sequences');
  const sourceOrderIds = getAcpCategoryPool(allCats).map((w) => w.id);
  assert.notDeepEqual(bag1, sourceOrderIds, 'Shuffled order differs from source order');

  // Draw EVERY single word across all 9 categories simulating a marathon multi-team match
  const usedIdsFull = new Set<string>();
  const usedKeysFull = new Set<string>();
  const drawBag = [...bag1];
  let drawnCount = 0;
  while (true) {
    const pick = pickNextWordAndMode(allCats, 'ALEATORIO', usedIdsFull, null, Math.random, {
      usedAnswerKeys: usedKeysFull,
      shuffledBag: drawBag,
    });
    if (pick.exhausted) {
      assert.equal(pick.word, null);
      assert.equal(pick.clueMode, null);
      assert.equal(pick.poolReset, false, 'Never resets exhausted pool mid-match');
      break;
    }
    assert.ok(pick.word && pick.clueMode && pick.canonicalKey);
    assert.ok(
      isWordCompatibleWithMode(pick.word, pick.clueMode),
      `Mode ${pick.clueMode} incompatible with "${pick.word.text}"`
    );
    assert.equal(usedIdsFull.has(pick.word.id), false, `Repeated ID ${pick.word.id}`);
    assert.equal(usedKeysFull.has(pick.canonicalKey), false, `Repeated canonical answer ${pick.canonicalKey}`);
    usedIdsFull.add(pick.word.id);
    usedKeysFull.add(pick.canonicalKey);
    drawnCount += 1;
  }
  assert.equal(drawnCount, totalCount, 'Every single unique word drawn exactly once before exhaustion');
  assert.equal(countRemainingEligibleWords(allCats, 'ALEATORIO', usedIdsFull, usedKeysFull), 0);

  // Strict mode compatibility + exhaustion (famosos + ONOMATOPEYAS has only compatible entries, never falls back)
  const famSoundEligible = getEligiblePoolForConfig(['famosos'], 'ONOMATOPEYAS');
  assert.ok(famSoundEligible.length >= 1 && famSoundEligible.length < 10);
  const famUsedIds = new Set<string>();
  const famUsedKeys = new Set<string>();
  const famBag = createShuffledWordBag(['famosos'], 'ONOMATOPEYAS');
  for (let i = 0; i < famSoundEligible.length; i++) {
    const p = pickNextWordAndMode(['famosos'], 'ONOMATOPEYAS', famUsedIds, null, Math.random, {
      usedAnswerKeys: famUsedKeys,
      shuffledBag: famBag,
    });
    assert.equal(p.exhausted, false);
    assert.equal(p.clueMode, 'ONOMATOPEYAS');
    assert.ok(p.word?.allowedModes?.includes('ONOMATOPEYAS'));
    famUsedIds.add(p.word!.id);
    famUsedKeys.add(p.canonicalKey!);
  }
  const famExhausted = pickNextWordAndMode(['famosos'], 'ONOMATOPEYAS', famUsedIds, null, Math.random, {
    usedAnswerKeys: famUsedKeys,
    shuffledBag: famBag,
  });
  assert.equal(famExhausted.exhausted, true, 'Reports exhaustion strictly instead of falling back to incompatible words');
  assert.equal(famExhausted.word, null);
  assert.equal(famExhausted.poolReset, false);

  // Strict mode full-category non-repetition check on animales + ONOMATOPEYAS
  const animalsSoundPool = getEligiblePoolForConfig(['animales'], 'ONOMATOPEYAS');
  const aniIds = new Set<string>();
  const aniKeys = new Set<string>();
  const aniBag = createShuffledWordBag(['animales'], 'ONOMATOPEYAS');
  for (let i = 0; i < animalsSoundPool.length; i++) {
    const pick = pickNextWordAndMode(['animales'], 'ONOMATOPEYAS', aniIds, null, Math.random, {
      usedAnswerKeys: aniKeys,
      shuffledBag: aniBag,
    });
    assert.equal(pick.exhausted, false);
    assert.equal(pick.clueMode, 'ONOMATOPEYAS');
    assert.ok(pick.word?.allowedModes?.includes('ONOMATOPEYAS'));
    aniIds.add(pick.word!.id);
    aniKeys.add(pick.canonicalKey!);
  }
  assert.equal(
    pickNextWordAndMode(['animales'], 'ONOMATOPEYAS', aniIds, null, Math.random, {
      usedAnswerKeys: aniKeys,
      shuffledBag: aniBag,
    }).exhausted,
    true
  );

  // 8. Scoring math & winner tie detection
  assert.equal(computeWordPointsDelta('CORRECT', { pointsPerCorrect: 150, skipPenalty: 25 }), 150);
  assert.equal(computeWordPointsDelta('SKIPPED', { pointsPerCorrect: 150, skipPenalty: 25 }), -25);
  assert.equal(computeWordPointsDelta('SKIPPED', { pointsPerCorrect: 150, skipPenalty: 0 }), 0);
  assert.equal(isTurnExpired(Date.now() - 10, Date.now()), true);
  assert.equal(isTurnExpired(Date.now() + 5000, Date.now()), false);

  const ptrEnd = getNextTurnPointer(1, 3, 2, 3);
  assert.equal(ptrEnd.isMatchComplete, true);
  assert.equal(ptrEnd.nextTeamIndex, 0);

  const tieTeams = createDefaultTeams(2);
  tieTeams[0].score = 300;
  tieTeams[1].score = 300;
  const tieRes = computeWinners(tieTeams);
  assert.equal(tieRes.winningTeamIds.length, 2);
  assert.ok(tieRes.winnerTeamName?.startsWith('Empate:'));

  console.log('✓ All unit tests passed');
}

async function runWebSocketIntegrationTests() {
  console.log('--- WebSocket Integration Tests: Server Authority & Security ---');

  const acpServer = new AdivinaComoPuedasServer();
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    acpServer.wss.handleUpgrade(req, socket, head, (ws) => {
      acpServer.wss.emit('connection', ws, req);
    });
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/adivina-como-puedas`;

  try {
    // 1. Create room in MULTI mode with 1 round and 10s duration (min allowed)
    const room = acpServer.createRoomDirect(
      { id: 'host1', name: 'Ana', avatar: '🎭', color: '#3b82f6' },
      { deviceMode: 'MULTI', totalRounds: 1, turnDurationSeconds: 10, skipPenalty: 20 }
    );
    assert.ok(room.code.length >= 4);

    const host = new TestWsClient(wsUrl);
    const guest = new TestWsClient(wsUrl);
    await Promise.all([host.open(), guest.open()]);

    const hostJoinPromise = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE');
    host.send({
      type: 'JOIN_ROOM',
      code: room.code,
      player: { id: 'host1', name: 'Ana', avatar: '🎭', color: '#3b82f6' },
    });
    const hostJoined = await hostJoinPromise;
    assert.equal(hostJoined.state.phase, 'LOBBY');

    const guestJoinPromise = guest.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.players.length === 2);
    guest.send({
      type: 'JOIN_ROOM',
      code: room.code,
      player: { id: 'guest1', name: 'Beto', avatar: '🦊', color: '#ef4444' },
    });
    const guestJoined = await guestJoinPromise;
    assert.equal(guestJoined.state.players.length, 2);

    // Ensure host & guest are on separate teams (smallest-team auto-assign guarantees this)
    const hostTeam = guestJoined.state.players.find((p) => p.id === 'host1')?.teamId;
    const guestTeam = guestJoined.state.players.find((p) => p.id === 'guest1')?.teamId;
    assert.notEqual(hostTeam, guestTeam);

    // 2. Start match → TURN_PREPARATION (NO secret word sent to anyone!)
    const prepHostP = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_PREPARATION');
    const prepGuestP = guest.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_PREPARATION');
    host.send({ type: 'START_GAME', requestId: 'req_start_1' });
    const [prepHost, prepGuest] = await Promise.all([prepHostP, prepGuestP]);

    assert.equal(prepHost.state.currentTurn?.secretWord, undefined, 'Secret word omitted in TURN_PREPARATION (host)');
    assert.equal(prepGuest.state.currentTurn?.secretWord, undefined, 'Secret word omitted in TURN_PREPARATION (guest)');

    const turnId = prepHost.state.currentTurn!.turnId;
    const clueGiverId = prepHost.state.currentTurn!.clueGiverId;
    const clueClient = clueGiverId === 'host1' ? host : guest;
    const otherClient = clueGiverId === 'host1' ? guest : host;

    // 3. Unauthorized player tries to START_TURN → rejected
    const errStartP = otherClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ERROR' }> => m.type === 'ERROR');
    otherClient.send({ type: 'START_TURN', turnId, requestId: 'req_unauth_start' });
    const errStart = await errStartP;
    assert.equal(errStart.code, 'NOT_CLUE_GIVER');

    // 4. Authorized clue-giver starts turn → ONLY clue-giver receives secretWord!
    const activeClueP = clueClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE');
    const activeOtherP = otherClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE');
    clueClient.send({ type: 'START_TURN', turnId, requestId: 'req_start_turn_1' });
    const [activeClue, activeOther] = await Promise.all([activeClueP, activeOtherP]);

    assert.ok(activeClue.state.currentTurn?.secretWord?.text, 'Clue giver receives secretWord');
    assert.equal(activeOther.state.currentTurn?.secretWord, undefined, 'Non-clue-giver NEVER receives secretWord');
    assert.equal(JSON.stringify(activeOther).includes(activeClue.state.currentTurn!.secretWord!.text), false, 'Secret word text does not appear anywhere in spectator payload');

    const initialEndsAt = activeClue.state.currentTurn!.endsAt!;
    const firstWordId = activeClue.state.currentTurn!.secretWord!.id;

    // 5. Mark correct → score updates, next word served, endsAt UNCHANGED
    const afterCorrectP = clueClient.waitFor(
      (m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> =>
        m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE' && m.state.currentTurn?.correctCount === 1
    );
    clueClient.send({ type: 'MARK_CORRECT', turnId, wordId: firstWordId, requestId: 'req_correct_1' });
    const afterCorrect = await afterCorrectP;
    assert.equal(afterCorrect.state.currentTurn?.endsAt, initialEndsAt, 'Timer deadline NEVER extended/reset');
    assert.equal(afterCorrect.state.currentTurn?.turnScore, 100);
    assert.notEqual(afterCorrect.state.currentTurn?.secretWord?.id, firstWordId);

    // Duplicate requestId must NOT double-score
    clueClient.send({ type: 'MARK_CORRECT', turnId, wordId: firstWordId, requestId: 'req_correct_1' });
    await new Promise((r) => setTimeout(r, 80));
    const latestClueState = [...clueClient.messages]
      .reverse()
      .find((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE');
    assert.equal(latestClueState?.state.currentTurn?.correctCount, 1, 'Duplicate requestId ignored');

    // 6. Skip word applies configured skip penalty (-20)
    const secondWordId = afterCorrect.state.currentTurn!.secretWord!.id;
    const afterSkipP = clueClient.waitFor(
      (m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> =>
        m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE' && m.state.currentTurn?.skippedCount === 1
    );
    clueClient.send({ type: 'SKIP_WORD', turnId, wordId: secondWordId, requestId: 'req_skip_1' });
    const afterSkip = await afterSkipP;
    assert.equal(afterSkip.state.currentTurn?.turnScore, 80);

    // 7. Reconnect preserves membership & active turn state
    await otherClient.close();
    const otherReconnected = new TestWsClient(wsUrl);
    await otherReconnected.open();
    const recP = otherReconnected.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE');
    otherReconnected.send({
      type: 'RECONNECT',
      code: room.code,
      playerId: clueGiverId === 'host1' ? 'guest1' : 'host1',
    });
    const recState = await recP;
    assert.equal(recState.state.phase, 'TURN_ACTIVE');
    assert.equal(recState.state.players.length, 2, 'Reconnect preserves all players');
    assert.equal(recState.state.currentTurn?.secretWord, undefined, 'Reconnect still hides secretWord from spectator');

    // 8. Host ends turn 1 → TURN_ENDED emitted exactly once, transitions to TURN_RESULTS
    const turnEndedP = clueClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'TURN_ENDED' }> => m.type === 'TURN_ENDED');
    const resultsP = clueClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_RESULTS');
    host.send({ type: 'FORCE_END_TURN', turnId, requestId: 'req_force_end_1' });
    const [endedEvt, resultsState] = await Promise.all([turnEndedP, resultsP]);
    assert.equal(endedEvt.turnId, turnId);
    assert.equal(resultsState.state.lastTurnSummary?.correctCount, 1);
    assert.equal(resultsState.state.lastTurnSummary?.skippedCount, 1);
    assert.equal(resultsState.state.lastTurnSummary?.pointsEarned, 80);

    // Post-turn MARK_CORRECT rejected
    const expiredErrP = clueClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ERROR' }> => m.type === 'ERROR');
    clueClient.send({ type: 'MARK_CORRECT', turnId, wordId: afterSkip.state.currentTurn!.secretWord!.id, requestId: 'req_late_1' });
    await expiredErrP;

    // 9. Advance to Turn 2 → Final Results → Play Again keeps SAME room code/players/teams
    const prep2P = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_PREPARATION');
    host.send({ type: 'NEXT_TURN', turnId, requestId: 'req_next_1' });
    const prep2 = await prep2P;
    const turn2Id = prep2.state.currentTurn!.turnId;
    const clue2Client = prep2.state.currentTurn!.clueGiverId === 'host1' ? host : otherReconnected;

    const act2P = clue2Client.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE');
    clue2Client.send({ type: 'START_TURN', turnId: turn2Id, requestId: 'req_start_2' });
    await act2P;

    const res2P = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_RESULTS');
    host.send({ type: 'FORCE_END_TURN', turnId: turn2Id, requestId: 'req_force_end_2' });
    await res2P;

    const finalP = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'FINAL_RESULTS');
    host.send({ type: 'NEXT_TURN', turnId: turn2Id, requestId: 'req_next_final' });
    const finalState = await finalP;
    assert.equal(finalState.state.winningTeamIds.length, 1);

    const replayP = host.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_PREPARATION');
    host.send({ type: 'PLAY_AGAIN', requestId: 'req_replay_1' });
    const replayState = await replayP;
    assert.equal(replayState.state.code, room.code, 'PLAY_AGAIN stays in exact same room');
    assert.equal(replayState.state.players.length, 2, 'PLAY_AGAIN preserves players');
    assert.equal(replayState.state.teams.every((t) => t.score === 0), true, 'PLAY_AGAIN resets scores');
    assert.equal(replayState.state.usedWordsCount, 0, 'PLAY_AGAIN resets used word history for explicit new match');

    await Promise.all([host.close(), otherReconnected.close()]);

    // 10. Exhaustion & reconnect persistence WebSocket test (famosos + ONOMATOPEYAS)
    const exRoom = acpServer.createRoomDirect(
      { id: 'exHost', name: 'Clara', avatar: '🌟', color: '#3b82f6' },
      {
        deviceMode: 'SHARED',
        selectedCategories: ['famosos'],
        clueMode: 'ONOMATOPEYAS',
        totalRounds: 5,
        turnDurationSeconds: 30,
      }
    );
    const exClient = new TestWsClient(wsUrl);
    await exClient.open();
    const exJoinP = exClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE');
    exClient.send({
      type: 'JOIN_ROOM',
      code: exRoom.code,
      player: { id: 'exHost', name: 'Clara', avatar: '🌟', color: '#3b82f6' },
    });
    const exJoined = await exJoinP;
    const team2Id = exJoined.state.teams[1].id;
    const exAddP = exClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.players.length === 2);
    exClient.send({ type: 'ADD_MANUAL_PLAYER', name: 'Diego', teamId: team2Id, requestId: 'ex_add_1' });
    await exAddP;

    const expectedEligible = getEligiblePoolForConfig(['famosos'], 'ONOMATOPEYAS').length;
    const exStartP = exClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_PREPARATION');
    exClient.send({ type: 'START_GAME', requestId: 'ex_start' });
    const exPrep = await exStartP;
    assert.equal(exPrep.state.totalPoolWordsCount, expectedEligible);
    assert.equal(exPrep.state.remainingPoolWordsCount, expectedEligible);

    const exTurnId = exPrep.state.currentTurn!.turnId;
    const exActP = exClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'TURN_ACTIVE');
    exClient.send({ type: 'START_TURN', turnId: exTurnId, requestId: 'ex_st1' });
    let curState = await exActP;
    const seenWords = new Set<string>();

    // Play every compatible word (mixing SKIP_WORD and MARK_CORRECT) until pool exhausts
    for (let i = 0; i < expectedEligible; i++) {
      const sw = curState.state.currentTurn?.secretWord;
      assert.ok(sw, `Expected word #${i + 1}`);
      assert.equal(sw.clueMode, 'ONOMATOPEYAS');
      assert.equal(seenWords.has(sw.id), false, 'Never repeat word even after skip');
      seenWords.add(sw.id);

      const isLast = i === expectedEligible - 1;
      const nextP = exClient.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> =>
        m.type === 'ROOM_STATE' &&
        (isLast ? m.state.phase === 'TURN_RESULTS' : m.state.currentTurn?.secretWord?.id !== sw.id)
      );
      exClient.send({
        type: i % 2 === 0 ? 'SKIP_WORD' : 'MARK_CORRECT',
        turnId: exTurnId,
        wordId: sw.id,
        requestId: `ex_act_${i}`,
      });
      curState = await nextP;
    }

    assert.equal(curState.state.phase, 'TURN_RESULTS', 'Ends turn gracefully upon exhaustion');
    assert.equal(curState.state.poolExhausted, true, 'Marks room poolExhausted');
    assert.equal(curState.state.poolResetsCount, 0, 'Never auto-resets word pool mid-match');
    assert.equal(curState.state.usedWordsCount, expectedEligible);
    assert.equal(curState.state.remainingPoolWordsCount, 0);

    // Reconnect and verify exhaustion + used word history persist!
    await exClient.close();
    const exReconn = new TestWsClient(wsUrl);
    await exReconn.open();
    const exRecP = exReconn.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE');
    exReconn.send({ type: 'RECONNECT', code: exRoom.code, playerId: 'exHost' });
    const exRecState = await exRecP;
    assert.equal(exRecState.state.poolExhausted, true, 'Exhaustion persists across reconnect');
    assert.equal(exRecState.state.usedWordsCount, expectedEligible, 'Used words persist across reconnect');
    assert.equal(exRecState.state.remainingPoolWordsCount, 0);

    // Host can safely end match via END_MATCH
    const exFinalP = exReconn.waitFor((m): m is Extract<AcpServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE' && m.state.phase === 'FINAL_RESULTS');
    exReconn.send({ type: 'END_MATCH', requestId: 'ex_end_match' });
    const exFinal = await exFinalP;
    assert.equal(exFinal.state.phase, 'FINAL_RESULTS');
    await exReconn.close();

    console.log('✓ All WebSocket integration tests passed');
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
}

async function main() {
  await runUnitTests();
  await runWebSocketIntegrationTests();
  console.log('\nALL ADIVINA COMO PUEDAS TESTS PASSED ✓');
  process.exit(0);
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
