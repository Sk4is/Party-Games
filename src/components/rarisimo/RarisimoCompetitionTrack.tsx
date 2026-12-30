import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Flame, TrendingUp, TrendingDown, Equal, Sparkles, Trophy, User } from 'lucide-react';
import type { RarisimoLeaderboardRow, RarisimoPlayer } from '../../types/rarisimo';

export interface RarisimoTrackItem {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  score: number;
  previousScore: number;
  roundPoints: number;
  rank: number;
  previousRank: number;
  rankDelta: number;
  connected: boolean;
  isLeader: boolean;
  isNewLeader: boolean;
  overtookCount: number;
  hasSubmitted?: boolean;
}

const LANE_COLORS = [
  { fill: 'from-amber-400 via-yellow-300 to-amber-500', ring: '#fbbf24', glow: 'rgba(251,191,36,0.55)' },
  { fill: 'from-fuchsia-500 via-purple-400 to-violet-500', ring: '#e879f9', glow: 'rgba(232,121,249,0.5)' },
  { fill: 'from-sky-400 via-cyan-300 to-indigo-500', ring: '#38bdf8', glow: 'rgba(56,189,248,0.5)' },
  { fill: 'from-emerald-400 via-teal-300 to-cyan-500', ring: '#34d399', glow: 'rgba(52,211,153,0.45)' },
  { fill: 'from-pink-500 via-rose-400 to-fuchsia-500', ring: '#f472b6', glow: 'rgba(244,114,182,0.5)' },
  { fill: 'from-violet-400 via-indigo-400 to-purple-600', ring: '#a78bfa', glow: 'rgba(167,139,250,0.48)' },
  { fill: 'from-orange-400 via-amber-400 to-rose-500', ring: '#fb923c', glow: 'rgba(251,146,60,0.45)' },
  { fill: 'from-lime-400 via-emerald-400 to-teal-500', ring: '#a3e635', glow: 'rgba(163,230,53,0.45)' },
  { fill: 'from-cyan-400 via-sky-400 to-blue-500', ring: '#22d3ee', glow: 'rgba(34,211,238,0.45)' },
  { fill: 'from-rose-400 via-pink-400 to-violet-500', ring: '#fb7185', glow: 'rgba(251,113,133,0.45)' },
];

export function buildTrackItemsFromPlayers(players: RarisimoPlayer[]): RarisimoTrackItem[] {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.bestPoints !== a.bestPoints) return b.bestPoints - a.bestPoints;
    if (b.validCount !== a.validCount) return b.validCount - a.validCount;
    return a.name.localeCompare(b.name, 'es');
  });

  let currentRank = 1;
  return sorted.map((p, idx) => {
    if (idx > 0 && p.score < sorted[idx - 1].score) {
      currentRank = idx + 1;
    }
    return {
      playerId: p.id,
      playerName: p.name,
      playerAvatar: p.avatar,
      score: p.score,
      previousScore: p.score,
      roundPoints: 0,
      rank: currentRank,
      previousRank: currentRank,
      rankDelta: 0,
      connected: p.connected,
      isLeader: currentRank === 1 && p.score > 0,
      isNewLeader: false,
      overtookCount: 0,
      hasSubmitted: p.hasSubmitted,
    };
  });
}

export function buildTrackItemsFromLeaderboard(
  board: RarisimoLeaderboardRow[],
): RarisimoTrackItem[] {
  return board.map((r) => ({
    playerId: r.playerId,
    playerName: r.playerName,
    playerAvatar: r.playerAvatar,
    score: r.score,
    previousScore: r.previousScore,
    roundPoints: r.roundPoints,
    rank: r.rank,
    previousRank: r.previousRank,
    rankDelta: r.rankDelta,
    connected: r.connected,
    isLeader: r.isLeader,
    isNewLeader: r.isNewLeader,
    overtookCount: r.overtookCount,
  }));
}

interface RarisimoCompetitionTrackProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  round: number;
  totalRounds: number;
  variant: 'compact' | 'full';
  /** When true, animates smoothly from previousScore -> score after a short beat */
  animateMovement?: boolean;
  leaderChanged?: boolean;
  title?: string;
}

