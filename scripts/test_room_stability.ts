import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { SESSION_STABILITY_POLICY, roomSessionStore } from '../server/roomSessionStore';
import {
  GAME_MINIMUM_PLAYERS,
  HOST_RECONNECT_GRACE_MS,
  RECONNECTION_GRACE_PERIOD_MS,
  matchDepartureHandler,
} from '../server/matchDepartureHandler';
import { Top5ImposibleServer } from '../server/top5ImposibleGameServer';
import { RarisimoServer } from '../server/rarisimoGameServer';
import type { T5iRoomState, T5iServerMessage } from '../src/types/top5Imposible';
import type { RarisimoRoomState, RarisimoServerMessage } from '../src/types/rarisimo';

class JsonWsClient<TServer> {
  public ws: WebSocket;
  public messages: TServer[] = [];
  private cursor = 0;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => {
      try {
        this.messages.push(JSON.parse(String(raw)) as TServer);
      } catch {
        // ignore
      }
    });
  }

  public async open(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  public send(payload: object): void {
    this.ws.send(JSON.stringify(payload));
  }

  public async waitFor(pred: (msg: TServer) => boolean, timeoutMs = 5000, label = 'message'): Promise<TServer> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      while (this.cursor < this.messages.length) {
        const msg = this.messages[this.cursor++];
        if (pred(msg)) return msg;
      }
      await new Promise((r) => setTimeout(r, 20));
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

async function testSharedStabilityPolicyAndDepartureHandler() {
  assert.ok(SESSION_STABILITY_POLICY.RECONNECT_WINDOW_MS >= 10 * 60 * 1000);
  assert.ok(SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS >= 2 * 60 * 1000);
  assert.ok(SESSION_STABILITY_POLICY.EMPTY_ROOM_CLEANUP_MS >= 15 * 60 * 1000);
  assert.equal(RECONNECTION_GRACE_PERIOD_MS, SESSION_STABILITY_POLICY.RECONNECT_WINDOW_MS);
  assert.equal(HOST_RECONNECT_GRACE_MS, SESSION_STABILITY_POLICY.HOST_TRANSFER_GRACE_MS);

  const expectedGames = [
    'la-bomba',
    'la-peor-respuesta',
    'pinturillo',
    'palabra-secreta',
    'codigo-rojo',
    'coartada',
    'entre-topos',
    'la_cantina_del_farol',
    'adivina-como-puedas',
    'top-5-imposible',
    'rarisimo',
  ] as const;
  for (const g of expectedGames) {
    assert.ok(typeof GAME_MINIMUM_PLAYERS[g] === 'number', `Missing game minimum players for ${g}`);
  }

  // Token issue, verify, reject wrong token, revoke
  const token = roomSessionStore.issueToken('ABCD', 'u_test');
  assert.ok(token.length >= 32);
  assert.equal(roomSessionStore.verifyToken('ABCD', 'u_test', token, false), true);
  assert.equal(roomSessionStore.verifyToken('ABCD', 'u_test', 'forged_token', false), false);
  roomSessionStore.revokePlayer('ABCD', 'u_test');
  assert.equal(roomSessionStore.verifyToken('ABCD', 'u_test', token, false), false);

  // Grace period schedules & cancels without prematurely removing player
  let removed = false;
  matchDepartureHandler.registerDisconnection(
    'STAB',
    'p_grace',
    'rarisimo',
    () => {
      removed = true;
    },
    5000
  );
  assert.equal(matchDepartureHandler.hasPendingGracePeriod('STAB', 'p_grace'), true);
  matchDepartureHandler.cancelGracePeriod('STAB', 'p_grace');
  assert.equal(matchDepartureHandler.hasPendingGracePeriod('STAB', 'p_grace'), false);
  assert.equal(removed, false);

  console.log('✅ [1/3] Shared stability policy, tokens & grace period passed');
}

async function testTop5StabilityAndTokenReconnect() {
  const srv = new Top5ImposibleServer();
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    srv.wss.handleUpgrade(req, socket, head, (ws) => srv.wss.emit('connection', ws, req));
  });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/top-5-imposible`;

  const clients: JsonWsClient<T5iServerMessage>[] = [];
  try {
    const room = srv.createRoomDirect(
      { id: 'host1', name: 'Host', avatar: '🧠', color: '#06b6d4' },
      { gameMode: 'INDIVIDUAL', deviceMode: 'MULTI', totalRounds: 2, answerTimerSeconds: 20 }
    );

    const cHost = new JsonWsClient<T5iServerMessage>(wsUrl);
    const cGuest = new JsonWsClient<T5iServerMessage>(wsUrl);
    clients.push(cHost, cGuest);
    await Promise.all([cHost.open(), cGuest.open()]);

    cHost.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'host1', name: 'Host', avatar: '🧠', color: '#06b6d4' } });
    const hostTokMsg = await cHost.waitFor((m) => m.type === 'SESSION_TOKEN') as Extract<T5iServerMessage, { type: 'SESSION_TOKEN' }>;
    assert.ok(hostTokMsg.token.length >= 32, 'Server must issue reconnect token');

    cGuest.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'guest1', name: 'Guest', avatar: '⚡', color: '#34d399' } });
    await cGuest.waitFor((m) => m.type === 'ROOM_STATE' && m.state.players.length === 2);

    cHost.send({ type: 'START_GAME', requestId: 's1' });
    await cHost.waitFor((m) => m.type === 'ROOM_STATE' && m.state.phase === 'QUESTION_ACTIVE');

    // Simulate temporary host network drop + all players temporarily dropped
    cHost.close();
    cGuest.close();
    await new Promise((r) => setTimeout(r, 120));

    // Room MUST still exist with both players preserved
    const info = srv.getRoomInfo(room.code);
    assert.ok(info, 'Empty room after temporary disconnect must remain alive');
    assert.equal(info.playersCount, 2, 'Players must NOT be deleted on temporary disconnect');
    assert.equal(info.hostId, 'host1', 'Host must be preserved inside grace window');

    // Forged token must be REJECTED
    const cAttacker = new JsonWsClient<T5iServerMessage>(wsUrl);
    clients.push(cAttacker);
    await cAttacker.open();
    cAttacker.send({ type: 'RECONNECT', code: room.code, playerId: 'host1', reconnectToken: 'bad_token_123' });
    const errMsg = await cAttacker.waitFor((m) => m.type === 'ERROR');
    assert.equal(errMsg.type, 'ERROR');

    // Valid token reconnect restores host identity without duplicating player
    const cHostBack = new JsonWsClient<T5iServerMessage>(wsUrl);
    clients.push(cHostBack);
    await cHostBack.open();
    cHostBack.send({ type: 'RECONNECT', code: room.code, playerId: 'host1', reconnectToken: hostTokMsg.token });
    const restored = (await cHostBack.waitFor((m) => m.type === 'ROOM_STATE')) as { type: 'ROOM_STATE'; state: T5iRoomState };
    assert.equal(restored.state.players.length, 2, 'Reconnect must NOT create duplicate players');
    assert.equal(restored.state.hostId, 'host1', 'Host identity must be restored');
    assert.equal(restored.state.phase, 'QUESTION_ACTIVE', 'Match phase must be preserved');

    console.log('✅ [2/3] La Respuesta Popular disconnect/reconnect, token verification & empty-room survival passed');
  } finally {
    clients.forEach((c) => c.close());
    await new Promise<void>((r) => httpServer.close(() => r()));
  }
}

async function testRarisimoStabilityAndTokenReconnect() {
  const srv = new RarisimoServer();
  const httpServer = http.createServer();
  httpServer.on('upgrade', (req, socket, head) => {
    srv.wss.handleUpgrade(req, socket, head, (ws) => srv.wss.emit('connection', ws, req));
  });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/rarisimo`;

  const clients: JsonWsClient<RarisimoServerMessage>[] = [];
  try {
    const room = srv.createRoomDirect({ id: 'rh1', name: 'CometaHost', avatar: '⚡' });
    const cHost = new JsonWsClient<RarisimoServerMessage>(wsUrl);
    const cGuest = new JsonWsClient<RarisimoServerMessage>(wsUrl);
    clients.push(cHost, cGuest);
    await Promise.all([cHost.open(), cGuest.open()]);

    cHost.send({ type: 'JOIN_ROOM', roomCode: room.code, playerId: 'rh1', name: 'CometaHost', avatar: '⚡' });
    const tokMsg = (await cHost.waitFor((m) => m.type === 'SESSION_TOKEN')) as Extract<RarisimoServerMessage, { type: 'SESSION_TOKEN' }>;
    assert.ok(tokMsg.token.length >= 32, 'Rarísimo must issue reconnect token');

    const customComet = { color: '#ec4899', core: 'crystal' as const, trail: 'stardust' as const };
    cHost.send({ type: 'UPDATE_COMET', comet: customComet });
    cGuest.send({ type: 'JOIN_ROOM', roomCode: room.code, playerId: 'rg1', name: 'Cometa2', avatar: '💎' });
    await cHost.waitFor((m) => m.type === 'ROOM_STATE' && m.state.players.length === 2);

    // Drop host temporarily
    cHost.close();
    await new Promise((r) => setTimeout(r, 120));

    const info = srv.getRoomInfo(room.code);
    assert.ok(info, 'Room must remain alive after host disconnect');
    assert.equal(info.hostId, 'rh1', 'Host must be preserved inside 2-min grace window');
    assert.equal(info.playersCount, 2, 'Disconnected host must stay a member');

    // Forged token rejected
    const cBad = new JsonWsClient<RarisimoServerMessage>(wsUrl);
    clients.push(cBad);
    await cBad.open();
    cBad.send({ type: 'JOIN_ROOM', roomCode: room.code, playerId: 'rh1', name: 'Impostor', avatar: '🔥', reconnectToken: 'wrong_tok' });
    await cBad.waitFor((m) => m.type === 'ERROR');

    // Valid token reconnect restores host + custom comet without duplicate
    const cBack = new JsonWsClient<RarisimoServerMessage>(wsUrl);
    clients.push(cBack);
    await cBack.open();
    cBack.send({ type: 'JOIN_ROOM', roomCode: room.code, playerId: 'rh1', name: 'CometaHost', avatar: '⚡', reconnectToken: tokMsg.token });
    const restored = (await cBack.waitFor((m) => m.type === 'ROOM_STATE')) as { type: 'ROOM_STATE'; state: RarisimoRoomState };
    assert.equal(restored.state.players.length, 2, 'No duplicate player after reconnect');
    assert.equal(restored.state.hostId, 'rh1', 'Host restored');
    assert.deepEqual(restored.state.players.find((p) => p.id === 'rh1')?.comet, customComet, 'Custom comet preserved across reconnect');

    console.log('✅ [3/3] RARÍSIMO disconnect/reconnect, token verification, host preservation & comet persistence passed');
  } finally {
    clients.forEach((c) => c.close());
    await new Promise<void>((r) => httpServer.close(() => r()));
  }
}

async function run() {
  await testSharedStabilityPolicyAndDepartureHandler();
  await testTop5StabilityAndTokenReconnect();
  await testRarisimoStabilityAndTokenReconnect();
  console.log('\n🎉 ALL MULTIPLAYER STABILITY TESTS PASSED!');
}

run().catch((err) => {
  console.error('❌ Stability test failed:', err);
  process.exit(1);
});
