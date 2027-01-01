import {
  HOM_ALL_DECADE_IDS,
  HOM_DEFAULT_CONFIG,
  HOM_POINTS_ARTIST,
  HOM_POINTS_BOTH,
  HOM_POINTS_TITLE,
  HOM_PRESET_ROUNDS,
  HOM_PRESET_SKIP_PENALTIES,
  HOM_PRESET_TIMERS,
  HomConfig,
  HomDecadeId,
  HomGuessFeedbackKind,
  HomPlayer,
  HomSkipPenalty,
  HomSongMetadata,
  HomTeam,
} from '../../types/hitOMiss';
import { matchSongArtist, matchSongTitle } from './matcher';

export function normalizeHomConfig(
  current: HomConfig,
  patch: Partial<HomConfig>
): { config: HomConfig; warning?: string } {
  let warning: string | undefined;

  const totalRounds =
    typeof patch.totalRounds === 'number' &&
    (HOM_PRESET_ROUNDS as readonly number[]).includes(patch.totalRounds)
      ? patch.totalRounds
      : current.totalRounds;

  const answerTimerSeconds =
    typeof patch.answerTimerSeconds === 'number' &&
    (HOM_PRESET_TIMERS as readonly number[]).includes(patch.answerTimerSeconds)
      ? patch.answerTimerSeconds
      : current.answerTimerSeconds;

  const skipPenalty: HomSkipPenalty =
    typeof patch.skipPenalty === 'number' &&
    (HOM_PRESET_SKIP_PENALTIES as readonly number[]).includes(patch.skipPenalty)
      ? (patch.skipPenalty as HomSkipPenalty)
      : current.skipPenalty;

  const gameMode =
    patch.gameMode === 'INDIVIDUAL' || patch.gameMode === 'TEAM'
      ? patch.gameMode
      : current.gameMode;

  const deviceMode =
    patch.deviceMode === 'MULTI' || patch.deviceMode === 'SHARED'
      ? patch.deviceMode
      : current.deviceMode;

  let enabledDecades = current.enabledDecades;
  if (Array.isArray(patch.enabledDecades)) {
    const filtered = Array.from(
      new Set(
        patch.enabledDecades.filter((d): d is HomDecadeId => HOM_ALL_DECADE_IDS.includes(d))
      )
    );
    if (filtered.length === 0) {
      warning = 'Debes mantener al menos una época musical seleccionada.';
      enabledDecades = current.enabledDecades.length > 0 ? current.enabledDecades : [...HOM_DEFAULT_CONFIG.enabledDecades];
    } else {
      enabledDecades = filtered;
    }
  }

  const soundEffectsEnabled =
    typeof patch.soundEffectsEnabled === 'boolean'
      ? patch.soundEffectsEnabled
      : current.soundEffectsEnabled;

  const allowDemoWithoutAudio =
    typeof patch.allowDemoWithoutAudio === 'boolean'
      ? patch.allowDemoWithoutAudio
      : current.allowDemoWithoutAudio;

  return {
    config: {
      totalRounds,
      answerTimerSeconds,
      gameMode,
      deviceMode,
      skipPenalty,
      enabledDecades,
      soundEffectsEnabled,
      allowDemoWithoutAudio,
    },
    warning,
  };
}

function shuffleInPlace<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Selects a balanced, non-repeating, randomized (non-chronological) set of songs
 * distributed fairly across the enabled decades while avoiding:
 * - Repeated songs within a match
 * - Excessive repetition of the same artist within a match
 * - Long streaks of the same genre or decade in playback order
 * - Songs from recent matches when avoidable
 */
