import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import {
  HOM_ALL_DECADE_IDS,
  HOM_EXCERPT_MAX_SECONDS,
  HomDecadeId,
  HomServerMessage,
} from '../src/types/hitOMiss';
import { HOM_METADATA_CATALOG, countSongsByDecade } from '../src/data/hitOMiss/catalog';
import {
  computeFinalWinners,
  evaluateSkipPenalty,
  evaluateSongGuess,
  selectBalancedSongs,
} from '../src/data/hitOMiss/engine';
import { matchSongArtist, matchSongTitle, normalizeMusicText } from '../src/data/hitOMiss/matcher';
import {
  HomAuthorizedAudioSourceAdapter,
  HitOMissAudioProvider,
  hitOMissAudioProvider,
} from '../server/hitOMissAudioProvider';
import { HitOMissServer } from '../server/hitOMissGameServer';
import {
  buildItunesSearchUrl,
  HitOMissItunesMatcher,
  hitOMissItunesMatcher,
  isAllowedApplePreviewHost,
  scoreItunesCandidate,
} from '../server/hitOMissItunesMatcher';
import { VersionedLocalItunesStore } from '../server/hitOMissItunesStore';

function createSyntheticWavFile(filePath: string, durationSec = 12, freqHz = 440): void {
  const sampleRate = 8000;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * 4000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

type TestResult = { name: string; ok: boolean; error?: string };
const results: TestResult[] = [];

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, error: msg });
    console.error(`FAIL: ${name} -> ${msg}`);
  }
}

function findSongByTitleAndArtist(title: string, artistSubstring: string) {
  const normTitle = normalizeMusicText(title);
  const normArtist = normalizeMusicText(artistSubstring);
  return HOM_METADATA_CATALOG.find(
    (s) =>
      normalizeMusicText(s.title) === normTitle &&
      normalizeMusicText(s.artist).includes(normArtist)
  );
}