export const RarisimoCompetitionTrack: React.FC<RarisimoCompetitionTrackProps> = ({
  items,
  currentPlayerId,
  round,
  totalRounds,
  variant,
  animateMovement = false,
  leaderChanged = false,
  title,
}) => {
  const [settled, setSettled] = useState(!animateMovement);

  useEffect(() => {
    if (!animateMovement) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const t = setTimeout(() => setSettled(true), 220);
    return () => clearTimeout(t);
  }, [animateMovement, round, items]);

  const isSolo = items.length === 1;

  // Compute dynamic scale:
  // - Solo mode: percentage of theoretical match maximum (totalRounds * 100)
  // - Multiplayer: smooth camera framing keeping leader near 90-96% while preserving proportional spacing
  const maxScale = useMemo(() => {
    if (isSolo) return Math.max(100, totalRounds * 100);
    const highestDisplayed = items.reduce(
      (m, it) => Math.max(m, it.score, it.previousScore),
      0,
    );
    const minReference = Math.max(100, Math.min(totalRounds * 100, Math.max(120, Math.ceil(highestDisplayed / 50) * 50)));
    return Math.max(minReference, highestDisplayed);
  }, [isSolo, items, totalRounds]);

  // Sort for display list (highest current score first)
  const ordered = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (b.score !== a.score) return b.score - a.score;
        return a.playerName.localeCompare(b.playerName, 'es');
      }),
    [items],
  );

  // Detect ties by score
  const tieCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const it of items) {
      map.set(it.score, (map.get(it.score) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const getPct = (score: number) => {
    if (maxScale <= 0) return 0;
    const raw = (Math.max(0, score) / maxScale) * 100;
    return Math.max(0, Math.min(100, raw));
  };

  // ==================== SOLO PROGRESS TRACK ====================
  if (isSolo) {
    const me = items[0];
    const shownScore = settled ? me.score : me.previousScore;
    const pct = getPct(shownScore);
    const avgPerRound = round > 0 ? Math.round(me.score / round) : 0;

    return (
      <section
        aria-label="Tu pista de progreso individual"
        className={`rounded-3xl border border-violet-400/35 bg-gradient-to-r from-[#14082b]/92 via-[#190a36]/92 to-[#100621]/92 backdrop-blur-xl ${
          variant === 'compact' ? 'px-4 py-3' : 'p-5 sm:p-6'
        } shadow-[0_12px_40px_rgba(0,0,0,0.45),0_0_32px_rgba(139,92,246,0.18)]`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-violet-500/25 border border-violet-300/40 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-fuchsia-300" />
            </span>
            <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-violet-100 truncate">
              {title || 'Modo Solitario · Tu Progreso'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-xs tabular-nums">
            {me.roundPoints > 0 && settled && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black rarisimo-pop-in">
                +{me.roundPoints}
              </span>
            )}
            <span className="font-display text-lg sm:text-2xl text-amber-300">
              {shownScore}
              <span className="text-violet-300/65 text-xs sm:text-sm font-sans font-bold ml-1">
                / {maxScale} pts
              </span>
            </span>
          </div>
        </div>

        {/* Personal Track Rail */}
        <div className="relative h-10 sm:h-12 flex items-center">
          <div className="relative w-full h-3.5 sm:h-4 rounded-full bg-black/55 border border-violet-400/25 overflow-hidden">
            {/* Milestone ticks */}
            {[25, 50, 75].map((mark) => (
              <span
                key={mark}
                className="absolute top-0 bottom-0 w-px bg-white/15"
                style={{ left: `${mark}%` }}
              />
            ))}
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-400 rarisimo-track-fill shadow-[0_0_20px_rgba(232,121,249,0.65)]"
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
          </div>

          {/* Moving personal avatar */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rarisimo-racer-move z-10"
            style={{ left: `clamp(18px, ${pct}%, calc(100% - 18px))` }}
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-amber-300 via-fuchsia-500 to-violet-700 p-[2px] shadow-[0_0_24px_rgba(251,191,36,0.65)]">
              <div className="w-full h-full rounded-[14px] bg-[#140728] flex items-center justify-center text-lg sm:text-xl">
                {me.playerAvatar}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-violet-300/75 font-semibold mt-1 tabular-nums">
          <span>0</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span className="text-amber-300 font-bold flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> {maxScale} (100/ronda)
          </span>
        </div>
        {variant === 'full' && (
          <div className="mt-2.5 text-center text-xs text-violet-200/80 tabular-nums">
            Media por ronda: <strong className="text-white">{avgPerRound} pts</strong>
          </div>
        )}
      </section>
    );
  }

  // ==================== MULTIPLAYER COMPACT TRACK (QUESTION PHASE) ====================
  if (variant === 'compact') {
    return (
      <section
        aria-label="Carrera en vivo de jugadores"
        className="rounded-2xl border border-violet-400/30 bg-[#100622]/85 backdrop-blur-xl px-3 sm:px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-violet-200">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>Carrera en vivo · {items.length} jugadores</span>
          </div>
          <span className="text-[10px] font-bold text-violet-300/75 tabular-nums">
            Meta dinámica: {maxScale} pts
          </span>
        </div>

        {/* Overhead mini track bar (visible desktop & mobile) */}
        <div className="relative h-8 rounded-full bg-black/50 border border-white/10 overflow-hidden mb-2">
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-violet-500/20 via-fuchsia-400/35 to-amber-400/60" />
          {ordered.map((p, idx) => {
            const pct = getPct(p.score);
            const isMe = p.playerId === currentPlayerId;
            const palette = LANE_COLORS[idx % LANE_COLORS.length];
            const isTied = (tieCounts.get(p.score) ?? 0) > 1;
            // Slightly fan vertically if tied so avatars remain identifiable
            const yOffset = isTied ? ((idx % 2 === 0 ? -1 : 1) * 3) : 0;

            return (
              <div
                key={p.playerId}
                title={`#${p.rank} ${p.playerName}: ${p.score} pts`}
                className="absolute top-1/2 rarisimo-racer-move"
                style={{
                  left: `clamp(16px, ${pct}%, calc(100% - 16px))`,
                  transform: `translate(-50%, calc(-50% + ${yOffset}px))`,
                  zIndex: p.isLeader ? 20 : isMe ? 15 : 10 - Math.min(9, idx),
                }}
              >
                <div
                  className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs sm:text-sm bg-[#160a2e] border-2 ${
                    p.isLeader
                      ? 'border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.8)]'
                      : isMe
                      ? 'border-white shadow-[0_0_10px_rgba(255,255,255,0.6)]'
                      : 'border-violet-400/50'
                  }`}
                  style={{ borderColor: p.isLeader ? '#fbbf24' : isMe ? '#ffffff' : palette.ring }}
                >
                  {p.playerAvatar}
                  {p.isLeader && (
                    <span className="absolute -top-2.5 text-[9px] leading-none">👑</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* All 1..10 players explicitly visible — zero hidden competitors, zero horizontal scroll */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {ordered.map((p, idx) => {
            const isMe = p.playerId === currentPlayerId;
            const isTied = (tieCounts.get(p.score) ?? 0) > 1;
            const palette = LANE_COLORS[idx % LANE_COLORS.length];
            return (
              <div
                key={p.playerId}
                className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] min-w-0 transition ${
                  p.isLeader
                    ? 'bg-amber-400/14 border-amber-300/45 text-amber-100'
                    : isMe
                    ? 'bg-violet-500/22 border-violet-300/55 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-violet-100/85'
                } ${!p.connected ? 'opacity-55' : ''}`}
              >
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className="font-black tabular-nums shrink-0 text-[9px] sm:text-[10px]"
                    style={{ color: p.isLeader ? '#fbbf24' : palette.ring }}
                  >
                    #{p.rank}{isTied ? '=' : ''}
                  </span>
                  <span className="shrink-0">{p.playerAvatar}</span>
                  <span className="truncate font-bold">{p.playerName}</span>
                </div>
                <span className="font-black tabular-nums shrink-0 text-white/95">
                  {p.score}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ==================== MULTIPLAYER FULL ANIMATED COMPETITION TRACK (REVEAL & FINAL) ====================
  const overtakeHighlight = ordered.some((r) => r.overtookCount > 0 || r.isNewLeader);

  return (
    <section
      aria-label="Pista de competición en directo"
      className="rounded-3xl border border-violet-400/40 bg-gradient-to-br from-[#14072b]/94 via-[#100622]/94 to-[#0a0417]/95 backdrop-blur-xl p-4 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.55),0_0_45px_rgba(139,92,246,0.2)] space-y-4 overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-amber-400/18 border border-amber-300/40 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-amber-300" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
              {title || 'Carrera en directo'}
              {leaderChanged && settled && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[10px] font-black rarisimo-pop-in">
                  ¡NUEVO LÍDER!
                </span>
              )}
            </h3>
            <div className="text-[11px] text-violet-300/75 tabular-nums">
              Todos visibles ({ordered.length}/{ordered.length}) · Escala dinámica hasta {maxScale} pts
            </div>
          </div>
        </div>

        {overtakeHighlight && settled && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold rarisimo-pop-in">
            <Flame className="w-3.5 h-3.5 text-amber-300" /> ¡Adelantamientos esta ronda!
          </div>
        )}
      </div>

      {/* Unified Animated Lanes — displays ALL 1..10 players cleanly on BOTH desktop AND mobile (zero horizontal scroll!) */}
      <div className="space-y-2 relative">
        {/* Finish/leader guide line on desktop */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute top-0 bottom-0 right-[122px] w-px border-r border-dashed border-amber-300/35 z-0"
        />

        {ordered.map((p, idx) => {
          const isMe = p.playerId === currentPlayerId;
          const isTied = (tieCounts.get(p.score) ?? 0) > 1;
          const palette = LANE_COLORS[idx % LANE_COLORS.length];
          const displayScore = settled ? p.score : p.previousScore;
          const pct = getPct(displayScore);
          const climbed = p.rankDelta > 0;
          const dropped = p.rankDelta < 0;

          return (
            <div
              key={p.playerId}
              className={`relative z-10 rounded-2xl border px-3 py-2 sm:py-2.5 transition-all duration-500 ${
                p.isLeader
                  ? 'border-amber-300/65 bg-gradient-to-r from-amber-500/14 via-fuchsia-500/10 to-[#14082b]/90 shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                  : isMe
                  ? 'border-violet-300/60 bg-violet-500/16'
                  : 'border-white/[0.08] bg-white/[0.03]'
              } ${!p.connected ? 'opacity-60' : ''}`}
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                {/* Rank & Delta */}
                <div className="w-11 sm:w-14 shrink-0 flex flex-col items-center justify-center leading-tight">
                  <span
                    className={`font-display text-lg sm:text-xl tabular-nums ${
                      p.isLeader ? 'text-amber-300' : 'text-violet-100'
                    }`}
                  >
                    #{p.rank}
                    {isTied && (
                      <span className="text-[10px] font-sans font-black text-fuchsia-300 ml-0.5">=</span>
                    )}
                  </span>
                  {settled && (climbed || dropped || (animateMovement && p.rankDelta === 0 && p.roundPoints > 0)) && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[9px] font-black tabular-nums ${
                        climbed ? 'text-emerald-300' : dropped ? 'text-rose-300' : 'text-violet-300/70'
                      }`}
                    >
                      {climbed ? (
                        <>
                          <TrendingUp className="w-2.5 h-2.5" />+{p.rankDelta}
                        </>
                      ) : dropped ? (
                        <>
                          <TrendingDown className="w-2.5 h-2.5" />
                          {p.rankDelta}
                        </>
                      ) : (
                        <Equal className="w-2.5 h-2.5" />
                      )}
                    </span>
                  )}
                </div>

                {/* Track Rail + Player Identity */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-xs sm:text-sm text-white truncate">
                        {p.playerName}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-bold text-fuchsia-300 shrink-0">(Tú)</span>
                      )}
                      {p.isLeader && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[9px] font-black shrink-0">
                          <Crown className="w-2.5 h-2.5" /> LÍDER
                        </span>
                      )}
                      {settled && p.isNewLeader && (
                        <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-fuchsia-500/25 text-fuchsia-200 text-[9px] font-black rarisimo-pop-in shrink-0">
                          ¡RELEVO!
                        </span>
                      )}
                      {settled && p.overtookCount > 0 && !p.isNewLeader && (
                        <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[9px] font-black rarisimo-pop-in shrink-0">
                          ▲ {p.overtookCount === 1 ? 'Adelanta 1' : `Adelanta ${p.overtookCount}`}
                        </span>
                      )}
                      {isTied && (
                        <span className="text-[9px] font-bold text-sky-300/90 shrink-0">
                          Empate
                        </span>
                      )}
                    </div>

                    {/* Mobile inline score */}
                    <div className="sm:hidden flex items-center gap-1.5 shrink-0 tabular-nums">
                      {settled && p.roundPoints > 0 && (
                        <span className="text-[10px] font-black text-emerald-300">
                          +{p.roundPoints}
                        </span>
                      )}
                      <span className="font-display text-base text-white">{displayScore}</span>
                    </div>
                  </div>

                  {/* Animated Progress Track Lane */}
                  <div className="relative h-6 sm:h-7 flex items-center">
                    <div className="relative w-full h-2.5 sm:h-3 rounded-full bg-black/60 border border-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${
                          p.isLeader ? 'from-amber-400 via-yellow-300 to-amber-500' : palette.fill
                        } rarisimo-track-fill`}
                        style={{
                          width: `${Math.max(pct, displayScore > 0 ? 3 : 0)}%`,
                          boxShadow: `0 0 14px ${p.isLeader ? 'rgba(251,191,36,0.7)' : palette.glow}`,
                        }}
                      />
                    </div>

                    {/* Gliding Avatar Token */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rarisimo-racer-move z-10"
                      style={{ left: `clamp(14px, ${pct}%, calc(100% - 14px))` }}
                    >
                      <div
                        className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-sm sm:text-base bg-[#160a2e] border-2 ${
                          p.isLeader ? 'rarisimo-leader-pulse' : ''
                        }`}
                        style={{
                          borderColor: p.isLeader ? '#fbbf24' : palette.ring,
                          boxShadow: `0 0 14px ${p.isLeader ? 'rgba(251,191,36,0.75)' : palette.glow}`,
                        }}
                      >
                        {p.playerAvatar}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Desktop score column */}
                <div className="hidden sm:flex w-[98px] shrink-0 items-center justify-end gap-2 tabular-nums">
                  {settled && p.roundPoints > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-black rarisimo-pop-in">
                      +{p.roundPoints}
                    </span>
                  )}
                  <span className="font-display text-2xl text-white leading-none">
                    {displayScore}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