export function selectBalancedSongs(
  pool: HomSongMetadata[],
  enabledDecades: HomDecadeId[],
  desiredCount: number,
  excludeIds: ReadonlySet<string> = new Set(),
  rng: () => number = Math.random,
  recentIds: ReadonlySet<string> = new Set()
): HomSongMetadata[] {
  const safeDecades =
    enabledDecades.length > 0 ? enabledDecades : [...HOM_ALL_DECADE_IDS];
  const decadeSet = new Set<HomDecadeId>(safeDecades);

  const buckets = new Map<HomDecadeId, HomSongMetadata[]>();
  const recentBuckets = new Map<HomDecadeId, HomSongMetadata[]>();
  for (const d of safeDecades) {
    buckets.set(d, []);
    recentBuckets.set(d, []);
  }

  const seenSongIds = new Set<string>(excludeIds);
  for (const song of pool) {
    if (!decadeSet.has(song.decade)) continue;
    if (seenSongIds.has(song.id)) continue;
    seenSongIds.add(song.id);
    if (recentIds.has(song.id)) {
      recentBuckets.get(song.decade)!.push(song);
    } else {
      buckets.get(song.decade)!.push(song);
    }
  }

  // Shuffle every decade bucket independently, placing fresh (non-recent) songs ahead
  for (const d of safeDecades) {
    const fresh = shuffleInPlace(buckets.get(d)!, rng);
    const recent = shuffleInPlace(recentBuckets.get(d)!, rng);
    buckets.set(d, [...recent, ...fresh]); // pop() takes from end -> fresh songs first
  }

  const selected: HomSongMetadata[] = [];
  const artistCounts = new Map<string, number>();
  const artistKey = (artist: string) =>
    artist
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const pickBestFromBucket = (bucket: HomSongMetadata[]): HomSongMetadata | null => {
    if (bucket.length === 0) return null;
    // Prefer fresh songs (not in recentIds) and lowest artist repetition count
    let bestIdx = bucket.length - 1;
    let bestScore = Infinity;
    const scanStart = Math.max(0, bucket.length - 16);
    for (let i = bucket.length - 1; i >= scanStart; i -= 1) {
      const cand = bucket[i];
      const count = artistCounts.get(artistKey(cand.artist)) || 0;
      const recentPenalty = recentIds.has(cand.id) ? 10 : 0;
      const score = count * 3 + recentPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
        if (score === 0) break;
      }
    }
    const [picked] = bucket.splice(bestIdx, 1);
    return picked;
  };

  const shuffledDecadeOrder = shuffleInPlace([...safeDecades], rng);

  // Round-robin across enabled decades for strict generational fairness
  let pickedAny = true;
  while (selected.length < desiredCount && pickedAny) {
    pickedAny = false;
    for (const decade of shuffledDecadeOrder) {
      if (selected.length >= desiredCount) break;
      const bucket = buckets.get(decade);
      if (bucket && bucket.length > 0) {
        const picked = pickBestFromBucket(bucket);
        if (picked) {
          selected.push(picked);
          const aKey = artistKey(picked.artist);
          artistCounts.set(aKey, (artistCounts.get(aKey) || 0) + 1);
          pickedAny = true;
        }
      }
    }
  }

  // Shuffle final playback order randomly so decades never appear chronologically
  shuffleInPlace(selected, rng);

  // Light greedy pass to prevent consecutive same-genre or same-artist streaks (non-chronological & unpredictable)
  for (let i = 1; i < selected.length; i += 1) {
    const prev = selected[i - 1];
    const curr = selected[i];
    const sameGenre = prev.genre.toLowerCase() === curr.genre.toLowerCase();
    const sameArtist = artistKey(prev.artist) === artistKey(curr.artist);
    const sameDecade = prev.decade === curr.decade;
    if (sameGenre || sameArtist || (sameDecade && i >= 2 && selected[i - 2].decade === curr.decade)) {
      for (let j = i + 1; j < selected.length; j += 1) {
        const alt = selected[j];
        const altBadGenre = alt.genre.toLowerCase() === prev.genre.toLowerCase();
        const altBadArtist = artistKey(alt.artist) === artistKey(prev.artist);
        const altBadDecade = alt.decade === prev.decade && i >= 2 && selected[i - 2].decade === alt.decade;
        if (!altBadGenre && !altBadArtist && !altBadDecade) {
          [selected[i], selected[j]] = [selected[j], selected[i]];
          break;
        }
      }
    }
  }

  return selected;
}

/**
 * Picks a single replacement song (preferring the same decade, falling back to any enabled decade)
 * when a pre-selected song fails availability checks.
 */
export function pickReplacementSong(
  pool: HomSongMetadata[],
  preferredDecade: HomDecadeId,
  enabledDecades: HomDecadeId[],
  excludeIds: ReadonlySet<string>,
  rng: () => number = Math.random
): HomSongMetadata | null {
  const sameDecade = pool.filter(
    (s) => s.decade === preferredDecade && !excludeIds.has(s.id)
  );
  if (sameDecade.length > 0) {
    return sameDecade[Math.floor(rng() * sameDecade.length)];
  }
  const anyEnabled = pool.filter(
    (s) => enabledDecades.includes(s.decade) && !excludeIds.has(s.id)
  );
  if (anyEnabled.length > 0) {
    return anyEnabled[Math.floor(rng() * anyEnabled.length)];
  }
  return null;
}

export interface HomGuessEvaluationInput {
  song: HomSongMetadata;
  artistText?: string;
  titleText?: string;
  alreadyArtistCorrect: boolean;
  alreadyTitleCorrect: boolean;
  alreadySkipped: boolean;
  previousPointsEarned: number;
}

export interface HomGuessEvaluationResult {
  kind: HomGuessFeedbackKind;
  pointsDelta: number;
  totalRoundPoints: number;
  artistNowCorrect: boolean;
  titleNowCorrect: boolean;
  artistNewlyMatched: boolean;
  titleNewlyMatched: boolean;
  artistTypo: boolean;
  titleTypo: boolean;
}

/**
 * Pure scoring & validation rules:
 * - Artist correct = +1
 * - Title correct = +5
 * - Both correct = +6 total (never double-awarding artist or title on the same song)
 * - If artist was already awarded (+1), guessing title later awards +5 (total +6)
 * - If title was already awarded (+5), guessing artist later awards +1 (total +6)
 * - Incorrect = 0
 */