class WsTestClient {
  public ws: WebSocket;
  public messages: HomServerMessage[] = [];
  private waiters: Array<{
    pred: (msg: HomServerMessage) => boolean;
    resolve: (msg: HomServerMessage) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString('utf8')) as HomServerMessage;
      this.messages.push(msg);
      for (let i = this.waiters.length - 1; i >= 0; i -= 1) {
        const w = this.waiters[i];
        if (w.pred(msg)) {
          clearTimeout(w.timer);
          this.waiters.splice(i, 1);
          w.resolve(msg);
        }
      }
    });
  }

  public waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', (err) => reject(err));
    });
  }

  public send(payload: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(payload));
  }

  public waitFor<T extends HomServerMessage>(
    pred: (msg: HomServerMessage) => msg is T,
    timeoutMs = 6000,
    label = 'message'
  ): Promise<T> {
    const existing = this.messages.find(pred);
    if (existing) {
      return Promise.resolve(existing);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`Timeout waiting for ${label}`));
      }, timeoutMs);
      this.waiters.push({
        pred: pred as (msg: HomServerMessage) => boolean,
        resolve: resolve as (msg: HomServerMessage) => void,
        reject,
        timer,
      });
    });
  }

  public waitForNext<T extends HomServerMessage>(
    pred: (msg: HomServerMessage) => msg is T,
    timeoutMs = 6000,
    label = 'next message'
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`Timeout waiting for ${label}`));
      }, timeoutMs);
      this.waiters.push({
        pred: pred as (msg: HomServerMessage) => boolean,
        resolve: resolve as (msg: HomServerMessage) => void,
        reject,
        timer,
      });
    });
  }

  public close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return Promise.resolve();
    return new Promise((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

async function runAll() {
  // 1. Catalog integrity checks
  await test('Catalog has >= 550 songs, balanced across all 5 decades (120 each = 600)', () => {
    assert.ok(HOM_METADATA_CATALOG.length >= 600, `Expected >=600, got ${HOM_METADATA_CATALOG.length}`);
    assert.equal(HOM_METADATA_CATALOG.length, 600, `Expected 600, got ${HOM_METADATA_CATALOG.length}`);
    const counts = countSongsByDecade(HOM_METADATA_CATALOG);
    for (const d of HOM_ALL_DECADE_IDS) {
      assert.equal(counts[d], 120, `Decade ${d} expected 120, got ${counts[d]}`);
    }
  });

  await test('All requested iconic & melodic-rap artists are represented in catalog', () => {
    const requiredArtists = [
      'Michael Jackson', 'Madonna', 'Queen', 'Whitney Houston', 'Bon Jovi',
      'Prince', 'Cyndi Lauper', 'a-ha', 'George Michael', "Guns N' Roses",
      'Nirvana', 'Oasis', 'Backstreet Boys', 'Britney Spears', 'Spice Girls',
      '2Pac', 'The Notorious B.I.G.', 'Dr. Dre', 'Snoop Dogg', 'Mariah Carey', 'Radiohead',
      'Eminem', '50 Cent', 'Rihanna', 'Beyoncé', 'Black Eyed Peas', 'Linkin Park',
      'Coldplay', 'Lady Gaga', 'Shakira', 'Nelly Furtado', 'Akon', 'Kanye West', 'Usher', 'Avril Lavigne',
      'Bruno Mars', 'The Weeknd', 'Drake', 'Imagine Dragons', 'Avicii', 'David Guetta',
      'DJ Snake', 'Calvin Harris', 'Ariana Grande', 'Ed Sheeran', 'Travis Scott', 'Kendrick Lamar', 'XXXTentacion',
      'Billie Eilish', 'Dua Lipa', 'Olivia Rodrigo', 'Bad Bunny', 'SZA', 'Sabrina Carpenter', 'Doja Cat',
      'Tyler, The Creator', 'Central Cee',
      'Lil Skies', 'Lil Uzi Vert', 'Juice WRLD', 'Post Malone', 'Lil Peep',
      'Lil Tecca', 'Trippie Redd', 'Polo G', 'Iann Dior', 'The Kid LAROI',
    ];
    for (const artist of requiredArtists) {
      const norm = normalizeMusicText(artist);
      const present = HOM_METADATA_CATALOG.some(
        (s) =>
          normalizeMusicText(s.artist).includes(norm) ||
          s.featuredArtists.some((f) => normalizeMusicText(f).includes(norm))
      );
      assert.ok(present, `Missing requested artist: ${artist}`);
    }
  });

  await test('Catalog has zero duplicate IDs and zero duplicate (artist, title) pairs', () => {
    const ids = new Set<string>();
    const pairs = new Map<string, string>();
    const dupes: string[] = [];
    for (const s of HOM_METADATA_CATALOG) {
      assert.ok(!ids.has(s.id), `Duplicate ID found: ${s.id}`);
      ids.add(s.id);
      const key = `${normalizeMusicText(s.artist)}::${normalizeMusicText(s.title)}`;
      if (pairs.has(key)) {
        dupes.push(`${s.artist} - ${s.title} (${s.decade} vs ${pairs.get(key)})`);
      }
      pairs.set(key, s.decade);
    }
    assert.equal(dupes.length, 0, `Duplicate songs found: ${dupes.join('; ')}`);
  });

  await test('All catalog songs have valid decade years, <=10s excerpt, and no fabricated URLs', () => {
    const ranges: Record<HomDecadeId, [number, number]> = {
      '1980s': [1980, 1989],
      '1990s': [1990, 1999],
      '2000s': [2000, 2009],
      '2010s': [2010, 2019],
      '2020s': [2020, 2026],
    };
    for (const s of HOM_METADATA_CATALOG) {
      const [minY, maxY] = ranges[s.decade];
      assert.ok(
        s.year >= minY && s.year <= maxY,
        `Year out of range for ${s.artist} - ${s.title}: ${s.year} not in [${minY}, ${maxY}]`
      );
      const dur = s.excerptEndSec - s.excerptStartSec;
      assert.ok(
        dur > 0 && dur <= HOM_EXCERPT_MAX_SECONDS,
        `Excerpt duration invalid for ${s.id}: ${dur}`
      );
      assert.equal(s.playbackSource, null, `Metadata catalog must not fabricate playbackSource for ${s.id}`);
      assert.equal(s.playbackAvailability, 'REQUIRES_AUTHORIZED_SOURCE');
    }
  });

  await test('All 6 reference tracks exist in catalog', () => {
    const refs: Array<[string, string]> = [
      ['Where Is the Love?', 'Black Eyed Peas'],
      ['Toxic', 'Britney Spears'],
      ['Demons', 'Imagine Dragons'],
      ['Middle', 'DJ Snake'],
      ['Sideline Watching', 'Lil Uzi Vert'],
      ['Lust', 'Lil Skies'],
    ];
    for (const [title, artist] of refs) {
      const found = findSongByTitleAndArtist(title, artist);
      assert.ok(found, `Reference track missing: ${title} - ${artist}`);
    }
  });

  // 2. Balanced selection
  await test('selectBalancedSongs distributes evenly and avoids repeats across 5/10/20/30/50 rounds', () => {
    for (const count of [5, 10, 20, 30, 50]) {
      const picked = selectBalancedSongs(HOM_METADATA_CATALOG, [...HOM_ALL_DECADE_IDS], count);
      assert.equal(picked.length, count);
      const uniqueIds = new Set(picked.map((s) => s.id));
      assert.equal(uniqueIds.size, count, `Duplicates detected in ${count}-round selection`);
      const byDecade = countSongsByDecade(picked);
      const expectedPerDecade = count / 5;
      for (const d of HOM_ALL_DECADE_IDS) {
        assert.equal(byDecade[d], expectedPerDecade, `Expected ${expectedPerDecade} for ${d} in ${count} rounds`);
      }
    }

    const subset = selectBalancedSongs(HOM_METADATA_CATALOG, ['1990s', '2020s'], 10);
    assert.equal(subset.length, 10);
    const subCounts = countSongsByDecade(subset);
    assert.equal(subCounts['1990s'], 5);
    assert.equal(subCounts['2020s'], 5);
    assert.equal(subCounts['1980s'], 0);

    // Anti-streak + recent-match avoidance checks
    const match1 = selectBalancedSongs(HOM_METADATA_CATALOG, [...HOM_ALL_DECADE_IDS], 20);
    for (let i = 1; i < match1.length; i += 1) {
      assert.notEqual(
        normalizeMusicText(match1[i].artist),
        normalizeMusicText(match1[i - 1].artist),
        'Consecutive songs should not share the same artist'
      );
    }
    const recentIds = new Set(match1.map((s) => s.id));
    const match2 = selectBalancedSongs(
      HOM_METADATA_CATALOG,
      [...HOM_ALL_DECADE_IDS],
      20,
      new Set(),
      Math.random,
      recentIds
    );
    const overlap = match2.filter((s) => recentIds.has(s.id)).length;
    assert.equal(overlap, 0, `Expected 0 overlap with recent match when pool has 600 songs, got ${overlap}`);
  });

  // 3. Matcher tests
  await test('Matcher handles case, accents, punctuation, articles, aliases, featured artists, and typos', () => {
    const whereIs = findSongByTitleAndArtist('Where Is the Love?', 'Black Eyed Peas')!;
    assert.equal(matchSongTitle('where is the love', whereIs).matched, true);
    assert.equal(matchSongTitle('WHERE IS THE LOVE?', whereIs).matched, true);
    assert.equal(matchSongArtist('the black eyed peas', whereIs).matched, true);
    assert.equal(matchSongArtist('Black Eyed Peas', whereIs).matched, true);
    assert.equal(matchSongArtist('BEP', whereIs).matched, true);

    const middle = findSongByTitleAndArtist('Middle', 'DJ Snake')!;
    assert.equal(matchSongArtist('DJ Snake', middle).matched, true);
    assert.equal(matchSongArtist('DJ Snake feat. Bipolar Sunshine', middle).matched, true);
    assert.equal(matchSongArtist('Bipolar Sunshine', middle).matched, true);

    const demons = findSongByTitleAndArtist('Demons', 'Imagine Dragons')!;
    assert.equal(matchSongTitle('demnos', demons).matched, true, 'Transposition typo should match');

    const lust = findSongByTitleAndArtist('Lust', 'Lil Skies')!;
    assert.equal(matchSongTitle('LUST.', lust).matched, true);
    assert.equal(matchSongTitle('last', lust).matched, false, 'Short word substitution last vs lust must NOT match');
    assert.equal(matchSongTitle('list', lust).matched, false, 'Short word substitution list vs lust must NOT match');

    const toxic = findSongByTitleAndArtist('Toxic', 'Britney Spears')!;
    assert.equal(matchSongTitle('halo', toxic).matched, false);
    assert.equal(matchSongArtist('Madonna', toxic).matched, false);
    assert.equal(matchSongArtist('Britny Spears', toxic).matched, true, 'Minor artist typo should match');
  });

  // 4. Scoring & skip penalty tests
  await test('Scoring awards +1 artist, +5 title, +6 combined, never double-awards', () => {
    const song = findSongByTitleAndArtist('Toxic', 'Britney Spears')!;

    // Artist only
    const r1 = evaluateSongGuess({
      song,
      artistText: 'Britney Spears',
      titleText: 'wrong',
      alreadyArtistCorrect: false,
      alreadyTitleCorrect: false,
      alreadySkipped: false,
      previousPointsEarned: 0,
    });
    assert.equal(r1.kind, 'ARTIST_ONLY');
    assert.equal(r1.pointsDelta, 1);
    assert.equal(r1.totalRoundPoints, 1);

    // Repeating artist again awards 0
    const r1Repeat = evaluateSongGuess({
      song,
      artistText: 'Britney Spears',
      alreadyArtistCorrect: r1.artistNowCorrect,
      alreadyTitleCorrect: r1.titleNowCorrect,
      alreadySkipped: false,
      previousPointsEarned: r1.totalRoundPoints,
    });
    assert.equal(r1Repeat.pointsDelta, 0);
    assert.equal(r1Repeat.totalRoundPoints, 1);

    // Then guessing title awards +5 -> total +6
    const r2 = evaluateSongGuess({
      song,
      titleText: 'Toxic',
      alreadyArtistCorrect: r1.artistNowCorrect,
      alreadyTitleCorrect: r1.titleNowCorrect,
      alreadySkipped: false,
      previousPointsEarned: r1.totalRoundPoints,
    });
    assert.equal(r2.kind, 'TITLE_ONLY');
    assert.equal(r2.pointsDelta, 5);
    assert.equal(r2.totalRoundPoints, 6);

    // Both at once awards +6
    const both = evaluateSongGuess({
      song,
      artistText: 'Britney Spears',
      titleText: 'Toxic',
      alreadyArtistCorrect: false,
      alreadyTitleCorrect: false,
      alreadySkipped: false,
      previousPointsEarned: 0,
    });
    assert.equal(both.kind, 'BOTH_CORRECT');
    assert.equal(both.pointsDelta, 6);
    assert.equal(both.totalRoundPoints, 6);

    // Title first (+5), then artist (+1) -> total +6
    const tFirst = evaluateSongGuess({
      song,
      titleText: 'toxic',
      alreadyArtistCorrect: false,
      alreadyTitleCorrect: false,
      alreadySkipped: false,
      previousPointsEarned: 0,
    });
    assert.equal(tFirst.pointsDelta, 5);
    const aAfter = evaluateSongGuess({
      song,
      artistText: 'britney spears',
      alreadyArtistCorrect: tFirst.artistNowCorrect,
      alreadyTitleCorrect: tFirst.titleNowCorrect,
      alreadySkipped: false,
      previousPointsEarned: tFirst.totalRoundPoints,
    });
    assert.equal(aAfter.pointsDelta, 1);
    assert.equal(aAfter.totalRoundPoints, 6);
  });

  await test('Skip penalty applies -1/-2/-3 once and never penalizes audio errors', () => {
    for (const pen of [-1, -2, -3] as const) {
      const first = evaluateSkipPenalty({
        configuredPenalty: pen,
        alreadySkipped: false,
        alreadyCompleted: false,
        audioErrorOccurred: false,
        previousPointsEarned: 1,
      });
      assert.equal(first.accepted, true);
      assert.equal(first.pointsDelta, pen);
      assert.equal(first.totalRoundPoints, 1 + pen);

      const second = evaluateSkipPenalty({
        configuredPenalty: pen,
        alreadySkipped: true,
        alreadyCompleted: true,
        audioErrorOccurred: false,
        previousPointsEarned: first.totalRoundPoints,
      });
      assert.equal(second.accepted, false);
      assert.equal(second.pointsDelta, 0);

      const audioErr = evaluateSkipPenalty({
        configuredPenalty: pen,
        alreadySkipped: false,
        alreadyCompleted: false,
        audioErrorOccurred: true,
        previousPointsEarned: 0,
      });
      assert.equal(audioErr.accepted, true);
      assert.equal(audioErr.pointsDelta, 0);
    }
  });

  await test('computeFinalWinners supports individual/team winners and ties', () => {
    const tieRes = computeFinalWinners(
      'INDIVIDUAL',
      [
        { id: 'p1', name: 'A', avatar: '', color: '', teamId: null, score: 12, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0, isHost: true, isConnected: true, isManual: false },
        { id: 'p2', name: 'B', avatar: '', color: '', teamId: null, score: 12, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0, isHost: false, isConnected: true, isManual: false },
      ],
      []
    );
    assert.equal(tieRes.isTie, true);
    assert.deepEqual(tieRes.winningPlayerIds, ['p1', 'p2']);

    const teamRes = computeFinalWinners(
      'TEAM',
      [
        { id: 'p1', name: 'A', avatar: '', color: '', teamId: 't1', score: 6, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0, isHost: true, isConnected: true, isManual: false },
        { id: 'p2', name: 'B', avatar: '', color: '', teamId: 't2', score: 10, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0, isHost: false, isConnected: true, isManual: false },
      ],
      [
        { id: 't1', name: 'One', color: '#fff', score: 6, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0 },
        { id: 't2', name: 'Two', color: '#000', score: 10, artistHits: 0, titleHits: 0, perfectHits: 0, skipsCount: 0 },
      ]
    );
    assert.equal(teamRes.isTie, false);
    assert.deepEqual(teamRes.winningTeamIds, ['t2']);
    assert.deepEqual(teamRes.winningPlayerIds, ['p2']);
  });

  // 5. Audio provider security checks
  await test('Audio provider stays honestly unconfigured (0 playable) and blocks invalid tokens & SSRF', async () => {
    const provider = new HitOMissAudioProvider();
    await provider.initialize();
    const status = provider.getCatalogStatus();
    assert.equal(status.hasAuthorizedAudio, false);
    assert.equal(status.playableSongsCount, 0);
    assert.equal(status.totalMetadataSongs, 600);
    assert.equal(status.commercialMetadataSongsCount, 600);
    assert.equal(status.commercialPlayableCount, 0);
    assert.equal(status.freePlayableCatalogCount, 0);
    assert.equal(status.unavailableSongsCount, 600);
    assert.equal(status.providerMode, 'unconfigured');

    // Invalid stream token -> 404
    let statusCode = 0;
    const mockReq = { params: { token: 'invalid-token' }, headers: {} } as any;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
      end() {
        return this;
      },
    } as any;
    await provider.handleAudioStreamRequest(mockReq, mockRes);
    assert.equal(statusCode, 404);

    // SSRF manifest URL rejection (http://localhost / private IP)
    const prevManifest = process.env.HITOMISS_AUDIO_MANIFEST_URL;
    try {
      process.env.HITOMISS_AUDIO_MANIFEST_URL = 'http://127.0.0.1:9999/secret';
      const ssrfProvider = new HitOMissAudioProvider();
      await ssrfProvider.initialize();
      assert.equal(ssrfProvider.getCatalogStatus().playableSongsCount, 0);
    } finally {
      if (prevManifest === undefined) delete process.env.HITOMISS_AUDIO_MANIFEST_URL;
      else process.env.HITOMISS_AUDIO_MANIFEST_URL = prevManifest;
    }
  });

  // 5b. iTunes Search API matcher unit tests (offline deterministic)
  await test('iTunes matcher builds official ES query URL, rejects karaoke/live/remix/covers, and never authorizes previews', () => {
    const url = new URL(buildItunesSearchUrl('Britney Spears Toxic'));
    assert.equal(url.origin + url.pathname, 'https://itunes.apple.com/search');
    assert.equal(url.searchParams.get('country'), 'ES');
    assert.equal(url.searchParams.get('media'), 'music');
    assert.equal(url.searchParams.get('entity'), 'song');
    assert.equal(url.searchParams.get('limit'), '10');
    assert.equal(url.searchParams.get('term'), 'Britney Spears Toxic');

    const toxic = findSongByTitleAndArtist('Toxic', 'Britney Spears')!;
    const original = scoreItunesCandidate(
      {
        trackId: 251948354,
        kind: 'song',
        trackName: 'Toxic',
        artistName: 'Britney Spears',
        collectionName: 'In the Zone',
        releaseDate: '2003-11-12T12:00:00Z',
        previewUrl: 'https://audio-ssl.itunes.apple.com/example.m4a',
      },
      toxic
    )!;
    const karaoke = scoreItunesCandidate(
      {
        trackId: 999,
        kind: 'song',
        trackName: 'Toxic (Karaoke Version)',
        artistName: 'Party Tribute',
        collectionName: 'Karaoke Hits',
        releaseDate: '2015-01-01T12:00:00Z',
        previewUrl: 'https://audio-ssl.itunes.apple.com/karaoke.m4a',
      },
      toxic
    )!;
    const remix = scoreItunesCandidate(
      {
        trackId: 888,
        kind: 'song',
        trackName: 'Toxic (Club Remix)',
        artistName: 'Britney Spears',
        collectionName: 'Toxic Remixes',
        releaseDate: '2004-03-01T12:00:00Z',
        previewUrl: 'https://audio-ssl.itunes.apple.com/remix.m4a',
      },
      toxic
    )!;

    assert.equal(original.disqualifiedReason, null);
    assert.ok(karaoke.disqualifiedReason, 'Karaoke/tribute track must be disqualified');
    assert.ok(remix.disqualifiedReason, 'Remix track must be disqualified');

    const record = hitOMissItunesMatcher.buildRecordFromCandidates(
      toxic,
      'Britney Spears Toxic',
      [original, karaoke, remix]
    );
    assert.equal(record.status, 'MATCHED_WITH_PREVIEW');
    assert.equal(record.authorizedForTriviaPlayback, false);
    assert.equal(record.catalogYear, 2003);
    assert.equal(record.catalogDecade, '2000s');

    const summary = hitOMissItunesMatcher.getDiagnosticsSummary();
    assert.equal(summary.totalCatalogSongs, 600);
    assert.equal(summary.authorizedForGameplayCount, 0);
    assert.equal(typeof summary.validatedPreviewCount, 'number');
    assert.equal(typeof summary.previewErrorCount, 'number');
    assert.equal(typeof summary.previewNotTestedCount, 'number');
    assert.equal(typeof summary.browserPlaybackTestedCount, 'number');
    assert.equal(typeof summary.browserPlaybackSupportedCount, 'number');
    assert.equal(typeof summary.browserPlaybackErrorCount, 'number');
  });

  await test('iTunes storefront allowlist and preview host SSRF guard block unsafe targets', () => {
    const usUrl = new URL(buildItunesSearchUrl('Lil Uzi Vert Sideline Watching', 'US'));
    assert.equal(usUrl.searchParams.get('country'), 'US');
    const gbUrl = new URL(buildItunesSearchUrl('Oasis Wonderwall', 'GB'));
    assert.equal(gbUrl.searchParams.get('country'), 'GB');
    const fallbackUrl = new URL(buildItunesSearchUrl('Test', 'XX' as any));
    assert.equal(fallbackUrl.searchParams.get('country'), 'ES');

    // Allowed official Apple HTTPS preview hosts
    assert.equal(isAllowedApplePreviewHost('https://audio-ssl.itunes.apple.com/itunes-assets/test.m4a'), true);
    assert.equal(isAllowedApplePreviewHost('https://itunes.apple.com/test.m4p'), true);
    assert.equal(isAllowedApplePreviewHost('https://is1-ssl.mzstatic.com/audio/test.m4a'), true);

    // Rejected unsafe or non-Apple URLs
    assert.equal(isAllowedApplePreviewHost('http://audio-ssl.itunes.apple.com/test.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('https://evil.example/audio.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('https://127.0.0.1/audio.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('https://localhost/audio.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('https://user:pass@audio-ssl.itunes.apple.com/test.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('https://itunes.apple.com.evil.example/test.m4a'), false);
    assert.equal(isAllowedApplePreviewHost('not-a-url'), false);
  });

  // 6. Live WebSocket multiplayer server tests (+ HTTP /api/hit-o-miss/audio/:token route)
  const homServer = new HitOMissServer();
  const httpServer = http.createServer((req, res) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath.startsWith('/api/hit-o-miss/audio/')) {
      const token = urlPath.slice('/api/hit-o-miss/audio/'.length);
      const mockReq = { params: { token }, headers: req.headers } as any;
      const expressRes = Object.assign(res, {
        status(code: number) {
          res.statusCode = code;
          return res;
        },
        json(body: unknown) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
          return res;
        },
      }) as any;
      void hitOMissAudioProvider.handleAudioStreamRequest(mockReq, expressRes);
      return;
    }
    res.statusCode = 404;
    res.end();
  });
  httpServer.on('upgrade', (req, socket, head) => {
    if (req.url === '/ws/hit-o-miss') {
      homServer.wss.handleUpgrade(req, socket, head, (ws) => {
        homServer.wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const port = (httpServer.address() as AddressInfo).port;
  const wsUrl = `ws://127.0.0.1:${port}/ws/hit-o-miss`;

  try {
    await test('WS: room capacity max 10 players (11th rejected)', async () => {
      const room = homServer.createRoomDirect({ id: 'host1', name: 'Host', avatar: '🎧', color: '#22d3ee' });
      const clients: WsTestClient[] = [];
      for (let i = 1; i <= 10; i += 1) {
        const c = new WsTestClient(wsUrl);
        await c.waitOpen();
        clients.push(c);
        c.send({
          type: 'JOIN_ROOM',
          code: room.code,
          player: { id: i === 1 ? 'host1' : `p${i}`, name: `Player ${i}` },
        });
        await c.waitFor((m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN');
      }
      const extra = new WsTestClient(wsUrl);
      await extra.waitOpen();
      extra.send({
        type: 'JOIN_ROOM',
        code: room.code,
        player: { id: 'p11', name: 'Overflow' },
      });
      const errMsg = await extra.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'ERROR' }> => m.type === 'ERROR'
      );
      assert.equal(errMsg.code, 'ROOM_FULL');
      await extra.close();
      await Promise.all(clients.map((c) => c.close()));
    });

    await test('WS MULTI: strict anti-leak privacy, private feedback, skip affects only skipper, and reconnect preserves score', async () => {
      const room = homServer.createRoomDirect({ id: 'h_priv', name: 'Host', avatar: '🎧', color: '#22d3ee' }, {
        totalRounds: 5,
        answerTimerSeconds: 30,
        skipPenalty: -2,
        deviceMode: 'MULTI',
        gameMode: 'INDIVIDUAL',
        allowDemoWithoutAudio: true,
      });

      const host = new WsTestClient(wsUrl);
      const guest = new WsTestClient(wsUrl);
      await host.waitOpen();
      await guest.waitOpen();

      host.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'h_priv', name: 'Host' } });
      guest.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'g_priv', name: 'Guest' } });

      const hostTok = await host.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN'
      );
      await guest.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN'
      );

      host.send({ type: 'START_GAME', mode: 'DEMO_NO_AUDIO', requestId: 'req_start_1' });

      const activeStateMsg = await guest.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_ACTIVE',
        6000,
        'ROUND_ACTIVE'
      );

      // Inspect internal song purely to verify NO leak (identity OR era/year/genre) in public payload
      const activeSong = (room as any).activeRound.song;
      const activeRoundPub = activeStateMsg.state.activeRound as unknown as Record<string, unknown>;
      assert.equal('decade' in activeRoundPub, false, 'Public activeRound MUST NOT expose decade!');
      assert.equal('year' in activeRoundPub, false, 'Public activeRound MUST NOT expose year!');
      assert.equal('genre' in activeRoundPub, false, 'Public activeRound MUST NOT expose genre!');
      assert.equal('country' in activeRoundPub, false, 'Public activeRound MUST NOT expose country!');
      const serialized = JSON.stringify(activeRoundPub);
      assert.ok(!serialized.includes(activeSong.title), 'Public activeRound leaked official title!');
      assert.ok(!serialized.includes(activeSong.artist), 'Public activeRound leaked official artist!');
      assert.ok(!serialized.includes(activeSong.decade), 'Public activeRound leaked decade string!');
      if (activeRoundPub.demoClue) {
        const clue = activeRoundPub.demoClue as Record<string, unknown>;
        assert.equal('year' in clue, false, 'demoClue must not expose release year!');
        assert.equal('genre' in clue, false, 'demoClue must not expose genre!');
        assert.equal('country' in clue, false, 'demoClue must not expose country!');
      }
      const roundId = activeStateMsg.state.activeRound!.roundId;

      // Host guesses ARTIST_ONLY -> feedback must have officialTitle === null & artwork === null
      const hostFbPromise = host.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'GUESS_FEEDBACK' }> => m.type === 'GUESS_FEEDBACK'
      );
      host.send({
        type: 'SUBMIT_GUESS',
        roundId,
        artistText: activeSong.artist,
        titleText: 'completely wrong guess xyz',
        requestId: 'req_artist_1',
      });
      const hostFb = await hostFbPromise;
      assert.equal(hostFb.feedback.kind, 'ARTIST_ONLY');
      assert.equal(hostFb.feedback.pointsAwarded, 1);
      assert.equal(hostFb.feedback.officialTitle, null);
      assert.equal(hostFb.feedback.artwork, null);

      // Guest must NOT have received host's GUESS_FEEDBACK
      const guestSawHostFeedback = guest.messages.some((m) => m.type === 'GUESS_FEEDBACK');
      assert.equal(guestSawHostFeedback, false, 'Guest received another player private GUESS_FEEDBACK!');

      // Guest skips -> only guest gets -2 and round stays active because host isn't finished
      const guestSkipPromise = guest.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'GUESS_FEEDBACK' }> => m.type === 'GUESS_FEEDBACK'
      );
      guest.send({ type: 'SKIP_ROUND', roundId, requestId: 'req_skip_1' });
      const guestSkip = await guestSkipPromise;
      assert.equal(guestSkip.feedback.kind, 'SKIPPED');
      assert.equal(guestSkip.feedback.pointsAwarded, -2);
      assert.equal(room.phase, 'ROUND_ACTIVE', 'Round should remain active for host after guest skips');

      // Reconnect host and verify score (+1) and progress preserved
      await host.close();
      const host2 = new WsTestClient(wsUrl);
      await host2.waitOpen();
      const reconnectedPromise = host2.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> => m.type === 'ROOM_STATE'
      );
      host2.send({
        type: 'RECONNECT',
        code: room.code,
        playerId: 'h_priv',
        reconnectToken: hostTok.token,
      });
      const reconnected = await reconnectedPromise;
      const hostPlayer = reconnected.state.players.find((p) => p.id === 'h_priv')!;
      assert.equal(hostPlayer.score, 1);
      assert.equal(reconnected.state.activeRound!.myProgress.artistCorrect, true);
      assert.equal(reconnected.state.activeRound!.myProgress.titleCorrect, false);

      // Now host finishes by guessing title -> +5 (total +6) -> triggers ROUND_REVEAL
      const revealPromise = guest.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_REVEAL'
      );
      host2.send({
        type: 'SUBMIT_GUESS',
        roundId,
        titleText: activeSong.title,
        requestId: 'req_title_1',
      });
      const revealMsg = await revealPromise;
      assert.equal(revealMsg.state.lastReveal!.title, activeSong.title);
      const finalHost = revealMsg.state.players.find((p) => p.id === 'h_priv')!;
      const finalGuest = revealMsg.state.players.find((p) => p.id === 'g_priv')!;
      assert.equal(finalHost.score, 6);
      assert.equal(finalGuest.score, -2);

      await Promise.all([host2.close(), guest.close()]);
    });

    await test('WS SHARED: each player receives a fresh unused song per turn and demoClue is hidden in SHARED_HANDOFF', async () => {
      const room = homServer.createRoomDirect({ id: 'h_sh', name: 'Host', avatar: '🎧', color: '#22d3ee' }, {
        totalRounds: 5,
        deviceMode: 'SHARED',
        allowDemoWithoutAudio: true,
      });

      const host = new WsTestClient(wsUrl);
      await host.waitOpen();
      host.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'h_sh', name: 'Host' } });
      await host.waitFor((m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN');

      host.send({ type: 'ADD_MANUAL_PLAYER', name: 'Invitado', requestId: 'req_add_m1' });
      await host.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.players.length === 2
      );

      host.send({ type: 'START_GAME', mode: 'DEMO_NO_AUDIO', requestId: 'req_sh_start' });
      const handoff1 = await host.waitFor(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.phase === 'SHARED_HANDOFF'
      );
      assert.equal(handoff1.state.activeRound!.demoClue, null, 'demoClue must stay hidden during SHARED_HANDOFF');
      const roundId = handoff1.state.activeRound!.roundId;
      const p1Id = handoff1.state.activeRound!.sharedActivePlayerId!;
      const song1Id = (room as any).activeRound.song.id;

      // Start turn 1
      const active1Promise = host.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_ACTIVE'
      );
      host.send({ type: 'BEGIN_SHARED_TURN', roundId, playerId: p1Id, requestId: 'req_sh_t1' });
      const active1 = await active1Promise;
      assert.ok(active1.state.activeRound!.demoClue, 'demoClue should appear once turn is ROUND_ACTIVE');

      // Skip turn 1 -> advances to SHARED_HANDOFF for player 2 with a FRESH song
      const handoff2Promise = host.waitForNext(
        (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
          m.type === 'ROOM_STATE' && m.state.phase === 'SHARED_HANDOFF'
      );
      host.send({ type: 'SKIP_ROUND', roundId, forPlayerId: p1Id, requestId: 'req_sh_skip1' });
      const handoff2 = await handoff2Promise;
      const song2Id = (room as any).activeRound.song.id;
      assert.notEqual(song1Id, song2Id, 'SHARED mode MUST assign a fresh unused song for the next player!');
      assert.equal(handoff2.state.lastReveal!.songId, song1Id);
      assert.equal(handoff2.state.activeRound!.demoClue, null);

      await host.close();
    });

    await test('E2E AUTHORIZED_AUDIO: adapter plugin -> random queue -> opaque 10s stream -> error protection/retry -> +6 -> reveal -> next random song & token revocation', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hom-auth-test-'));
      const songsForTest = [
        findSongByTitleAndArtist('Billie Jean', 'Michael Jackson')!,
        findSongByTitleAndArtist('Toxic', 'Britney Spears')!,
        findSongByTitleAndArtist('Save Your Tears', 'The Weeknd')!,
      ];
      const allowedIds = new Set(songsForTest.map((s) => s.id));
      const testAdapter: HomAuthorizedAudioSourceAdapter = {
        id: 'test-synthetic',
        label: 'Test Authorized Synthetic WAV',
        async load() {
          return {
            tracks: songsForTest.map((s, idx) => {
              const filePath = path.join(tmpDir, `${s.id}.wav`);
              createSyntheticWavFile(filePath, 12, 330 + idx * 110);
              return {
                songId: s.id,
                kind: 'local' as const,
                sourceLabel: 'test-synthetic',
                licenseNote: 'Synthetic test tone (no copyright)',
                localFilePath: filePath,
                mimeType: 'audio/wav',
                excerptStartSec: 0,
                excerptEndSec: 10,
              };
            }),
          };
        },
      };

      const prevEnvDir = process.env.HITOMISS_LOCAL_AUDIO_DIR;
      process.env.HITOMISS_LOCAL_AUDIO_DIR = tmpDir;
      hitOMissAudioProvider.registerAdapter(testAdapter);
      await hitOMissAudioProvider.reload();

      try {
        const status = hitOMissAudioProvider.getCatalogStatus();
        assert.equal(status.hasAuthorizedAudio, true);
        assert.equal(status.commercialPlayableCount, 3);
        assert.equal(status.unavailableSongsCount, 597);
        assert.equal(hitOMissItunesMatcher.getDiagnosticsSummary().authorizedForGameplayCount, 0);

        const room = homServer.createRoomDirect(
          { id: 'h_auth', name: 'Host', avatar: '🎧', color: '#22d3ee' },
          {
            totalRounds: 3,
            answerTimerSeconds: 30,
            skipPenalty: -2,
            deviceMode: 'MULTI',
            gameMode: 'INDIVIDUAL',
            allowDemoWithoutAudio: false,
          }
        );

        const host = new WsTestClient(wsUrl);
        const guest = new WsTestClient(wsUrl);
        await host.waitOpen();
        await guest.waitOpen();

        host.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'h_auth', name: 'Host' } });
        guest.send({ type: 'JOIN_ROOM', code: room.code, player: { id: 'g_auth', name: 'Guest' } });
        await host.waitFor((m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN');
        await guest.waitFor((m): m is Extract<HomServerMessage, { type: 'SESSION_TOKEN' }> => m.type === 'SESSION_TOKEN');

        host.send({ type: 'START_GAME', mode: 'AUTHORIZED_AUDIO', requestId: 'req_auth_start' });
        const round1State = await host.waitFor(
          (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
            m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_ACTIVE',
          6000,
          'AUTH ROUND_ACTIVE 1'
        );

        const ar1 = round1State.state.activeRound!;
        assert.equal(ar1.sessionMode, 'AUTHORIZED_AUDIO');
        assert.equal(ar1.audioAvailable, true);
        assert.equal(ar1.demoClue, null);
        assert.ok(ar1.audioStreamPath && /^\/api\/hit-o-miss\/audio\/[a-f0-9]{40}$/.test(ar1.audioStreamPath));
        const song1 = (room as any).activeRound.song;
        assert.ok(allowedIds.has(song1.id), 'Selected song MUST come strictly from authorized audio pool!');
        assert.ok(!JSON.stringify(ar1).includes(song1.title), 'No title leak before reveal!');
        assert.ok(!JSON.stringify(ar1).includes(song1.artist), 'No artist leak before reveal!');

        // Press Play -> receive PLAYBACK_GRANTED capped <= 10s
        const grantPromise = host.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'PLAYBACK_GRANTED' }> => m.type === 'PLAYBACK_GRANTED'
        );
        host.send({ type: 'REGISTER_EXCERPT_PLAY', roundId: ar1.roundId, requestId: 'req_play_1' });
        const grant = await grantPromise;
        assert.ok(grant.excerptEndSec - grant.excerptStartSec <= HOM_EXCERPT_MAX_SECONDS);
        assert.ok(grant.endsAt - grant.startedAt <= HOM_EXCERPT_MAX_SECONDS * 1000);

        // Fetch real HTTP audio stream with Range header (proves real 206 byte-range streaming & no-store privacy)
        const rangeRes = await fetch(`http://127.0.0.1:${port}${ar1.audioStreamPath}`, {
          headers: { Range: 'bytes=0-1023' },
        });
        assert.equal(rangeRes.status, 206);
        assert.equal(rangeRes.headers.get('content-type'), 'audio/wav');
        assert.equal(rangeRes.headers.get('cache-control'), 'no-store, private');
        assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes');
        const rangeBytes = await rangeRes.arrayBuffer();
        assert.equal(rangeBytes.byteLength, 1024);

        // Duplicate Play press rejected
        const dupPlayErrPromise = host.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'ERROR' }> => m.type === 'ERROR'
        );
        host.send({ type: 'REGISTER_EXCERPT_PLAY', roundId: ar1.roundId, requestId: 'req_play_dup' });
        const dupErr = await dupPlayErrPromise;
        assert.equal(dupErr.code, 'EXCERPT_ALREADY_PLAYED');

        // Guest plays, hits transient error -> protected retry allowed & skip gives 0 penalty!
        const guestGrantPromise = guest.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'PLAYBACK_GRANTED' }> => m.type === 'PLAYBACK_GRANTED'
        );
        guest.send({ type: 'REGISTER_EXCERPT_PLAY', roundId: ar1.roundId, requestId: 'req_g_play_1' });
        await guestGrantPromise;
        guest.send({ type: 'REPORT_AUDIO_ERROR', roundId: ar1.roundId, reason: 'Red lenta' });
        const retryGrantPromise = guest.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'PLAYBACK_GRANTED' }> => m.type === 'PLAYBACK_GRANTED'
        );
        guest.send({ type: 'REGISTER_EXCERPT_PLAY', roundId: ar1.roundId, requestId: 'req_g_play_retry' });
        await retryGrantPromise;
        const guestSkipFbPromise = guest.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'GUESS_FEEDBACK' }> => m.type === 'GUESS_FEEDBACK'
        );
        guest.send({ type: 'SKIP_ROUND', roundId: ar1.roundId, requestId: 'req_g_skip_safe' });
        const guestSkipFb = await guestSkipFbPromise;
        assert.equal(guestSkipFb.feedback.pointsAwarded, 0, 'Audio error MUST protect player from skip penalty!');

        // Host answers both -> +6 -> ROUND_REVEAL
        const revealPromise = host.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
            m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_REVEAL'
        );
        host.send({
          type: 'SUBMIT_GUESS',
          roundId: ar1.roundId,
          artistText: song1.artist,
          titleText: song1.title,
          requestId: 'req_auth_both',
        });
        const reveal = await revealPromise;
        assert.equal(reveal.state.lastReveal!.title, song1.title);
        assert.equal(reveal.state.lastReveal!.artist, song1.artist);
        assert.equal(reveal.state.players.find((p) => p.id === 'h_auth')!.score, 6);
        assert.equal(reveal.state.players.find((p) => p.id === 'g_auth')!.score, 0);

        // Next random song -> different song + old audio token revoked (404)
        const round2Promise = host.waitForNext(
          (m): m is Extract<HomServerMessage, { type: 'ROOM_STATE' }> =>
            m.type === 'ROOM_STATE' && m.state.phase === 'ROUND_ACTIVE' && m.state.currentRound === 2
        );
        host.send({ type: 'NEXT_ROUND', requestId: 'req_auth_next' });
        const round2State = await round2Promise;
        const song2 = (room as any).activeRound.song;
        assert.ok(allowedIds.has(song2.id));
        assert.notEqual(song1.id, song2.id, 'Next round MUST select a different unused authorized song!');
        const oldTokenRes = await fetch(`http://127.0.0.1:${port}${ar1.audioStreamPath}`);
        assert.equal(oldTokenRes.status, 404, 'Previous round audio token MUST be revoked!');

        await Promise.all([host.close(), guest.close()]);
      } finally {
        if (prevEnvDir === undefined) delete process.env.HITOMISS_LOCAL_AUDIO_DIR;
        else process.env.HITOMISS_LOCAL_AUDIO_DIR = prevEnvDir;
        (hitOMissAudioProvider as any).adapters = [];
        await hitOMissAudioProvider.reload();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
    await test('Persistence: v1->v2 migration, 600-record import, restart, anti-rollback & crash recovery', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hom-itunes-store-test-'));
      try {
        const makeRecord = (song: (typeof HOM_METADATA_CATALOG)[number], idx: number, overrides: Record<string, unknown> = {}) => ({
          songId: song.id,
          catalogTitle: song.title,
          catalogArtist: song.artist,
          catalogYear: song.year,
          catalogDecade: song.decade,
          status: idx < 591 ? 'MATCHED_WITH_PREVIEW' : 'NO_MATCH',
          reviewStatus: idx < 571 ? 'VERIFIED' : idx < 591 ? 'AMBIGUOUS' : 'UNMATCHED',
          trackId: idx < 591 ? 1000000 + idx : null,
          matchedTrackName: idx < 591 ? song.title : null,
          matchedArtistName: idx < 591 ? song.artist : null,
          matchedCollectionName: idx < 591 ? song.albumRef ?? 'Album' : null,
          itunesReleaseDate: idx < 591 ? `${song.year}-01-01T00:00:00Z` : null,
          itunesReleaseYear: idx < 591 ? song.year : null,
          reissueDetected: false,
          artworkUrl100: idx < 591 ? 'https://is1-ssl.mzstatic.com/image/thumb/art.jpg' : null,
          trackViewUrl: idx < 591 ? `https://music.apple.com/es/album/x?i=${1000000 + idx}` : null,
          previewUrlPresent: idx < 591,
          previewUrl: idx < 591 ? `https://audio-ssl.itunes.apple.com/itunes-assets/${1000000 + idx}.m4a` : null,
          confidence: idx < 571 ? 98 : idx < 591 ? 66 : 0,
          matchReasons: ['title:100%', 'artist:100%'],
          authorizedForTriviaPlayback: false,
          searchTerm: `${song.artist} ${song.title}`,
          storefront: 'ES',
          searchStrategy: 'exact',
          unresolvedReason: idx >= 591 ? 'No results' : null,
          previewValidation:
            idx < 591
              ? {
                  status: 'VALIDATED_OK',
                  httpStatus: 200,
                  contentType: 'audio/x-m4p',
                  contentLength: 480000,
                  acceptRanges: 'bytes',
                  corsAllowOrigin: null,
                  rangeSupported: true,
                  supportsTenSecExcerpt: true,
                  note: 'OK',
                  checkedAt: '2026-12-31T12:00:00.000Z',
                }
              : null,
          attempts: 1,
          lastError: null,
          checkedAt: '2026-12-31T12:00:00.000Z',
          updatedBy: 'auto',
          candidates: [],
          ...overrides,
        });

        // 1. Seed a v1 40-record legacy cache file (matching real container shape)
        const v1Matches: Record<string, unknown> = {};
        for (let i = 0; i < 40; i += 1) {
          v1Matches[HOM_METADATA_CATALOG[i].id] = makeRecord(HOM_METADATA_CATALOG[i], i, {
            reviewStatus: i === 0 ? 'MANUAL_OVERRIDE' : 'VERIFIED',
            updatedBy: i === 0 ? 'manual' : 'auto',
            authorizedForTriviaPlayback: true, // must be forced back to false!
          });
        }
        fs.writeFileSync(
          path.join(tmpDir, 'hit_o_miss_itunes_matches.json'),
          JSON.stringify({ version: 1, updatedAt: '2026-12-31T11:45:00.000Z', matches: v1Matches }),
          'utf8'
        );

        // 2. Load -> safely migrates v1 -> v2 with immutable pre-migration backup
        const matcher1 = new HitOMissItunesMatcher(new VersionedLocalItunesStore(tmpDir));
        const st1 = matcher1.getPersistenceStatus();
        assert.equal(st1.schemaVersion, 2);
        assert.equal(st1.migratedFromV1, true);
        assert.equal(st1.recordCount, 40);
        assert.ok(st1.backupCount >= 1, 'Migration MUST create a pre-migration backup');
        assert.equal(matcher1.getDiagnosticsSummary().authorizedForGameplayCount, 0);
        assert.equal(
          matcher1.getAllRecords('ALL').every((r) => r.authorizedForTriviaPlayback === false),
          true,
          'All records MUST force authorizedForTriviaPlayback = false'
        );

        // 3. Import a complete 600-song synthetic payload (simulating recovery transfer)
        const fullMatches: Record<string, unknown> = {};
        for (let i = 0; i < HOM_METADATA_CATALOG.length; i += 1) {
          fullMatches[HOM_METADATA_CATALOG[i].id] = makeRecord(HOM_METADATA_CATALOG[i], i);
        }
        const impFull = matcher1.importStore({ version: 1, matches: fullMatches }, { mode: 'merge' });
        assert.equal(impFull.ok, true);
        assert.equal(impFull.result.afterCount, 600);
        assert.equal(impFull.summary.checkedCount, 600);
        assert.equal(impFull.summary.matchedWithPreviewCount, 591);
        assert.equal(impFull.summary.validatedPreviewCount, 591);
        assert.equal(impFull.summary.unmatchedCount, 9);
        assert.equal(impFull.summary.ambiguousCount, 20);
        assert.equal(impFull.summary.authorizedForGameplayCount, 0);
        // Existing MANUAL_OVERRIDE on index 0 MUST survive import
        const manualRec = matcher1.getAllRecords('MANUAL');
        assert.equal(manualRec.length, 1);
        assert.equal(manualRec[0].songId, HOM_METADATA_CATALOG[0].id);

        // 4. Anti-rollback: reject destructive replace with 40-record cache
        const blockedReplace = matcher1.importStore({ version: 1, matches: v1Matches }, { mode: 'replace' });
        assert.equal(blockedReplace.ok, false);
        assert.equal(blockedReplace.result.antiRollbackTriggered, true);
        assert.equal(blockedReplace.summary.checkedCount, 600);

        // 5. Anti-rollback: merge with partial 40-record cache MUST preserve all 600 records
        const safeMerge = matcher1.importStore({ version: 1, matches: v1Matches }, { mode: 'merge' });
        assert.equal(safeMerge.ok, true);
        assert.equal(safeMerge.summary.checkedCount, 600);

        // 6. Anti-shrink guard directly on persistence store.saveAll()
        const rawStore = new VersionedLocalItunesStore(tmpDir);
        const partialMap = new Map(Array.from(matcher1.getAllRecords('ALL').slice(0, 40)).map((r) => [r.songId, r]));
        assert.throws(() => rawStore.saveAll(partialMap, { source: 'bad-partial-write' }), /Anti-rollback/);

        // 7. Simulated restart preserves all 600 records and checksum
        const matcherRestarted = new HitOMissItunesMatcher(new VersionedLocalItunesStore(tmpDir));
        assert.equal(matcherRestarted.getDiagnosticsSummary().checkedCount, 600);
        assert.equal(matcherRestarted.getDiagnosticsSummary().matchedWithPreviewCount, 591);
        assert.equal(matcherRestarted.getPersistenceStatus().checksumOk, true);
        assert.equal(matcherRestarted.getPersistenceStatus().recoveredFrom, 'primary');

        // 8. Crash recovery: corrupt primary JSON + leave truncated .tmp file -> auto-recovers 600 from mirror
        fs.writeFileSync(path.join(tmpDir, 'hit_o_miss_itunes_matches.json'), '{"schemaVersion":2,"trunc', 'utf8');
        fs.writeFileSync(path.join(tmpDir, 'hit_o_miss_itunes_matches.json.1234.tmp'), '{broken', 'utf8');
        const matcherRecovered = new HitOMissItunesMatcher(new VersionedLocalItunesStore(tmpDir));
        assert.equal(matcherRecovered.getDiagnosticsSummary().checkedCount, 600);
        assert.equal(matcherRecovered.getDiagnosticsSummary().matchedWithPreviewCount, 591);
        assert.equal(matcherRecovered.getPersistenceStatus().recoveredFrom, 'mirror');

        // 9. Verify primary file was automatically repaired after recovery
        const matcherAfterRepair = new HitOMissItunesMatcher(new VersionedLocalItunesStore(tmpDir));
        assert.equal(matcherAfterRepair.getPersistenceStatus().recoveredFrom, 'primary');
        assert.equal(matcherAfterRepair.getDiagnosticsSummary().checkedCount, 600);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed.`);
  process.exit(failed.length > 0 ? 1 : 0);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
