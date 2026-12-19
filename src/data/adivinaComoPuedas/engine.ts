import {
  ACP_CATEGORIES,
  ACP_DEFAULT_CONFIG,
  ACP_MAX_TEAMS,
  ACP_MAX_TURN_DURATION,
  ACP_MIN_TEAMS,
  ACP_MIN_TURN_DURATION,
  ACP_TEAM_COLORS,
  AcpActiveClueMode,
  AcpCategoryId,
  AcpClueModeConfig,
  AcpConfig,
  AcpPhase,
  AcpPlayer,
  AcpTeam,
  AcpWordEntry,
} from '../../types/adivinaComoPuedas';
import { getAcpCategoryPool, getAcpWordById, getCanonicalAnswerKey } from './words';

const VALID_CATEGORY_IDS = new Set<AcpCategoryId>(ACP_CATEGORIES.map((c) => c.id));
const VALID_CLUE_MODES = new Set<AcpClueModeConfig>(['DESCRIBIR', 'MIMICA', 'ONOMATOPEYAS', 'ALEATORIO']);
const ACTIVE_CLUE_MODES: AcpActiveClueMode[] = ['DESCRIBIR', 'MIMICA', 'ONOMATOPEYAS'];

const ALLOWED_TRANSITIONS: Record<AcpPhase, AcpPhase[]> = {
  LOBBY: ['TURN_PREPARATION'],
  TURN_PREPARATION: ['TURN_ACTIVE', 'LOBBY'],
  TURN_ACTIVE: ['TURN_RESULTS', 'LOBBY'],
  TURN_RESULTS: ['TURN_PREPARATION', 'FINAL_RESULTS', 'LOBBY'],
  FINAL_RESULTS: ['LOBBY', 'TURN_PREPARATION'],
};

