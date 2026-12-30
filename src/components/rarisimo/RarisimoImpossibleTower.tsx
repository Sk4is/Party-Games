import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Sparkles, Flame, User, CheckCircle2 } from 'lucide-react';
import type { RarisimoLeaderboardRow, RarisimoPlayer } from '../../types/rarisimo';

export interface RarisimoTrackItem {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  /** Persistent horizontal tower lane (0..9) — never recalculated from leaderboard order! */
  laneIndex: number;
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

const CLIMBER_COLORS = [
  { ring: '#fbbf24', bg: 'rgba(251,191,36,0.18)', glow: 'rgba(251,191,36,0.6)', text: '#fde68a' },
  { ring: '#e879f9', bg: 'rgba(232,121,249,0.16)', glow: 'rgba(232,121,249,0.55)', text: '#f5d0fe' },
  { ring: '#38bdf8', bg: 'rgba(56,189,248,0.16)', glow: 'rgba(56,189,248,0.55)', text: '#bae6fd' },
  { ring: '#34d399', bg: 'rgba(52,211,153,0.16)', glow: 'rgba(52,211,153,0.52)', text: '#a7f3d0' },
  { ring: '#f472b6', bg: 'rgba(244,114,182,0.16)', glow: 'rgba(244,114,182,0.55)', text: '#fbcfe8' },
  { ring: '#a78bfa', bg: 'rgba(167,139,250,0.16)', glow: 'rgba(167,139,250,0.52)', text: '#ddd6fe' },
  { ring: '#fb923c', bg: 'rgba(251,146,60,0.16)', glow: 'rgba(251,146,60,0.52)', text: '#fed7aa' },
  { ring: '#a3e635', bg: 'rgba(163,230,53,0.15)', glow: 'rgba(163,230,53,0.48)', text: '#d9f99d' },
  { ring: '#22d3ee', bg: 'rgba(34,211,238,0.16)', glow: 'rgba(34,211,238,0.52)', text: '#a5f3fc' },
  { ring: '#fb7185', bg: 'rgba(251,113,133,0.16)', glow: 'rgba(251,113,133,0.52)', text: '#fecdd3' },
];

const TOWER_STRATA = [
  { id: 'crown', label: 'Corona Astral', minPct: 80, color: '#fbbf24' },
  { id: 'crystal', label: 'Aguja de Cristal', minPct: 60, color: '#c084fc' },
  { id: 'emerald', label: 'Terrazas de Esmeralda', minPct: 40, color: '#34d399' },
  { id: 'ruins', label: 'Ruinas Antiguas', minPct: 20, color: '#38bdf8' },
  { id: 'mist', label: 'Valle de la Bruma', minPct: 0, color: '#94a3b8' },
] as const;

const STARS = [
  { x: 12, y: 8, s: 2, d: 0 },
  { x: 24, y: 18, s: 1.5, d: 1.2 },
  { x: 35, y: 6, s: 2.2, d: 2.4 },
  { x: 64, y: 10, s: 1.8, d: 0.7 },
  { x: 78, y: 15, s: 2.4, d: 1.8 },
  { x: 89, y: 7, s: 1.5, d: 3.1 },
  { x: 9, y: 31, s: 1.6, d: 2.0 },
  { x: 91, y: 28, s: 2, d: 0.4 },
  { x: 17, y: 49, s: 1.4, d: 1.5 },
  { x: 83, y: 46, s: 1.7, d: 2.8 },
  { x: 11, y: 68, s: 1.8, d: 0.9 },
  { x: 87, y: 63, s: 1.4, d: 1.9 },
  { x: 22, y: 82, s: 1.2, d: 2.2 },
  { x: 76, y: 79, s: 1.5, d: 3.5 },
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
      laneIndex: typeof p.laneIndex === 'number' ? p.laneIndex : idx % 10,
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
  return board.map((r, idx) => ({
    playerId: r.playerId,
    playerName: r.playerName,
    playerAvatar: r.playerAvatar,
    laneIndex: typeof r.laneIndex === 'number' ? r.laneIndex : idx % 10,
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

function getStratumForScore(score: number, maxScale: number) {
  const pct = maxScale > 0 ? (score / maxScale) * 100 : 0;
  return TOWER_STRATA.find((s) => pct >= s.minPct) ?? TOWER_STRATA[TOWER_STRATA.length - 1];
}

function getColorForPlayer(playerId: string, allIdsSorted: string[]) {
  const idx = Math.max(0, allIdsSorted.indexOf(playerId));
  return CLIMBER_COLORS[idx % CLIMBER_COLORS.length];
}

interface PositionedToken {
  item: RarisimoTrackItem;
  xPct: number;
  yPx: number;
  side: 'left' | 'right' | 'center';
  isTied: boolean;
  tieIndex: number;
  tieCount: number;
  palette: (typeof CLIMBER_COLORS)[number];
  displayScore: number;
}

export interface RarisimoImpossibleTowerProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  round: number;
  totalRounds: number;
  variant: 'tower-desktop' | 'tower-mobile' | 'reveal';
  animateMovement?: boolean;
  leaderChanged?: boolean;
  title?: string;
  showSubmissionStatus?: boolean;
}

export const RarisimoImpossibleTower: React.FC<RarisimoImpossibleTowerProps> = ({
  items,
  currentPlayerId,
  round,
  totalRounds,
  variant,
  animateMovement = false,
  leaderChanged = false,
  title,
  showSubmissionStatus = false,
}) => {
  const [settled, setSettled] = useState(!animateMovement);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const defaultH = variant === 'tower-mobile' ? 236 : variant === 'reveal' ? 490 : 530;
  const [stageHeight, setStageHeight] = useState<number>(defaultH);
  const [stageWidth, setStageWidth] = useState<number>(variant === 'tower-mobile' ? 320 : 420);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 40) setStageHeight(rect.height);
      if (rect.width > 40) setStageWidth(rect.width);
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!animateMovement) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const t = setTimeout(() => setSettled(true), 240);
    return () => clearTimeout(t);
  }, [animateMovement, round, items]);

