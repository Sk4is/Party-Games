/**
 * Pure, deterministic game engine for "TOP 5 IMPOSIBLE".
 * No WebSocket, DOM, or React dependencies so it can be cleanly unit-tested.
 */

import {
  T5I_CATEGORIES,
  T5I_DEFAULT_CONFIG,
  T5I_MAX_PLAYERS,
  T5I_MAX_ROUNDS,
  T5I_MAX_TEAMS,
  T5I_MAX_TIMER_SECONDS,
  T5I_MIN_PLAYERS,
  T5I_MIN_ROUNDS,
  T5I_MIN_TEAMS,
  T5I_MIN_TIMER_SECONDS,
  T5I_TEAM_COLORS,
  T5iCategoryId,
  T5iConfig,
  T5iPhase,
  T5iPlayer,
  T5iQuestion,
  T5iRoundReveal,
  T5iRoundRevealAnswer,
  T5iSubmissionResult,
  T5iTeam,
} from '../../types/top5Imposible';
import { T5I_QUESTIONS } from './questions';
import { matchSpanishAnswer } from './matcher';

const VALID_CATEGORY_IDS = new Set<T5iCategoryId>(T5I_CATEGORIES.map((c) => c.id));

const ALLOWED_PHASE_TRANSITIONS: Record<T5iPhase, T5iPhase[]> = {
  LOBBY: ['QUESTION_ACTIVE', 'SHARED_HANDOFF'],
  SHARED_HANDOFF: ['QUESTION_ACTIVE', 'ROUND_REVEAL', 'FINAL_RESULTS', 'LOBBY'],
  QUESTION_ACTIVE: ['SHARED_HANDOFF', 'ROUND_REVEAL', 'FINAL_RESULTS', 'LOBBY'],
  ROUND_REVEAL: ['QUESTION_ACTIVE', 'SHARED_HANDOFF', 'FINAL_RESULTS', 'LOBBY'],
  FINAL_RESULTS: ['QUESTION_ACTIVE', 'SHARED_HANDOFF', 'LOBBY'],
};