export function canTransitionPhase(from: AcpPhase, to: AcpPhase): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getCategoryLabel(categoryId: AcpCategoryId): string {
  return ACP_CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

export interface ConfigValidationResult {
  valid: boolean;
  config: AcpConfig;
  errors: string[];
}

/**
 * Validates and clamps a partial or complete configuration object.
 * Never returns invalid numeric bounds or empty categories.
 */
export function normalizeAcpConfig(
  current: AcpConfig,
  patch: Partial<AcpConfig>
): ConfigValidationResult {
  const errors: string[] = [];

  const mergedCategories = Array.isArray(patch.selectedCategories)
    ? Array.from(new Set(patch.selectedCategories.filter((c) => VALID_CATEGORY_IDS.has(c))))
    : current.selectedCategories;

  let selectedCategories = mergedCategories;
  if (selectedCategories.length === 0) {
    errors.push('Debes seleccionar al menos una categoría.');
    selectedCategories = current.selectedCategories.length > 0
      ? current.selectedCategories
      : [...ACP_DEFAULT_CONFIG.selectedCategories];
  }

  const clueMode =
    patch.clueMode && VALID_CLUE_MODES.has(patch.clueMode)
      ? patch.clueMode
      : current.clueMode;

  const rawTeamCount = patch.teamCount !== undefined ? Number(patch.teamCount) : current.teamCount;
  const teamCount = Number.isFinite(rawTeamCount)
    ? Math.max(ACP_MIN_TEAMS, Math.min(ACP_MAX_TEAMS, Math.round(rawTeamCount)))
    : current.teamCount;

  const rawRounds = patch.totalRounds !== undefined ? Number(patch.totalRounds) : current.totalRounds;
  let totalRounds = current.totalRounds;
  if (Number.isFinite(rawRounds) && Math.round(rawRounds) >= 1) {
    totalRounds = Math.min(100, Math.round(rawRounds));
  } else if (patch.totalRounds !== undefined) {
    errors.push('El número de rondas debe ser un entero positivo.');
  }

  const rawDuration =
    patch.turnDurationSeconds !== undefined
      ? Number(patch.turnDurationSeconds)
      : current.turnDurationSeconds;
  let turnDurationSeconds = current.turnDurationSeconds;
  if (Number.isFinite(rawDuration)) {
    const rounded = Math.round(rawDuration);
    if (rounded < ACP_MIN_TURN_DURATION || rounded > ACP_MAX_TURN_DURATION) {
      errors.push(`La duración del turno debe estar entre ${ACP_MIN_TURN_DURATION} y ${ACP_MAX_TURN_DURATION} segundos.`);
    }
    turnDurationSeconds = Math.max(ACP_MIN_TURN_DURATION, Math.min(ACP_MAX_TURN_DURATION, rounded));
  }

  const deviceMode =
    patch.deviceMode === 'SHARED' || patch.deviceMode === 'MULTI'
      ? patch.deviceMode
      : current.deviceMode;

  const rawPoints =
    patch.pointsPerCorrect !== undefined ? Number(patch.pointsPerCorrect) : current.pointsPerCorrect;
  const pointsPerCorrect = Number.isFinite(rawPoints)
    ? Math.max(1, Math.min(10000, Math.round(rawPoints)))
    : current.pointsPerCorrect;

  const rawPenalty =
    patch.skipPenalty !== undefined ? Number(patch.skipPenalty) : current.skipPenalty;
  const skipPenalty = Number.isFinite(rawPenalty)
    ? Math.max(0, Math.min(5000, Math.round(rawPenalty)))
    : current.skipPenalty;

  const soundEnabled =
    typeof patch.soundEnabled === 'boolean' ? patch.soundEnabled : current.soundEnabled;

  const rawVolume = patch.buzzerVolume !== undefined ? Number(patch.buzzerVolume) : current.buzzerVolume;
  const buzzerVolume = Number.isFinite(rawVolume)
    ? Math.max(0, Math.min(1, Number(rawVolume.toFixed(2))))
    : current.buzzerVolume;

  const buzzerTarget =
    patch.buzzerTarget === 'ALL_DEVICES' || patch.buzzerTarget === 'CLUE_GIVER_ONLY'
      ? patch.buzzerTarget
      : current.buzzerTarget;

  return {
    valid: errors.length === 0,
    errors,
    config: {
      selectedCategories,
      clueMode,
      teamCount,
      totalRounds,
      turnDurationSeconds,
      deviceMode,
      pointsPerCorrect,
      skipPenalty,
      soundEnabled,
      buzzerVolume,
      buzzerTarget,
    },
  };
}

export function createDefaultTeams(count: number): AcpTeam[] {
  const safeCount = Math.max(ACP_MIN_TEAMS, Math.min(ACP_MAX_TEAMS, Math.round(count)));
  return Array.from({ length: safeCount }, (_, idx) => {
    const colorOpt = ACP_TEAM_COLORS[idx % ACP_TEAM_COLORS.length];
    return {
      id: `team_${idx + 1}`,
      name: `Equipo ${colorOpt.name}`,
      color: colorOpt.hex,
      score: 0,
      correctTotal: 0,
      skippedTotal: 0,
      usedClueGiverIds: [],
      turnsCompleted: 0,
    };
  });
}

export function validateCanStartMatch(
  players: AcpPlayer[],
  teams: AcpTeam[],
  config: AcpConfig
): { ok: boolean; reason?: string } {
  if (config.selectedCategories.length === 0) {
    return { ok: false, reason: 'Selecciona al menos una categoría para empezar.' };
  }
  if (teams.length < ACP_MIN_TEAMS) {
    return { ok: false, reason: 'Se necesitan al menos 2 equipos para jugar.' };
  }
  if (config.totalRounds < 1) {
    return { ok: false, reason: 'El número de rondas debe ser al menos 1.' };
  }

  for (const team of teams) {
    const members = players.filter((p) => p.teamId === team.id);
    if (members.length === 0) {
      return { ok: false, reason: `El equipo «${team.name}» necesita al menos 1 jugador.` };
    }
    if (config.deviceMode === 'MULTI') {
      const connectedMembers = members.filter((p) => p.isConnected);
      if (connectedMembers.length === 0) {
        return { ok: false, reason: `El equipo «${team.name}» no tiene ningún jugador conectado.` };
      }
    }
  }

  return { ok: true };
}

/**
 * Evenly distributes all players across teams (preserving shuffled randomness when requested).
 */
export function balancePlayersAcrossTeams(
  players: AcpPlayer[],
  teams: AcpTeam[],
  rng: () => number = Math.random
): AcpPlayer[] {
  if (teams.length === 0) return players;

  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const assignmentMap = new Map<string, string>();
  shuffled.forEach((player, idx) => {
    assignmentMap.set(player.id, teams[idx % teams.length].id);
  });

  return players.map((p) => ({
    ...p,
    teamId: assignmentMap.get(p.id) ?? teams[0].id,
  }));
}

/**
 * Selects the next clue-giver for a team using fair cycle rotation.
 * Avoids repeating a player until every eligible member of the team has gone once.
 * In MULTI mode, prefers connected players.
 */
export function selectNextClueGiver(
  team: AcpTeam,
  players: AcpPlayer[],
  deviceMode: AcpConfig['deviceMode'],
  options?: {
    excludePlayerId?: string;
    rng?: () => number;
  }
): { player: AcpPlayer | null; updatedUsedIds: string[]; cycleReset: boolean } {
  const rng = options?.rng ?? Math.random;
  const teamMembers = players.filter((p) => p.teamId === team.id);
  if (teamMembers.length === 0) {
    return { player: null, updatedUsedIds: team.usedClueGiverIds, cycleReset: false };
  }

  // Prefer connected members in MULTI mode; fallback to all team members if all are temporarily offline
  let eligible =
    deviceMode === 'MULTI'
      ? teamMembers.filter((p) => p.isConnected)
      : teamMembers;
  if (eligible.length === 0) {
    eligible = teamMembers;
  }

  // Exclude specific player (e.g., when replacing a disconnected clue-giver) if alternatives exist
  if (options?.excludePlayerId && eligible.length > 1) {
    const withoutExcluded = eligible.filter((p) => p.id !== options.excludePlayerId);
    if (withoutExcluded.length > 0) {
      eligible = withoutExcluded;
    }
  }

  const eligibleIds = new Set(eligible.map((p) => p.id));
  const usedInCycle = team.usedClueGiverIds.filter((id) => eligibleIds.has(id));
  let candidates = eligible.filter((p) => !usedInCycle.includes(p.id));
  let cycleReset = false;
  let baseUsed = usedInCycle;

  if (candidates.length === 0) {
    // Everyone eligible has participated; start a fresh rotation cycle
    candidates = [...eligible];
    baseUsed = [];
    cycleReset = true;
  }

  // Pick fairly (deterministic order or random among unused candidates)
  const chosenIndex = Math.floor(rng() * candidates.length);
  const chosen = candidates[Math.max(0, Math.min(candidates.length - 1, chosenIndex))];

  return {
    player: chosen,
    updatedUsedIds: [...baseUsed, chosen.id],
    cycleReset,
  };
}

/**
 * Unbiased Fisher-Yates (Knuth) shuffle.
 * Does not mutate the input array.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999999, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Returns true if the given word entry is compatible with the configured clue mode.
 * Strict modes (DESCRIBIR, MIMICA, ONOMATOPEYAS) require explicit inclusion in allowedModes.
 * ALEATORIO mode requires at least one allowed active clue mode.
 */
export function isWordCompatibleWithMode(
  entry: AcpWordEntry,
  configuredMode: AcpClueModeConfig
): boolean {
  const allowed =
    entry.allowedModes && entry.allowedModes.length > 0 ? entry.allowedModes : ACTIVE_CLUE_MODES;
  if (configuredMode === 'ALEATORIO') {
    return allowed.length > 0;
  }
  return allowed.includes(configuredMode);
}

/**
 * Returns the globally unique, clue-mode-compatible pool for the selected categories.
 * Never falls back to incompatible words.
 */
export function getEligiblePoolForConfig(
  selectedCategories: AcpCategoryId[],
  configuredMode: AcpClueModeConfig
): AcpWordEntry[] {
  return getAcpCategoryPool(selectedCategories).filter((entry) =>
    isWordCompatibleWithMode(entry, configuredMode)
  );
}

/**
 * Builds a fresh, independently shuffled bag of eligible word IDs for a new match.
 */
export function createShuffledWordBag(
  selectedCategories: AcpCategoryId[],
  configuredMode: AcpClueModeConfig,
  rng: () => number = Math.random
): string[] {
  const eligible = getEligiblePoolForConfig(selectedCategories, configuredMode);
  return fisherYatesShuffle(
    eligible.map((entry) => entry.id),
    rng
  );
}

/**
 * Counts how many compatible, globally unused answers remain for the match.
 */
export function countRemainingEligibleWords(
  selectedCategories: AcpCategoryId[],
  configuredMode: AcpClueModeConfig,
  usedWordIds: Set<string>,
  usedAnswerKeys?: Set<string>
): number {
  const eligible = getEligiblePoolForConfig(selectedCategories, configuredMode);
  let count = 0;
  for (const entry of eligible) {
    if (usedWordIds.has(entry.id)) continue;
    if (usedAnswerKeys && usedAnswerKeys.has(getCanonicalAnswerKey(entry.text))) continue;
    count += 1;
  }
  return count;
}

export interface PickWordResult {
  word: AcpWordEntry | null;
  clueMode: AcpActiveClueMode | null;
  exhausted: boolean;
  totalPoolSize: number;
  remainingAfterPick: number;
  canonicalKey: string | null;
  /** Maintained for backward compatibility; always false in strict no-repeat matches. */
  poolReset: boolean;
}

export interface PickWordOptions {
  usedAnswerKeys?: Set<string>;
  /** Server-managed shuffled bag of word IDs (mutated in-place when provided for O(1) pops). */
  shuffledBag?: string[];
  excludeCurrentWordId?: string | null;
  rng?: () => number;
}

/**
 * Draws the next unused, globally unique, clue-mode-compatible word from a shuffled bag.
 *
 * Guarantees:
 * - Never repeats a word ID or canonical answer key (case/accent/punctuation/alias-normalized).
 * - Never resets or recycles already-used answers during an active match.
 * - Never falls back to an incompatible clue mode.
 * - Uses unbiased random order via Fisher-Yates shuffle bag.
 */
export function pickNextWordAndMode(
  selectedCategories: AcpCategoryId[],
  configuredMode: AcpClueModeConfig,
  usedWordIds: Set<string>,
  excludeCurrentWordId?: string | null,
  rng: () => number = Math.random,
  extra?: {
    usedAnswerKeys?: Set<string>;
    shuffledBag?: string[];
  }
): PickWordResult {
  const usedAnswerKeys = extra?.usedAnswerKeys;
  const compatiblePool = getEligiblePoolForConfig(selectedCategories, configuredMode);
  const totalPoolSize = compatiblePool.length;

  const isEligibleAndUnused = (entry: AcpWordEntry | undefined): entry is AcpWordEntry => {
    if (!entry) return false;
    if (entry.id === excludeCurrentWordId) return false;
    if (usedWordIds.has(entry.id)) return false;
    if (usedAnswerKeys && usedAnswerKeys.has(getCanonicalAnswerKey(entry.text))) return false;
    if (!isWordCompatibleWithMode(entry, configuredMode)) return false;
    return true;
  };

  let picked: AcpWordEntry | null = null;
  const bag = extra?.shuffledBag;

  // 1. Prefer popping from the match's shuffled bag (O(1) amortized, unbiased, deterministic order per match)
  if (bag) {
    const allowedCatSet =
      selectedCategories.length > 0 ? new Set(selectedCategories) : null;
    while (bag.length > 0) {
      const candidateId = bag.shift()!;
      const candidate = getAcpWordById(candidateId);
      if (!candidate) continue;
      if (allowedCatSet && !allowedCatSet.has(candidate.category)) continue;
      if (!isEligibleAndUnused(candidate)) continue;
      picked = candidate;
      break;
    }
  }

  // 2. If no bag was provided (e.g., direct unit-test call) or bag needs sync with unused entries,
  // build an unbiased random draw exclusively from unused compatible entries (NEVER recycling used ones).
  if (!picked && !bag) {
    const available = compatiblePool.filter(isEligibleAndUnused);
    if (available.length > 0) {
      const raw = rng();
      const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999999, raw)) : 0;
      const pickedIndex = Math.floor(clamped * available.length);
      picked = available[pickedIndex];
    }
  }

  if (!picked) {
    return {
      word: null,
      clueMode: null,
      exhausted: true,
      totalPoolSize,
      remainingAfterPick: 0,
      canonicalKey: null,
      poolReset: false,
    };
  }

  const allowedForPicked =
    picked.allowedModes && picked.allowedModes.length > 0 ? picked.allowedModes : ACTIVE_CLUE_MODES;

  let resolvedMode: AcpActiveClueMode;
  if (configuredMode === 'ALEATORIO') {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999999, raw)) : 0;
    const modeIdx = Math.floor(clamped * allowedForPicked.length);
    resolvedMode = allowedForPicked[modeIdx];
  } else {
    // Guaranteed compatible by isWordCompatibleWithMode check above
    resolvedMode = configuredMode;
  }

  const canonicalKey = getCanonicalAnswerKey(picked.text);

  // Compute remaining unused eligible count excluding the newly picked answer
  let remainingAfterPick = 0;
  for (const entry of compatiblePool) {
    if (entry.id === picked.id) continue;
    if (usedWordIds.has(entry.id)) continue;
    const key = getCanonicalAnswerKey(entry.text);
    if (key === canonicalKey) continue;
    if (usedAnswerKeys && usedAnswerKeys.has(key)) continue;
    remainingAfterPick += 1;
  }

  return {
    word: picked,
    clueMode: resolvedMode,
    exhausted: false,
    totalPoolSize,
    remainingAfterPick,
    canonicalKey,
    poolReset: false,
  };
}