export function evaluateSongGuess(input: HomGuessEvaluationInput): HomGuessEvaluationResult {
  if (input.alreadySkipped || (input.alreadyArtistCorrect && input.alreadyTitleCorrect)) {
    return {
      kind: 'ALREADY_LOCKED',
      pointsDelta: 0,
      totalRoundPoints: input.previousPointsEarned,
      artistNowCorrect: input.alreadyArtistCorrect,
      titleNowCorrect: input.alreadyTitleCorrect,
      artistNewlyMatched: false,
      titleNewlyMatched: false,
      artistTypo: false,
      titleTypo: false,
    };
  }

  const trimmedArtist = (input.artistText ?? '').trim();
  const trimmedTitle = (input.titleText ?? '').trim();

  const artistCheck =
    !input.alreadyArtistCorrect && trimmedArtist
      ? matchSongArtist(trimmedArtist, input.song)
      : { matched: false, matchedByTypo: false, matchedCandidate: null };

  const titleCheck =
    !input.alreadyTitleCorrect && trimmedTitle
      ? matchSongTitle(trimmedTitle, input.song)
      : { matched: false, matchedByTypo: false, matchedCandidate: null };

  const artistNewlyMatched = artistCheck.matched;
  const titleNewlyMatched = titleCheck.matched;

  let pointsDelta = 0;
  if (artistNewlyMatched && titleNewlyMatched) {
    pointsDelta = HOM_POINTS_BOTH;
  } else if (artistNewlyMatched) {
    pointsDelta = HOM_POINTS_ARTIST;
  } else if (titleNewlyMatched) {
    pointsDelta = HOM_POINTS_TITLE;
  }

  const artistNowCorrect = input.alreadyArtistCorrect || artistNewlyMatched;
  const titleNowCorrect = input.alreadyTitleCorrect || titleNewlyMatched;

  let kind: HomGuessFeedbackKind = 'WRONG';
  if (artistNewlyMatched && titleNewlyMatched) {
    kind = 'BOTH_CORRECT';
  } else if (titleNewlyMatched) {
    kind = 'TITLE_ONLY';
  } else if (artistNewlyMatched) {
    kind = 'ARTIST_ONLY';
  }

  // Clamp safety invariant: non-skipped round score can never exceed +6
  const totalRoundPoints = Math.min(HOM_POINTS_BOTH, input.previousPointsEarned + pointsDelta);
  const safeDelta = totalRoundPoints - input.previousPointsEarned;

  return {
    kind,
    pointsDelta: safeDelta,
    totalRoundPoints,
    artistNowCorrect,
    titleNowCorrect,
    artistNewlyMatched,
    titleNewlyMatched,
    artistTypo: artistCheck.matchedByTypo,
    titleTypo: titleCheck.matchedByTypo,
  };
}

/**
 * Pure skip penalty calculation:
 * - Applies configured skip penalty (-1, -2, or -3) ONLY ONCE per player/round
 * - Never penalizes audio/network/server errors
 * - Never penalizes if player already guessed the song completely or already skipped
 */
export function evaluateSkipPenalty(params: {
  configuredPenalty: HomSkipPenalty;
  alreadySkipped: boolean;
  alreadyCompleted: boolean;
  audioErrorOccurred: boolean;
  previousPointsEarned: number;
}): { accepted: boolean; pointsDelta: number; totalRoundPoints: number } {
  if (params.alreadySkipped || params.alreadyCompleted) {
    return {
      accepted: false,
      pointsDelta: 0,
      totalRoundPoints: params.previousPointsEarned,
    };
  }
  if (params.audioErrorOccurred) {
    return {
      accepted: true,
      pointsDelta: 0,
      totalRoundPoints: params.previousPointsEarned,
    };
  }
  const delta = params.configuredPenalty;
  return {
    accepted: true,
    pointsDelta: delta,
    totalRoundPoints: params.previousPointsEarned + delta,
  };
}

export function computeFinalWinners(
  gameMode: 'INDIVIDUAL' | 'TEAM',
  players: HomPlayer[],
  teams: HomTeam[]
): { winningPlayerIds: string[]; winningTeamIds: string[]; isTie: boolean } {
  if (gameMode === 'TEAM' && teams.length > 0) {
    const maxScore = Math.max(...teams.map((t) => t.score));
    const winningTeams = teams.filter((t) => t.score === maxScore);
    const winningTeamIds = winningTeams.map((t) => t.id);
    const winningPlayerIds = players
      .filter((p) => p.teamId && winningTeamIds.includes(p.teamId))
      .map((p) => p.id);
    return {
      winningPlayerIds,
      winningTeamIds,
      isTie: winningTeamIds.length > 1,
    };
  }

  if (players.length === 0) {
    return { winningPlayerIds: [], winningTeamIds: [], isTie: false };
  }
  const maxScore = Math.max(...players.map((p) => p.score));
  const winningPlayerIds = players.filter((p) => p.score === maxScore).map((p) => p.id);
  return {
    winningPlayerIds,
    winningTeamIds: [],
    isTie: winningPlayerIds.length > 1,
  };
}