export function canTransitionT5iPhase(from: T5iPhase, to: T5iPhase): boolean {
  if (from === to) return true;
  return ALLOWED_PHASE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getT5iCategoryMeta(categoryId: T5iCategoryId) {
  return (
    T5I_CATEGORIES.find((c) => c.id === categoryId) ?? {
      id: categoryId,
      label: categoryId,
      description: '',
      emoji: '📋',
    }
  );
}

export function normalizeT5iConfig(
  base: T5iConfig,
  patch: Partial<T5iConfig> | undefined
): { config: T5iConfig; warnings: string[] } {
  const warnings: string[] = [];
  const merged: T5iConfig = {
    gameMode: base.gameMode,
    deviceMode: base.deviceMode,
    totalRounds: base.totalRounds,
    answerTimerSeconds: base.answerTimerSeconds,
    selectedCategories: [...base.selectedCategories],
    familyFriendlyOnly: base.familyFriendlyOnly,
    soundEnabled: base.soundEnabled,
  };

  if (!patch) return { config: merged, warnings };

  if (patch.gameMode === 'INDIVIDUAL' || patch.gameMode === 'TEAM') {
    merged.gameMode = patch.gameMode;
  }

  if (patch.deviceMode === 'MULTI' || patch.deviceMode === 'SHARED') {
    merged.deviceMode = patch.deviceMode;
  }

  if (typeof patch.totalRounds === 'number' && Number.isFinite(patch.totalRounds)) {
    const rounded = Math.round(patch.totalRounds);
    if (rounded < T5I_MIN_ROUNDS) {
      merged.totalRounds = T5I_MIN_ROUNDS;
      warnings.push(`El mínimo es ${T5I_MIN_ROUNDS} ronda.`);
    } else if (rounded > T5I_MAX_ROUNDS) {
      merged.totalRounds = T5I_MAX_ROUNDS;
      warnings.push(`El máximo es ${T5I_MAX_ROUNDS} rondas.`);
    } else {
      merged.totalRounds = rounded;
    }
  }

  if (typeof patch.answerTimerSeconds === 'number' && Number.isFinite(patch.answerTimerSeconds)) {
    const sec = Math.round(patch.answerTimerSeconds);
    if (sec < T5I_MIN_TIMER_SECONDS) {
      merged.answerTimerSeconds = T5I_MIN_TIMER_SECONDS;
      warnings.push(`El tiempo mínimo por respuesta es ${T5I_MIN_TIMER_SECONDS} s.`);
    } else if (sec > T5I_MAX_TIMER_SECONDS) {
      merged.answerTimerSeconds = T5I_MAX_TIMER_SECONDS;
      warnings.push(`El tiempo máximo por respuesta es ${T5I_MAX_TIMER_SECONDS} s.`);
    } else {
      merged.answerTimerSeconds = sec;
    }
  }

  if (Array.isArray(patch.selectedCategories)) {
    const valid = Array.from(
      new Set(patch.selectedCategories.filter((c): c is T5iCategoryId => VALID_CATEGORY_IDS.has(c)))
    );
    if (valid.length === 0) {
      warnings.push('Debes seleccionar al menos una categoría.');
      merged.selectedCategories = base.selectedCategories.length > 0 ? base.selectedCategories : T5I_DEFAULT_CONFIG.selectedCategories;
    } else {
      merged.selectedCategories = valid;
    }
  }

  if (typeof patch.familyFriendlyOnly === 'boolean') {
    merged.familyFriendlyOnly = patch.familyFriendlyOnly;
  }

  if (typeof patch.soundEnabled === 'boolean') {
    merged.soundEnabled = patch.soundEnabled;
  }

  return { config: merged, warnings };
}

export function getEligibleT5iQuestions(
  config: Pick<T5iConfig, 'selectedCategories' | 'familyFriendlyOnly'>,
  bank: T5iQuestion[] = T5I_QUESTIONS
): T5iQuestion[] {
  const catSet = new Set(config.selectedCategories);
  return bank.filter((q) => {
    if (catSet.size > 0 && !catSet.has(q.category)) return false;
    if (config.familyFriendlyOnly && !q.familyFriendly) return false;
    if (q.answers.length !== 10) return false;
    if (q.verificationStatus === 'verified_protoqa' && q.totalResponses <= 0) return false;
    return true;
  });
}

/**
 * Unbiased Fisher-Yates shuffle bag creation.
 */
export function createShuffledQuestionBag(
  eligibleQuestions: T5iQuestion[],
  rng: () => number = Math.random
): string[] {
  const ids = eligibleQuestions.map((q) => q.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/**
 * Draws the next unused question from the shuffle bag without ever repeating within a match.
 * Applies soft diversity rules:
 * 1. Prefers questions not seen in recent consecutive matches (`crossMatchUsedIds`) without permanently excluding them.
 * 2. Avoids repeating the most recent categories (`recentCategories`) when alternatives exist.
 * Returns { question: null, exhausted: true } only when no unused eligible questions remain in the match.
 */
export function drawNextQuestion(params: {
  bag: string[];
  usedQuestionIds: Set<string>;
  eligibleQuestions: T5iQuestion[];
  recentCategories?: T5iCategoryId[];
  crossMatchUsedIds?: Set<string>;
  rng?: () => number;
}): {
  question: T5iQuestion | null;
  remainingBag: string[];
  exhausted: boolean;
  exhaustedMessage: string | null;
} {
  const byId = new Map(params.eligibleQuestions.map((q) => [q.id, q]));
  let workingBag = params.bag.filter((id) => byId.has(id) && !params.usedQuestionIds.has(id));

  if (workingBag.length === 0) {
    const unused = params.eligibleQuestions.filter((q) => !params.usedQuestionIds.has(q.id));
    if (unused.length === 0) {
      return {
        question: null,
        remainingBag: [],
        exhausted: true,
        exhaustedMessage:
          'Se han agotado las preguntas disponibles sin repetir para las categorías seleccionadas. La partida termina aquí.',
      };
    }
    workingBag = createShuffledQuestionBag(unused, params.rng);
  }

  const recentCats = params.recentCategories ?? [];
  const lastCat = recentCats.length > 0 ? recentCats[recentCats.length - 1] : null;
  const recentCatSet = new Set(recentCats.slice(-3));
  const crossMatch = params.crossMatchUsedIds;

  // Prefer: (1) fresh across matches AND not in recent 3 categories,
  //         (2) fresh across matches AND not same as immediately previous category,
  //         (3) fresh across matches,
  //         (4) not in recent 3 categories,
  //         (5) not same as immediately previous category,
  //         (6) head of shuffled bag.
  let chosenIdx = 0;
  if (crossMatch && crossMatch.size > 0 || recentCats.length > 0) {
    const findIdx = (pred: (q: T5iQuestion) => boolean): number => {
      for (let i = 0; i < workingBag.length; i++) {
        const q = byId.get(workingBag[i]);
        if (q && pred(q)) return i;
      }
      return -1;
    };

    const candidates = [
      crossMatch ? findIdx((q) => !crossMatch.has(q.id) && !recentCatSet.has(q.category)) : -1,
      crossMatch && lastCat ? findIdx((q) => !crossMatch.has(q.id) && q.category !== lastCat) : -1,
      crossMatch ? findIdx((q) => !crossMatch.has(q.id)) : -1,
      recentCatSet.size > 0 ? findIdx((q) => !recentCatSet.has(q.category)) : -1,
      lastCat ? findIdx((q) => q.category !== lastCat) : -1,
    ];
    const hit = candidates.find((idx) => idx >= 0);
    if (hit !== undefined && hit >= 0) {
      chosenIdx = hit;
    }
  }

  const [nextId] = workingBag.splice(chosenIdx, 1);
  const question = byId.get(nextId) ?? null;
  if (!question) {
    return {
      question: null,
      remainingBag: workingBag,
      exhausted: true,
      exhaustedMessage: 'No quedan preguntas válidas disponibles.',
    };
  }
  return {
    question,
    remainingBag: workingBag,
    exhausted: false,
    exhaustedMessage: null,
  };
}

export function createDefaultT5iTeams(count = 2): T5iTeam[] {
  const safeCount = Math.max(T5I_MIN_TEAMS, Math.min(T5I_MAX_TEAMS, Math.round(count)));
  return Array.from({ length: safeCount }, (_, i) => {
    const palette = T5I_TEAM_COLORS[i % T5I_TEAM_COLORS.length];
    return {
      id: `team_${i + 1}`,
      name: `Equipo ${i + 1}`,
      color: palette.hex,
      score: 0,
      validUniqueCount: 0,
      duplicateCount: 0,
      roundBestCount: 0,
    };
  });
}

export function balanceT5iPlayersAcrossTeams(
  players: T5iPlayer[],
  teams: T5iTeam[],
  rng: () => number = Math.random
): Map<string, string> {
  const assignments = new Map<string, string>();
  if (teams.length === 0) return assignments;

  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  shuffled.forEach((p, idx) => {
    assignments.set(p.id, teams[idx % teams.length].id);
  });
  return assignments;
}

export function validateCanStartT5iMatch(
  config: T5iConfig,
  players: T5iPlayer[],
  teams: T5iTeam[],
  bank: T5iQuestion[] = T5I_QUESTIONS
): { ok: boolean; error?: string } {
  const activePlayers = players;
  if (activePlayers.length < T5I_MIN_PLAYERS) {
    return {
      ok: false,
      error: `Se necesitan al menos ${T5I_MIN_PLAYERS} jugadores para empezar.`,
    };
  }
  if (activePlayers.length > T5I_MAX_PLAYERS) {
    return {
      ok: false,
      error: `El máximo permitido es ${T5I_MAX_PLAYERS} jugadores.`,
    };
  }

  if (config.gameMode === 'TEAM') {
    if (teams.length < T5I_MIN_TEAMS) {
      return { ok: false, error: `Se necesitan al menos ${T5I_MIN_TEAMS} equipos.` };
    }
    const teamSizes = new Map<string, number>();
    for (const t of teams) teamSizes.set(t.id, 0);
    for (const p of activePlayers) {
      if (!p.teamId || !teamSizes.has(p.teamId)) {
        return { ok: false, error: 'Todos los jugadores deben pertenecer a un equipo.' };
      }
      teamSizes.set(p.teamId, (teamSizes.get(p.teamId) ?? 0) + 1);
    }
    const nonEmptyTeams = Array.from(teamSizes.values()).filter((n) => n > 0).length;
    if (nonEmptyTeams < 2) {
      return { ok: false, error: 'Debe haber al menos 2 equipos con jugadores.' };
    }
  }

  const eligible = getEligibleT5iQuestions(config, bank);
  if (eligible.length === 0) {
    return {
      ok: false,
      error: 'No hay preguntas disponibles con los filtros seleccionados.',
    };
  }

  return { ok: true };
}

/**
 * Authoritative round resolution engine.
 *
 * Rules strictly enforced:
 * 1. Each player's raw text is matched deterministically via `matchSpanishAnswer(rawText, question)`.
 * 2. Empty / missing submission -> NO_ANSWER (0 pts).
 * 3. Unmatched or genuinely ambiguous text -> OUTSIDE_RANKING (0 pts).
 * 4. If 2+ players map to the SAME canonical answer ID (regardless of exact wording,
 *    regional synonym, plural, typo correction, or team membership!):
 *      ALL colliding players receive DUPLICATE and 0 pts!
 *    Submission order / speed NEVER breaks ties.
 * 5. Only UNIQUE canonical matches earn `answer.points` (VALID_UNIQUE).
 * 6. The highest-scoring valid unique answer(s) in the round are flagged `isRoundBest = true`.
 *    (In the rare case of equal `points` between two distinct valid unique answers, both get the Gold badge.)
 */
export function resolveT5iRound(params: {
  roundNumber: number;
  question: T5iQuestion;
  players: T5iPlayer[];
  teams: T5iTeam[];
  rawSubmissions: Map<string, string>;
  revealedAt?: number;
}): T5iRoundReveal {
  const { roundNumber, question, players, teams, rawSubmissions } = params;
  const teamById = new Map(teams.map((t) => [t.id, t]));

  // Pass 1: Match every player's raw answer deterministically
  const provisional = players.map((player) => {
    const rawText = (rawSubmissions.get(player.id) ?? '').trim();
    const team = player.teamId ? teamById.get(player.teamId) ?? null : null;

    if (!rawText) {
      return {
        player,
        team,
        rawText: '',
        match: null,
      };
    }
    const match = matchSpanishAnswer(rawText, question);
    return {
      player,
      team,
      rawText,
      match,
    };
  });

  // Pass 2: Group players by canonical answer ID for collision detection
  const playersByCanonicalId = new Map<string, string[]>();
  for (const item of provisional) {
    const cid = item.match?.canonicalId;
    if (!cid) continue;
    let bucket = playersByCanonicalId.get(cid);
    if (!bucket) {
      bucket = [];
      playersByCanonicalId.set(cid, bucket);
    }
    bucket.push(item.player.id);
  }

  // Pass 3: Determine highest points among VALID_UNIQUE answers
  let maxValidPoints = 0;
  for (const item of provisional) {
    const ans = item.match?.answer;
    if (!ans) continue;
    const collisionGroup = playersByCanonicalId.get(ans.id) ?? [];
    if (collisionGroup.length === 1) {
      maxValidPoints = Math.max(maxValidPoints, ans.points);
    }
  }

  const teamRoundPoints: Record<string, number> = {};
  for (const t of teams) teamRoundPoints[t.id] = 0;

  const roundBestPlayerIds: string[] = [];
  const playerById = new Map(players.map((p) => [p.id, p]));

  // Pass 4: Build final submission results
  const submissions: T5iSubmissionResult[] = provisional.map((item) => {
    const { player, team, rawText, match } = item;

    if (!rawText) {
      return {
        playerId: player.id,
        playerName: player.name,
        playerAvatar: player.avatar,
        teamId: team?.id ?? null,
        teamName: team?.name ?? null,
        teamColor: team?.color ?? null,
        rawText: '',
        canonicalAnswerId: null,
        canonicalLabel: null,
        rank: null,
        originalCount: null,
        percentage: null,
        matchedByTypo: false,
        wasAmbiguous: false,
        outcome: 'NO_ANSWER',
        collidedWithPlayerIds: [],
        pointsAwarded: 0,
        basePoints: 0,
        isRoundBest: false,
        teammateCollision: false,
      };
    }

    if (!match || !match.matched || !match.answer || !match.canonicalId) {
      return {
        playerId: player.id,
        playerName: player.name,
        playerAvatar: player.avatar,
        teamId: team?.id ?? null,
        teamName: team?.name ?? null,
        teamColor: team?.color ?? null,
        rawText,
        canonicalAnswerId: null,
        canonicalLabel: null,
        rank: null,
        originalCount: null,
        percentage: null,
        matchedByTypo: false,
        wasAmbiguous: Boolean(match?.ambiguous),
        outcome: 'OUTSIDE_RANKING',
        collidedWithPlayerIds: [],
        pointsAwarded: 0,
        basePoints: 0,
        isRoundBest: false,
        teammateCollision: false,
      };
    }

    const ans = match.answer;
    const group = playersByCanonicalId.get(ans.id) ?? [player.id];
    const isDuplicate = group.length > 1;

    if (isDuplicate) {
      const hasTeammateCollision = Boolean(
        team &&
          group.some((otherId) => otherId !== player.id && playerById.get(otherId)?.teamId === team.id)
      );
      return {
        playerId: player.id,
        playerName: player.name,
        playerAvatar: player.avatar,
        teamId: team?.id ?? null,
        teamName: team?.name ?? null,
        teamColor: team?.color ?? null,
        rawText,
        canonicalAnswerId: ans.id,
        canonicalLabel: ans.label,
        rank: ans.rank,
        originalCount: ans.originalCount,
        percentage: ans.percentage,
        matchedByTypo: match.matchedByTypo,
        wasAmbiguous: false,
        outcome: 'DUPLICATE',
        collidedWithPlayerIds: [...group],
        pointsAwarded: 0,
        basePoints: ans.points,
        isRoundBest: false,
        teammateCollision: hasTeammateCollision,
      };
    }

    const isRoundBest = maxValidPoints > 0 && ans.points === maxValidPoints;
    if (isRoundBest) roundBestPlayerIds.push(player.id);
    if (team) {
      teamRoundPoints[team.id] = (teamRoundPoints[team.id] ?? 0) + ans.points;
    }

    return {
      playerId: player.id,
      playerName: player.name,
      playerAvatar: player.avatar,
      teamId: team?.id ?? null,
      teamName: team?.name ?? null,
      teamColor: team?.color ?? null,
      rawText,
      canonicalAnswerId: ans.id,
      canonicalLabel: ans.label,
      rank: ans.rank,
      originalCount: ans.originalCount,
      percentage: ans.percentage,
      matchedByTypo: match.matchedByTypo,
      wasAmbiguous: false,
      outcome: 'VALID_UNIQUE',
      collidedWithPlayerIds: [],
      pointsAwarded: ans.points,
      basePoints: ans.points,
      isRoundBest,
      teammateCollision: false,
    };
  });

  // Pass 5: Build ranked answers reveal table (highest rank 1 -> lowest rank N)
  const rankedAnswers: T5iRoundRevealAnswer[] = question.answers.map((ans) => {
    const pickedByPlayerIds = playersByCanonicalId.get(ans.id) ?? [];
    const status: T5iRoundRevealAnswer['status'] =
      pickedByPlayerIds.length === 0
        ? 'UNPICKED'
        : pickedByPlayerIds.length === 1
        ? 'UNIQUE_VALID'
        : 'DUPLICATE_CANCELLED';
    const isRoundBest =
      status === 'UNIQUE_VALID' && maxValidPoints > 0 && ans.points === maxValidPoints;

    return {
      id: ans.id,
      label: ans.label,
      rank: ans.rank,
      originalCount: ans.originalCount,
      percentage: ans.percentage,
      points: ans.points,
      pickedByPlayerIds: [...pickedByPlayerIds],
      status,
      isRoundBest,
      isEstimatedSupplement: ans.isEstimatedSupplement,
    };
  });

  return {
    roundNumber,
    questionId: question.id,
    prompt: question.prompt,
    originalQuestionEn: question.originalQuestionEn,
    category: question.category,
    sourceId: question.sourceId,
    sourceName: question.sourceName,
    sourceUrl: question.sourceUrl,
    license: question.license,
    verificationStatus: question.verificationStatus,
    hasEstimatedSupplements: question.hasEstimatedSupplements,
    totalResponses: question.totalResponses,
    rankedAnswers,
    submissions,
    teamRoundPoints,
    roundBestPlayerIds,
    animationSkipped: false,
    revealedAt: params.revealedAt ?? Date.now(),
  };
}

/**
 * Apply resolved round points & stats onto mutable player/team objects (idempotent if called once per round).
 */
export function applyRoundRevealToScores(
  reveal: T5iRoundReveal,
  players: Map<string, T5iPlayer>,
  teams: T5iTeam[]
): void {
  for (const sub of reveal.submissions) {
    const p = players.get(sub.playerId);
    if (!p) continue;
    p.score += sub.pointsAwarded;
    if (sub.outcome === 'VALID_UNIQUE') p.validUniqueCount += 1;
    else if (sub.outcome === 'DUPLICATE') p.duplicateCount += 1;
    else if (sub.outcome === 'OUTSIDE_RANKING') p.outsideRankingCount += 1;
    else if (sub.outcome === 'NO_ANSWER') p.missingCount += 1;
    if (sub.isRoundBest) p.roundBestCount += 1;
  }

  for (const team of teams) {
    team.score += reveal.teamRoundPoints[team.id] ?? 0;
    const teamSubs = reveal.submissions.filter((s) => s.teamId === team.id);
    team.validUniqueCount += teamSubs.filter((s) => s.outcome === 'VALID_UNIQUE').length;
    team.duplicateCount += teamSubs.filter((s) => s.outcome === 'DUPLICATE').length;
    team.roundBestCount += teamSubs.filter((s) => s.isRoundBest).length;
  }
}

export function computeT5iWinners(
  players: T5iPlayer[],
  teams: T5iTeam[],
  gameMode: T5iConfig['gameMode']
): { winningPlayerIds: string[]; winningTeamIds: string[]; isTie: boolean } {
  if (gameMode === 'TEAM' && teams.length > 0) {
    const maxTeamScore = Math.max(...teams.map((t) => t.score));
    const winningTeamIds = teams.filter((t) => t.score === maxTeamScore).map((t) => t.id);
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