export function computeWordPointsDelta(
  outcome: 'CORRECT' | 'SKIPPED',
  config: Pick<AcpConfig, 'pointsPerCorrect' | 'skipPenalty'>
): number {
  if (outcome === 'CORRECT') {
    return Math.max(0, Math.round(config.pointsPerCorrect));
  }
  const penalty = Math.max(0, Math.round(config.skipPenalty));
  return penalty > 0 ? -penalty : 0;
}

export function isTurnExpired(endsAt: number | null | undefined, nowMs: number = Date.now()): boolean {
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return false;
  return nowMs > endsAt;
}

export function computeRemainingMs(
  endsAt: number | null | undefined,
  serverNowMs: number
): number {
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return 0;
  return Math.max(0, endsAt - serverNowMs);
}

export function getNextTurnPointer(
  currentTeamIndex: number,
  currentRound: number,
  teamsCount: number,
  totalRounds: number
): { nextTeamIndex: number; nextRound: number; isMatchComplete: boolean } {
  const safeTeams = Math.max(1, teamsCount);
  const nextTeamIdx = (currentTeamIndex + 1) % safeTeams;
  const completedRound = nextTeamIdx === 0;
  const nextRound = completedRound ? currentRound + 1 : currentRound;
  const isMatchComplete = completedRound && currentRound >= totalRounds;

  return {
    nextTeamIndex: nextTeamIdx,
    nextRound,
    isMatchComplete,
  };
}

export function computeWinners(teams: AcpTeam[]): {
  rankedTeams: AcpTeam[];
  winningTeamIds: string[];
  winnerTeamName: string | null;
} {
  const rankedTeams = [...teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctTotal !== a.correctTotal) return b.correctTotal - a.correctTotal;
    return a.skippedTotal - b.skippedTotal;
  });

  if (rankedTeams.length === 0) {
    return { rankedTeams: [], winningTeamIds: [], winnerTeamName: null };
  }

  const topScore = rankedTeams[0].score;
  const winners = rankedTeams.filter((t) => t.score === topScore);
  const winningTeamIds = winners.map((t) => t.id);
  const winnerTeamName =
    winners.length === 1
      ? winners[0].name
      : `Empate: ${winners.map((w) => w.name).join(' y ')}`;

  return { rankedTeams, winningTeamIds, winnerTeamName };
}