  const isSolo = items.length === 1;
  const isCompact = variant === 'tower-mobile';

  // Deterministic palette assignment by playerId order so colors NEVER flicker across overtakes
  const stableIds = useMemo(
    () => [...items].map((i) => i.playerId).sort(),
    [items],
  );

  // Dynamic tower summit altitude scale
  const maxScale = useMemo(() => {
    if (isSolo) return Math.max(100, totalRounds * 100);
    const highest = items.reduce((m, it) => Math.max(m, it.score, it.previousScore), 0);
    if (highest === 0) return Math.max(100, totalRounds * 40);
    return Math.max(100, Math.ceil((highest * 1.08) / 25) * 25);
  }, [isSolo, items, totalRounds]);

  // Sort for display & legend (strictly highest score first)
  const ordered = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (b.score !== a.score) return b.score - a.score;
        return a.playerName.localeCompare(b.playerName, 'es');
      }),
    [items],
  );

  // Compute physical positions along the central vertical tower spire
  const positioned = useMemo<PositionedToken[]>(() => {
    const topPad = isCompact ? 34 : 58;
    const bottomPad = isCompact ? 26 : 44;
    const usableH = Math.max(80, stageHeight - topPad - bottomPad);

    // Group players by their displayed score so ties fan horizontally around their exact altitude
    const byScore = new Map<number, RarisimoTrackItem[]>();
    for (const it of ordered) {
      const ds = settled ? it.score : it.previousScore;
      const list = byScore.get(ds) ?? [];
      list.push(it);
      byScore.set(ds, list);
    }

    const tokens: PositionedToken[] = [];
    const sortedEntries = Array.from(byScore.entries()).sort((a, b) => b[0] - a[0]);

    let wingToggle = 0;

    for (const [displayScore, group] of sortedEntries) {
      const ratio = maxScale > 0 ? Math.max(0, Math.min(1, displayScore / maxScale)) : 0;
      const rawY = topPad + (1 - ratio) * usableH;

      group.forEach((item, idx) => {
        const isTied = group.length > 1;
        const palette = getColorForPlayer(item.playerId, stableIds);

        let xPct = 50;
        let side: 'left' | 'right' | 'center' = 'center';

        if (isSolo) {
          xPct = 50;
          side = 'right';
        } else if (isCompact) {
          // Compact mobile tower: tight fan across the spire so all 1-10 avatars stay distinct
          if (group.length === 1) {
            const offset = item.isLeader ? 0 : (wingToggle % 2 === 0 ? -1 : 1) * 14;
            xPct = 50 + offset;
            side = offset < 0 ? 'left' : offset > 0 ? 'right' : 'center';
            wingToggle += 1;
          } else {
            const maxSpread = Math.min(38, group.length * 7.5);
            const step = group.length > 1 ? (maxSpread * 2) / (group.length - 1) : 0;
            xPct = 50 - maxSpread + idx * step;
            side = xPct < 48 ? 'left' : xPct > 52 ? 'right' : 'center';
          }
        } else if (isTied) {
          // Desktop / reveal ties: fan cleanly left/right of the spire so no avatars overlap
          const slots = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5];
          const slot = slots[idx] ?? idx;
          const unit = stageWidth >= 430 ? 11.5 : 10;
          xPct = Math.max(14, Math.min(86, 50 + slot * unit));
          side = slot < 0 ? 'left' : 'right';
        } else if (item.isLeader && displayScore > 0) {
          xPct = 50;
          side = 'right';
        } else {
          // Alternate non-tied players cleanly along left/right carved ledges
          side = wingToggle % 2 === 0 ? 'left' : 'right';
          xPct = side === 'left' ? 37 : 63;
          wingToggle += 1;
        }

        tokens.push({
          item,
          xPct,
          yPx: rawY,
          side,
          isTied,
          tieIndex: idx,
          tieCount: group.length,
          palette,
          displayScore,
        });
      });
    }

    // Gentle vertical nudging ONLY for non-compact label readability when distinct scores sit < 18px apart
    // Wait: preserve exact ordering! Higher displayScore must ALWAYS have yPx <= lower displayScore.
    if (!isCompact && tokens.length > 1) {
      const leftSide = tokens.filter((t) => t.side === 'left').sort((a, b) => b.displayScore - a.displayScore);
      const rightSide = tokens.filter((t) => t.side === 'right').sort((a, b) => b.displayScore - a.displayScore);
      const minGap = variant === 'reveal' ? 34 : 30;
      const spreadSide = (arr: PositionedToken[]) => {
        for (let i = 1; i < arr.length; i++) {
          // Never push above a strictly higher scorer, only downward into available space
          if (arr[i].displayScore < arr[i - 1].displayScore && arr[i].yPx - arr[i - 1].yPx < minGap) {
            arr[i].yPx = Math.min(stageHeight - bottomPad + 16, arr[i - 1].yPx + minGap);
          }
        }
      };
      spreadSide(leftSide);
      spreadSide(rightSide);
    }

    return tokens;
  }, [ordered, settled, maxScale, stageHeight, stageWidth, isCompact, isSolo, stableIds, variant]);

  const leader = ordered[0];
  const leaderY = useMemo(() => {
    const t = positioned.find((p) => p.item.playerId === leader?.playerId);
    return t?.yPx ?? stageHeight - 40;
  }, [positioned, leader, stageHeight]);

  const currentSoloStratum = isSolo && leader ? getStratumForScore(settled ? leader.score : leader.previousScore, maxScale) : null;
  const overtakeHighlight = ordered.some((r) => r.overtookCount > 0 || r.isNewLeader);

  return (
    <section
      aria-label="La Torre Imposible: competición vertical en vivo"
      className="relative rounded-3xl border border-violet-400/40 bg-[#0b041c]/95 overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.6),0_0_45px_rgba(124,58,237,0.22)] flex flex-col"
    >
      {/* Header Bar */}
      <div className={`relative z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-[#12072b]/85 backdrop-blur-md ${isCompact ? 'px-3 py-2' : 'px-4 py-3'}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`${isCompact ? 'w-6 h-6' : 'w-8 h-8'} rounded-xl bg-gradient-to-br from-amber-400/25 to-fuchsia-500/25 border border-amber-300/40 flex items-center justify-center shrink-0`}>
            {isSolo ? <User className={`${isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-amber-200`} /> : <Sparkles className={`${isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-amber-200`} />}
          </span>
          <div className="min-w-0">
            <h3 className={`${isCompact ? 'text-[11px]' : 'text-xs sm:text-sm'} font-black uppercase tracking-wider text-white truncate flex items-center gap-1.5`}>
              {title || (isSolo ? 'La Torre Imposible · Solitario' : 'La Torre Imposible')}
              {leaderChanged && settled && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[9px] font-black rarisimo-pop-in shrink-0">
                  ¡NUEVO LÍDER!
                </span>
              )}
            </h3>
            {!isCompact && (
              <div className="text-[10px] sm:text-[11px] text-violet-300/80 tabular-nums truncate">
                {isSolo
                  ? `Estrato actual: ${currentSoloStratum?.label} · Meta ${maxScale} pts`
                  : `${ordered.length}/${ordered.length} escaladores visibles · Cima ${maxScale} pts`}
              </div>
            )}
          </div>
        </div>

        {isCompact ? (
          <span className="text-[10px] font-extrabold text-amber-200 tabular-nums shrink-0">
            {leader && leader.score > 0 ? `👑 ${leader.playerName.slice(0, 8)} ${leader.score}` : `Cima ${maxScale}`}
          </span>
        ) : overtakeHighlight && settled ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10px] font-black rarisimo-pop-in shrink-0">
            <Flame className="w-3 h-3 text-amber-300" /> ¡Adelantamientos!
          </span>
        ) : (
          <span className="text-[10px] font-bold text-violet-200/75 tabular-nums shrink-0">
            Ronda {Math.max(1, round)}/{totalRounds}
          </span>
        )}
      </div>

      {/* Main Fantasy Tower World Stage */}
      <div
        ref={stageRef}
        className={`relative w-full overflow-hidden select-none ${
          isCompact
            ? 'h-[236px]'
            : variant === 'reveal'
            ? 'h-[450px] sm:h-[520px]'
            : 'h-[510px] lg:h-[560px]'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 90% 42% at 50% 8%, rgba(168,85,247,0.34), transparent 62%), radial-gradient(ellipse 75% 45% at 50% 100%, rgba(14,165,233,0.18), transparent 65%), linear-gradient(180deg, #0c0521 0%, #160a3a 28%, #12153d 62%, #0a1428 84%, #060916 100%)',
        }}
      >
        {/* Starry sky layer */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {STARS.map((st, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-white rarisimo-twinkle"
              style={{
                left: `${st.x}%`,
                top: `${st.y}%`,
                width: `${st.s}px`,
                height: `${st.s}px`,
                animationDelay: `${st.d}s`,
                boxShadow: '0 0 6px rgba(255,255,255,0.8)',
              }}
            />
          ))}
        </div>

        {/* Crescent moon silhouette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-5 right-6 w-11 h-11 rounded-full opacity-70"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #fef3c7 0%, #c4b5fd 60%, transparent 72%)',
            boxShadow: '0 0 36px rgba(254,243,199,0.28)',
          }}
        >
          <div className="absolute -top-1 -right-1 w-9 h-9 rounded-full bg-[#0f0629]" />
        </div>

        {/* Atmospheric SVG Fantasy World (Floating Islands, Tower Spire, Crystals, Summit Portal) */}
        <svg
          viewBox="0 0 400 560"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="rarTowerStone" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e1538" />
              <stop offset="48%" stopColor="#352661" />
              <stop offset="100%" stopColor="#160f2b" />
            </linearGradient>
            <linearGradient id="rarEnergyVein" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#c084fc" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.95" />
            </linearGradient>
            <radialGradient id="rarPortalGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
              <stop offset="40%" stopColor="#c084fc" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="rarIslandGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d2c6d" />
              <stop offset="40%" stopColor="#231a44" />
              <stop offset="100%" stopColor="#0f0b20" />
            </linearGradient>
          </defs>

          {/* Summit Arcane Portal halo */}
          <circle cx="200" cy="48" r="56" fill="url(#rarPortalGlow)" />

          {/* Floating Fantasy Islands (Left & Right parallax) */}
          <g className="rarisimo-float-slow">
            <polygon points="34,155 106,155 96,175 74,196 46,176" fill="url(#rarIslandGrad)" opacity="0.88" />
            <ellipse cx="70" cy="155" rx="36" ry="6" fill="#4c3585" opacity="0.9" />
            <polygon points="62,152 67,131 73,152" fill="#e879f9" opacity="0.85" />
            <polygon points="75,153 79,138 83,153" fill="#38bdf8" opacity="0.8" />
          </g>

          <g className="rarisimo-float-alt">
            <polygon points="292,235 368,235 358,255 330,282 304,256" fill="url(#rarIslandGrad)" opacity="0.88" />
            <ellipse cx="330" cy="235" rx="38" ry="6.5" fill="#3f5e7e" opacity="0.88" />
            <polygon points="321,232 327,209 333,232" fill="#34d399" opacity="0.85" />
            <polygon points="336,233 341,217 346,233" fill="#a78bfa" opacity="0.78" />
          </g>

          <g className="rarisimo-float-slow">
            <polygon points="24,358 102,358 90,382 64,405 34,380" fill="url(#rarIslandGrad)" opacity="0.82" />
            <ellipse cx="63" cy="358" rx="39" ry="6" fill="#2e4a5e" opacity="0.85" />
            <polygon points="52,355 57,338 62,355" fill="#38bdf8" opacity="0.75" />
          </g>

          <g className="rarisimo-float-alt">
            <polygon points="298,425 376,425 362,450 338,476 308,448" fill="url(#rarIslandGrad)" opacity="0.84" />
            <ellipse cx="337" cy="425" rx="39" ry="6" fill="#343061" opacity="0.88" />
            <polygon points="330,422 335,402 340,422" fill="#c084fc" opacity="0.8" />
          </g>

          {/* Subtle background distant spire silhouettes */}
          <polygon points="122,560 132,330 144,320 156,560" fill="#130d2a" opacity="0.6" />
          <polygon points="244,560 256,305 268,318 280,560" fill="#120c28" opacity="0.6" />

          {/* Main Central Tower Spire (Impossible Tower) */}
          <path
            d="M150,560 L166,435 L162,422 L172,338 L168,325 L178,242 L174,230 L183,148 L180,136 L190,62 L210,62 L220,136 L217,148 L226,230 L222,242 L232,325 L228,338 L238,422 L234,435 L250,560 Z"
            fill="url(#rarTowerStone)"
            stroke="#6d4aff"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />

          {/* Carved stone balcony ledges corresponding to the 5 altitude strata */}
          <rect x="171" y="138" width="58" height="7" rx="3" fill="#4c3585" stroke="#fbbf24" strokeOpacity="0.55" strokeWidth="1" />
          <rect x="165" y="232" width="70" height="7" rx="3" fill="#3b2c69" stroke="#c084fc" strokeOpacity="0.5" strokeWidth="1" />
          <rect x="158" y="327" width="84" height="7" rx="3" fill="#2e3660" stroke="#34d399" strokeOpacity="0.48" strokeWidth="1" />
          <rect x="150" y="423" width="100" height="8" rx="3" fill="#262c52" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1" />

          {/* Central Luminous Mana Vein rising to the summit */}
          <line x1="200" y1="548" x2="200" y2="62" stroke="url(#rarEnergyVein)" strokeWidth="4" strokeLinecap="round" opacity="0.82" />
          <line x1="200" y1="548" x2="200" y2="62" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" strokeDasharray="6 14" />

          {/* Tiny glowing tower windows */}
          {[178, 206, 272, 300, 368, 396, 466, 496].map((wy, wi) => (
            <rect
              key={wi}
              x={wi % 2 === 0 ? 185 : 209}
              y={wy}
              width="5"
              height="10"
              rx="2.5"
              fill={wy < 220 ? '#fde68a' : wy < 350 ? '#c084fc' : '#38bdf8'}
              opacity="0.72"
            />
          ))}

          {/* Ground misty base platform */}
          <path d="M90,560 Q200,518 310,560 Z" fill="#171230" opacity="0.92" />
          <path d="M126,560 Q200,534 274,560 Z" fill="#261c4a" opacity="0.85" />
        </svg>

        {/* Animated Rotating Arcane Portal at the Summit */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 flex items-center justify-center ${
            isCompact ? 'top-2 w-12 h-12' : 'top-3 w-20 h-20'
          }`}
        >
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-amber-300/65 rarisimo-portal-spin" />
          <div className="absolute inset-1.5 rounded-full border border-fuchsia-300/70 rarisimo-portal-spin-rev" />
          <div className="w-2/3 h-2/3 rounded-full bg-gradient-to-br from-amber-200/80 via-fuchsia-400/65 to-violet-700/60 blur-[1px] rarisimo-crystal-pulse shadow-[0_0_26px_rgba(251,191,36,0.75)]" />
        </div>

        {/* Soft Parallax Mist Layers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 rarisimo-mist-drift"
          style={{
            background:
              'radial-gradient(ellipse 80% 90% at 50% 100%, rgba(56,189,248,0.22), rgba(124,58,237,0.12) 48%, transparent 75%)',
          }}
        />

        {/* Altitude Stratum Labels (desktop & reveal) */}
        {!isCompact && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {TOWER_STRATA.map((s) => {
              const topPct = 10 + (1 - s.minPct / 100) * 76;
              return (
                <div
                  key={s.id}
                  className="absolute left-2.5 right-2.5 flex items-center justify-between text-[9px] font-black uppercase tracking-[0.14em]"
                  style={{ top: `${Math.min(91, topPct)}%` }}
                >
                  <span
                    className="opacity-65 hidden sm:inline px-1.5 py-0.5 rounded bg-[#0c0521]/60"
                    style={{ color: s.color }}
                  >
                    {s.label}
                  </span>
                  <span className="h-px flex-1 mx-2 bg-white/[0.06]" />
                  <span className="text-violet-300/45 tabular-nums font-bold">
                    {Math.round((s.minPct / 100) * maxScale)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Vertical Radiant Beam Highlighting the Leader's Altitude */}
        {leader && leader.score > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-24 rounded-full blur-xl opacity-35 rarisimo-climb-token"
            style={{
              top: 0,
              height: '96px',
              background: 'radial-gradient(circle, #fbbf24 0%, rgba(232,121,249,0.4) 55%, transparent 75%)',
              transform: `translate(-50%, ${Math.max(0, leaderY - 48)}px)`,
            }}
          />
        )}

        {/* Animated Player Climbers (ALL 1–10 players ALWAYS rendered!) */}
        {positioned.map((tok) => {
          const { item, xPct, yPx, side, isTied, palette, displayScore } = tok;
          const isMe = item.playerId === currentPlayerId;
          const xPx = (xPct / 100) * stageWidth;
          const showDelta = settled && animateMovement && item.roundPoints > 0;
          const climbed = item.rankDelta > 0;

          return (
            <div
              key={item.playerId}
              className="absolute top-0 left-0 rarisimo-climb-token"
              style={{
                transform: `translate3d(${Math.round(xPx)}px, ${Math.round(yPx)}px, 0)`,
                zIndex: item.isLeader ? 40 : isMe ? 35 : 20 - Math.min(10, item.rank),
              }}
            >
              {/* Token Center Anchor */}
              <div className={`relative -translate-x-1/2 -translate-y-1/2 ${!item.connected ? 'opacity-55' : ''}`}>
                {/* Floating Name / Score Pedestal Label (desktop & reveal) */}
                {!isCompact && (
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2 py-0.5 rounded-xl border backdrop-blur-md whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                      side === 'left' ? 'right-[calc(100%+7px)] flex-row-reverse' : 'left-[calc(100%+7px)]'
                    } ${
                      item.isLeader
                        ? 'bg-[#2a1506]/90 border-amber-300/75 text-amber-100'
                        : isMe
                        ? 'bg-[#24104d]/92 border-violet-300/80 text-white'
                        : 'bg-[#0e0722]/86 border-white/15 text-violet-100'
                    }`}
                  >
                    <span className="font-bold text-[11px] max-w-[92px] truncate">
                      {item.playerName}
                    </span>
                    <span
                      className="font-display text-xs tabular-nums leading-none"
                      style={{ color: item.isLeader ? '#fde68a' : palette.text }}
                    >
                      {displayScore}
                    </span>
                    {isTied && (
                      <span className="text-[9px] font-black text-sky-300">=</span>
                    )}
                    {showDelta && (
                      <span className="text-[10px] font-black text-emerald-300 tabular-nums rarisimo-pop-in">
                        +{item.roundPoints}
                      </span>
                    )}
                    {settled && animateMovement && climbed && (
                      <span className="text-[9px] font-black text-amber-300 rarisimo-pop-in">
                        ▲{item.rankDelta}
                      </span>
                    )}
                    {showSubmissionStatus && item.hasSubmitted && (
                      <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />
                    )}
                  </div>
                )}

                {/* Avatar Pedestal Orb */}
                <div
                  className={`relative rounded-full flex items-center justify-center bg-[#14082b] border-2 ${
                    isCompact ? 'w-7 h-7 text-sm' : item.isLeader ? 'w-10 h-10 text-lg rarisimo-leader-pulse' : 'w-8 h-8 text-base'
                  }`}
                  title={`#${item.rank} ${item.playerName}: ${item.score} pts`}
                  style={{
                    borderColor: item.isLeader ? '#fbbf24' : isMe ? '#ffffff' : palette.ring,
                    boxShadow: `0 0 ${item.isLeader ? '22px' : '12px'} ${
                      item.isLeader ? 'rgba(251,191,36,0.8)' : palette.glow
                    }`,
                  }}
                >
                  {item.playerAvatar}

                  {/* Floating Golden Crown on Leader */}
                  {item.isLeader && (
                    <Crown
                      className={`absolute text-amber-300 fill-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] ${
                        isCompact ? '-top-2.5 w-3.5 h-3.5' : '-top-3.5 w-4.5 h-4.5'
                      }`}
                    />
                  )}

                  {/* Compact mobile round points badge */}
                  {isCompact && showSubmissionStatus && item.hasSubmitted && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#0b041c]" />
                  )}
                </div>

                {/* Floating glowing rune platform under each climber */}
                <div
                  aria-hidden="true"
                  className="mx-auto mt-0.5 h-1 rounded-full opacity-80"
                  style={{
                    width: isCompact ? '18px' : item.isLeader ? '30px' : '22px',
                    backgroundColor: item.isLeader ? '#fbbf24' : palette.ring,
                    boxShadow: `0 0 8px ${palette.glow}`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact All-Players Roster Under Tower (guarantees ALL 1–10 names & scores readable with zero scroll!) */}
      <div className={`relative z-20 border-t border-white/10 bg-[#0d0521]/92 ${isCompact ? 'p-2' : 'p-2.5 sm:p-3'}`}>
        {isSolo ? (
          <div className="flex items-center justify-between text-xs text-violet-100 px-1 tabular-nums">
            <span className="font-bold flex items-center gap-1.5">
              <span className="text-base">{ordered[0].playerAvatar}</span>
              <span>{ordered[0].playerName}</span>
            </span>
            <span className="font-display text-base text-amber-300">
              {settled ? ordered[0].score : ordered[0].previousScore}{' '}
              <span className="font-sans text-[11px] font-bold text-violet-300/70">/ {maxScale} pts</span>
            </span>
          </div>
        ) : (
          <div className={`grid ${isCompact ? 'grid-cols-2 gap-1' : 'grid-cols-2 gap-1.5'}`}>
            {ordered.map((p) => {
              const isMe = p.playerId === currentPlayerId;
              const palette = getColorForPlayer(p.playerId, stableIds);
              const isTied = ordered.filter((o) => o.score === p.score).length > 1;
              return (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] min-w-0 ${
                    p.isLeader
                      ? 'bg-amber-400/14 border-amber-300/45 text-amber-100'
                      : isMe
                      ? 'bg-violet-500/20 border-violet-300/55 text-white'
                      : 'bg-white/[0.03] border-white/[0.07] text-violet-100/85'
                  } ${!p.connected ? 'opacity-50' : ''}`}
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
                  <div className="flex items-center gap-1 shrink-0 tabular-nums">
                    {settled && animateMovement && p.roundPoints > 0 && (
                      <span className="text-[9px] font-black text-emerald-300">+{p.roundPoints}</span>
                    )}
                    <span className="font-black text-white">{settled ? p.score : p.previousScore}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
