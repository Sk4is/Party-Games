import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, User, CheckCircle2, Compass } from 'lucide-react';
import type { RarisimoTierId } from '../../types/rarisimo';
import type { RarisimoTrackItem } from './RarisimoImpossibleTower';

/**
 * 7 distinct, evolving fantasy regions climbing from midnight (bottom) to full daylight summit (top).
 * Each region has unique architecture, scenery, platforms, lighting, and atmosphere.
 */
export const TOWER_REGIONS = [
  {
    id: 'summit',
    label: 'Cima de lo Imposible',
    timeLabel: 'Pleno día',
    minPct: 85.7,
    accent: '#fef08a',
    chipBg: 'rgba(254,240,138,0.2)',
  },
  {
    id: 'celestial',
    label: 'Ascenso Celestial',
    timeLabel: 'Mañana',
    minPct: 71.4,
    accent: '#7dd3fc',
    chipBg: 'rgba(125,211,252,0.2)',
  },
  {
    id: 'clouds',
    label: 'Reino sobre las Nubes',
    timeLabel: 'Salida del sol',
    minPct: 57.1,
    accent: '#fdba74',
    chipBg: 'rgba(253,186,116,0.2)',
  },
  {
    id: 'dawn',
    label: 'Primera Luz',
    timeLabel: 'Amanecer',
    minPct: 42.8,
    accent: '#f9a8d4',
    chipBg: 'rgba(249,168,212,0.2)',
  },
  {
    id: 'storm',
    label: 'Santuario de Tormenta',
    timeLabel: 'Antes del alba',
    minPct: 28.5,
    accent: '#67e8f9',
    chipBg: 'rgba(103,232,249,0.18)',
  },
  {
    id: 'forest',
    label: 'Bosque Encantado',
    timeLabel: 'Noche profunda',
    minPct: 14.2,
    accent: '#6ee7b7',
    chipBg: 'rgba(110,231,183,0.18)',
  },
  {
    id: 'base',
    label: 'Base Olvidada',
    timeLabel: 'Medianoche',
    minPct: 0,
    accent: '#a78bfa',
    chipBg: 'rgba(167,139,250,0.18)',
  },
] as const;

const CLIMBER_COLORS = [
  { ring: '#fbbf24', glow: 'rgba(251,191,36,0.65)', text: '#fef08a' },
  { ring: '#e879f9', glow: 'rgba(232,121,249,0.6)', text: '#f5d0fe' },
  { ring: '#38bdf8', glow: 'rgba(56,189,248,0.6)', text: '#bae6fd' },
  { ring: '#34d399', glow: 'rgba(52,211,153,0.58)', text: '#a7f3d0' },
  { ring: '#f472b6', glow: 'rgba(244,114,182,0.6)', text: '#fbcfe8' },
  { ring: '#a78bfa', glow: 'rgba(167,139,250,0.58)', text: '#ddd6fe' },
  { ring: '#fb923c', glow: 'rgba(251,146,60,0.58)', text: '#fed7aa' },
  { ring: '#a3e635', glow: 'rgba(163,230,53,0.55)', text: '#d9f99d' },
  { ring: '#22d3ee', glow: 'rgba(34,211,238,0.58)', text: '#a5f3fc' },
  { ring: '#fb7185', glow: 'rgba(251,113,133,0.58)', text: '#fecdd3' },
];

const WORLD_HEIGHT = 2100; // Tall explorable vertical tower world!
const WORLD_TOP_PAD = 180; // Space for top HUD + summit palace
const WORLD_BOTTOM_PAD = 190; // Space for bottom input HUD + forgotten base

function getColorForPlayer(playerId: string, stableIds: string[]) {
  const idx = Math.max(0, stableIds.indexOf(playerId));
  return CLIMBER_COLORS[idx % CLIMBER_COLORS.length];
}

export interface RarisimoTowerWorldProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  round: number;
  totalRounds: number;
  /** 'explore' = free camera scrolling | 'ascent' = 3s synchronized climbing cinematic | 'results' = free scroll showing settled standings */
  mode: 'explore' | 'ascent' | 'results';
  /** Optional map of playerId -> tier during ROUND_ASCENT so rarity bursts fire without spoiling text answers */
  ascentTierByPlayer?: Record<string, RarisimoTierId | null>;
  leaderChanged?: boolean;
  showSubmissionStatus?: boolean;
  /** Shared persistent scroll offset ref so typing/submitting/phase changes never snap unexpectedly */
  scrollTopRef?: React.MutableRefObject<number | null>;
  /** Extra bottom padding class/px when floating input HUD or results drawer sits above the bottom */
  bottomHudReservePx?: number;
  topHudReservePx?: number;
  /** When false, hides minimap & camera buttons (e.g. during full results overlay) */
  showControls?: boolean;
}

interface PlacedClimber {
  item: RarisimoTrackItem;
  xPct: number;
  yPx: number;
  side: 'left' | 'right';
  isTied: boolean;
  displayScore: number;
  palette: (typeof CLIMBER_COLORS)[number];
  tierHit?: RarisimoTierId | null;
}

export const RarisimoTowerWorld: React.FC<RarisimoTowerWorldProps> = ({
  items,
  currentPlayerId,
  round,
  totalRounds,
  mode,
  ascentTierByPlayer,
  leaderChanged = false,
  showSubmissionStatus = false,
  scrollTopRef,
  bottomHudReservePx = 108,
  topHudReservePx = 128,
  showControls = true,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [viewportH, setViewportH] = useState(720);
  const [viewportW, setViewportW] = useState(960);
  const [scrollTopState, setScrollTopState] = useState(WORLD_HEIGHT - 720);
  const [settled, setSettled] = useState(mode !== 'ascent');
  const [userDragging, setUserDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; scrollTop: number } | null>(null);
  const hasInitializedScrollRef = useRef(false);

  const isSolo = items.length === 1;

  // Deterministic player color mapping
  const stableIds = useMemo(() => [...items].map((i) => i.playerId).sort(), [items]);

  // Cumulative world altitude scale (NEVER resets between rounds!)
  const maxScale = useMemo(() => {
    if (isSolo) return Math.max(100, totalRounds * 100);
    const highest = items.reduce((m, it) => Math.max(m, it.score, it.previousScore), 0);
    const matchTarget = Math.max(200, totalRounds * 75);
    return Math.max(matchTarget, Math.ceil((highest * 1.15) / 50) * 50);
  }, [isSolo, items, totalRounds]);

  // Measure live viewport dimensions
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => {
      setViewportH(el.clientHeight || window.innerHeight || 720);
      setViewportW(el.clientWidth || window.innerWidth || 960);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Trigger dramatic 3-second ascent animation when entering 'ascent' mode
  useEffect(() => {
    if (mode !== 'ascent') {
      setSettled(true);
      return;
    }
    setSettled(false);
    const t = setTimeout(() => {
      setSettled(true);
    }, 260);
    return () => clearTimeout(t);
  }, [mode, round]);

  const ordered = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (b.score !== a.score) return b.score - a.score;
        return a.playerName.localeCompare(b.playerName, 'es');
      }),
    [items],
  );

  // Convert score -> vertical pixel inside the tall WORLD_HEIGHT canvas
  const scoreToWorldY = useCallback(
    (score: number) => {
      const usableH = WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD;
      const ratio = maxScale > 0 ? Math.max(0, Math.min(1, score / maxScale)) : 0;
      return WORLD_TOP_PAD + (1 - ratio) * usableH;
    },
    [maxScale],
  );

  // Position ALL 1–10 climbers with zero overlapping labels & monotonic height
  const placed = useMemo<PlacedClimber[]>(() => {
    const byScore = new Map<number, RarisimoTrackItem[]>();
    for (const it of ordered) {
      const ds = mode === 'ascent' ? (settled ? it.score : it.previousScore) : it.score;
      const list = byScore.get(ds) ?? [];
      list.push(it);
      byScore.set(ds, list);
    }

    const isNarrow = viewportW < 520;
    const out: PlacedClimber[] = [];
    const sortedEntries = Array.from(byScore.entries()).sort((a, b) => b[0] - a[0]);
    let sideToggle = 0;

    for (const [displayScore, group] of sortedEntries) {
      const baseY = scoreToWorldY(displayScore);
      group.forEach((item, idx) => {
        const isTied = group.length > 1;
        const palette = getColorForPlayer(item.playerId, stableIds);

        let side: 'left' | 'right' = sideToggle % 2 === 0 ? 'left' : 'right';
        let xPct = 50;

        if (isSolo) {
          xPct = 50;
          side = 'right';
        } else if (isTied) {
          // Fan tied players cleanly across left & right platforms so no two avatars collide
          const slots = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5];
          const slot = slots[idx] ?? idx;
          side = slot < 0 ? 'left' : 'right';
          const stepPct = isNarrow ? 8.5 : 6.2;
          xPct = Math.max(14, Math.min(86, 50 + slot * stepPct));
        } else if (item.isLeader && displayScore > 0) {
          xPct = 50;
          side = 'right';
        } else {
          xPct = side === 'left' ? (isNarrow ? 38 : 42) : (isNarrow ? 62 : 58);
          sideToggle += 1;
        }

        out.push({
          item,
          xPct,
          yPx: baseY,
          side,
          isTied,
          displayScore,
          palette,
          tierHit: ascentTierByPlayer?.[item.playerId] ?? null,
        });
      });
    }

    // Gentle vertical collision separation per wing ONLY if labels sit closer than 40px
    // Strictly keeps higher-scoring players ABOVE lower-scoring ones!
    const separateWing = (wing: PlacedClimber[]) => {
      wing.sort((a, b) => b.displayScore - a.displayScore);
      const minGap = isNarrow ? 38 : 42;
      for (let i = 1; i < wing.length; i++) {
        if (wing[i].displayScore < wing[i - 1].displayScore && wing[i].yPx - wing[i - 1].yPx < minGap) {
          wing[i].yPx = Math.min(WORLD_HEIGHT - WORLD_BOTTOM_PAD + 40, wing[i - 1].yPx + minGap);
        }
      }
    };
    separateWing(out.filter((p) => p.side === 'left'));
    separateWing(out.filter((p) => p.side === 'right'));

    return out;
  }, [ordered, mode, settled, viewportW, scoreToWorldY, stableIds, isSolo, ascentTierByPlayer]);

  const leaderItem = ordered[0];
  const meItem = ordered.find((o) => o.playerId === currentPlayerId) ?? ordered[0];

  const scrollToWorldY = useCallback(
    (targetWorldY: number, behavior: ScrollBehavior = 'smooth') => {
      const el = scrollerRef.current;
      if (!el) return;
      const visibleCenterOffset = (el.clientHeight - bottomHudReservePx + topHudReservePx) / 2;
      const maxScroll = Math.max(0, WORLD_HEIGHT - el.clientHeight);
      const next = Math.max(0, Math.min(maxScroll, targetWorldY - visibleCenterOffset));
      el.scrollTo({ top: next, behavior });
    },
    [bottomHudReservePx, topHudReservePx],
  );

  // Initialize camera once on mount (restoring saved scrollTop if available — never snaps when typing!)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || hasInitializedScrollRef.current) return;
    hasInitializedScrollRef.current = true;

    if (scrollTopRef?.current !== null && scrollTopRef?.current !== undefined) {
      el.scrollTop = scrollTopRef.current;
      setScrollTopState(scrollTopRef.current);
      return;
    }

    const focusScore = meItem?.score ?? 0;
    const focusY = scoreToWorldY(focusScore);
    const maxScroll = Math.max(0, WORLD_HEIGHT - (el.clientHeight || window.innerHeight || 720));
    const initial = Math.max(0, Math.min(maxScroll, focusY - (el.clientHeight || 720) * 0.56));
    el.scrollTop = initial;
    setScrollTopState(initial);
    if (scrollTopRef) scrollTopRef.current = initial;
  }, [meItem?.score, scoreToWorldY, scrollTopRef]);

  // Temporary camera takeover during the 3-second ROUND_ASCENT cinematic
  useEffect(() => {
    if (mode !== 'ascent' || !leaderItem) return;
    const startY = scoreToWorldY(Math.max(0, leaderItem.previousScore));
    const endY = scoreToWorldY(leaderItem.score);

    // Frame takeoff point right away, then smoothly ride upward to the new leader altitude
    scrollToWorldY(startY, 'auto');
    const t = setTimeout(() => {
      scrollToWorldY(endY, 'smooth');
    }, 340);
    return () => clearTimeout(t);
  }, [mode, round, leaderItem, scoreToWorldY, scrollToWorldY]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setScrollTopState(el.scrollTop);
    if (scrollTopRef) scrollTopRef.current = el.scrollTop;
  };

  // Mouse drag-to-scroll on desktop for tactile video-game camera exploration
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || e.button !== 0) return;
    dragStartRef.current = { y: e.clientY, scrollTop: el.scrollTop };
    setUserDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !scrollerRef.current) return;
    const dy = e.clientY - dragStartRef.current.y;
    scrollerRef.current.scrollTop = dragStartRef.current.scrollTop - dy;
  };

  const stopDragging = () => {
    dragStartRef.current = null;
    setUserDragging(false);
  };

  // Active region indicator based on camera center
  const activeRegion = useMemo(() => {
    const centerWorldY = scrollTopState + viewportH * 0.5;
    const usableH = WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD;
    const pct = Math.max(0, Math.min(100, (1 - (centerWorldY - WORLD_TOP_PAD) / usableH) * 100));
    return TOWER_REGIONS.find((r) => pct >= r.minPct) ?? TOWER_REGIONS[TOWER_REGIONS.length - 1];
  }, [scrollTopState, viewportH]);

  const minimapViewportTopPct = (scrollTopState / WORLD_HEIGHT) * 100;
  const minimapViewportHeightPct = Math.min(100, (viewportH / WORLD_HEIGHT) * 100);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#060313]">
      {/* Scrollable Interactive Tower World */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        className={`relative w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain rarisimo-no-scrollbar touch-pan-y ${
          userDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
      >
        <div
          className="relative w-full"
          style={{
            height: `${WORLD_HEIGHT}px`,
            // Continuous sky evolution: midnight -> enchanted forest -> storm -> dawn -> sunrise -> morning -> daylight summit!
            background:
              'linear-gradient(180deg, #38bdf8 0%, #60a5fa 11%, #3b82f6 18%, #7dd3fc 23%, #f59e0b 32%, #fb923c 38%, #c084fc 48%, #4c1d95 57%, #1e3a5f 66%, #0f172a 75%, #062822 86%, #070416 100%)',
          }}
        >
          {/* ================= 7 UNIQUE FANTASY REGION BACKDROPS ================= */}
          <svg
            viewBox="0 0 1200 2100"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="rwStoneMain" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1e1b33" />
                <stop offset="48%" stopColor="#3b3362" />
                <stop offset="100%" stopColor="#141126" />
              </linearGradient>
              <linearGradient id="rwStoneDay" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="48%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              <linearGradient id="rwGoldBeam" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
                <stop offset="45%" stopColor="#c084fc" stopOpacity="0.65" />
                <stop offset="80%" stopColor="#fbbf24" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#fef9c3" stopOpacity="1" />
              </linearGradient>
              <radialGradient id="rwSummitSun" cx="50%" cy="18%" r="48%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.95" />
                <stop offset="40%" stopColor="#fde68a" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="rwDawnSun" cx="50%" cy="60%" r="55%">
                <stop offset="0%" stopColor="#fed7aa" stopOpacity="0.72" />
                <stop offset="50%" stopColor="#f472b6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#7e22ce" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* REGION 7: Cima de lo Imposible (y: 0–310, Pleno día) */}
            <g>
              <rect x="0" y="0" width="1200" height="320" fill="url(#rwSummitSun)" />
              {/* Diagonal sunlit rays */}
              <polygon points="480,0 720,0 980,460 220,460" fill="#fef9c3" opacity="0.16" className="rarisimo-ray-sway" />
              {/* Grand Summit Castle spires in marble & gold */}
              <polygon points="520,255 560,110 600,255" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
              <polygon points="600,255 640,122 680,255" fill="#f8fafc" stroke="#eab308" strokeWidth="2" />
              <polygon points="560,260 600,66 640,260" fill="#ffffff" stroke="#f59e0b" strokeWidth="2.5" />
              <rect x="495" y="250" width="210" height="36" rx="10" fill="url(#rwStoneDay)" stroke="#fbbf24" strokeWidth="3" />
              {/* Victory banners */}
              <polygon points="502,250 518,250 518,312 510,298 502,312" fill="#f59e0b" />
              <polygon points="682,250 698,250 698,312 690,298 682,312" fill="#ec4899" />
              {/* Sunlit fluffy clouds */}
              <g className="rarisimo-cloud-drift" opacity="0.9">
                <ellipse cx="220" cy="210" rx="125" ry="38" fill="#ffffff" opacity="0.82" />
                <ellipse cx="165" cy="195" rx="68" ry="30" fill="#fef9c3" opacity="0.85" />
                <ellipse cx="975" cy="235" rx="140" ry="40" fill="#ffffff" opacity="0.82" />
                <ellipse cx="1020" cy="218" rx="75" ry="32" fill="#fef9c3" opacity="0.85" />
              </g>
            </g>

            {/* REGION 6: Ascenso Celestial (y: 310–600, Mañana) */}
            <g>
              <circle cx="600" cy="450" r="165" fill="none" stroke="#fef08a" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="10 14" />
              <circle cx="600" cy="450" r="225" fill="none" stroke="#e0f2fe" strokeOpacity="0.3" strokeWidth="1.5" />
              {/* Floating crystalline sanctuaries */}
              <g className="rarisimo-float-slow">
                <polygon points="240,420 350,420 325,470 295,505 265,470" fill="#e0f2fe" opacity="0.85" />
                <polygon points="278,420 295,365 312,420" fill="#7dd3fc" opacity="0.92" />
                <polygon points="295,420 307,385 320,420" fill="#fde68a" opacity="0.9" />
              </g>
              <g className="rarisimo-float-alt">
                <polygon points="850,470 960,470 935,520 905,555 875,520" fill="#e0f2fe" opacity="0.82" />
                <polygon points="888,470 905,412 922,470" fill="#bae6fd" opacity="0.9" />
              </g>
            </g>

            {/* REGION 5: Reino sobre las Nubes (y: 600–900, Salida del sol) */}
            <g>
              <circle cx="600" cy="790" r="240" fill="url(#rwDawnSun)" />
              {/* Gilded cloud-top archways */}
              <path d="M290,770 Q430,660 540,770" fill="none" stroke="#fed7aa" strokeWidth="10" strokeOpacity="0.55" />
              <path d="M660,770 Q770,660 910,770" fill="none" stroke="#fed7aa" strokeWidth="10" strokeOpacity="0.55" />
              {/* Golden domes */}
              <rect x="260" y="750" width="60" height="58" rx="6" fill="#92400e" opacity="0.55" />
              <path d="M256,750 Q290,700 324,750 Z" fill="#fbbf24" opacity="0.72" />
              <rect x="880" y="760" width="60" height="55" rx="6" fill="#92400e" opacity="0.55" />
              <path d="M876,760 Q910,710 944,760 Z" fill="#fbbf24" opacity="0.72" />
              {/* Sunrise cloud banks */}
              <g className="rarisimo-cloud-drift" opacity="0.78">
                <ellipse cx="180" cy="835" rx="180" ry="44" fill="#ffedd5" />
                <ellipse cx="1010" cy="845" rx="190" ry="48" fill="#fed7aa" />
              </g>
            </g>

            {/* REGION 4: Primera Luz (y: 900–1200, Amanecer) */}
            <g>
              {/* Soft viaduct stone arches */}
              <rect x="170" y="1030" width="860" height="16" rx="4" fill="#581c87" opacity="0.5" />
              {[250, 390, 740, 880].map((ax) => (
                <path key={ax} d={`M${ax},1046 L${ax},1140 A35,35 0 0,0 ${ax + 70},1140 L${ax + 70},1046 Z`} fill="#3b0764" opacity="0.35" />
              ))}
              {/* Floating dawn lanterns */}
              {[310, 420, 780, 895].map((lx, i) => (
                <g key={lx} className={i % 2 === 0 ? 'rarisimo-float-slow' : 'rarisimo-float-alt'}>
                  <circle cx={lx} cy={985 + (i % 2) * 35} r="10" fill="#fde68a" opacity="0.82" />
                  <circle cx={lx} cy={985 + (i % 2) * 35} r="22" fill="#f9a8d4" opacity="0.22" />
                </g>
              ))}
            </g>

            {/* REGION 3: Santuario de Tormenta (y: 1200–1500, Antes del alba) */}
            <g>
              {/* Storm clouds */}
              <ellipse cx="260" cy="1280" rx="195" ry="52" fill="#0f172a" opacity="0.82" />
              <ellipse cx="940" cy="1310" rx="205" ry="56" fill="#0c4a6e" opacity="0.72" />
              {/* Jagged thunder monoliths */}
              <polygon points="210,1490 245,1270 285,1310 305,1490" fill="#1e293b" stroke="#38bdf8" strokeOpacity="0.4" strokeWidth="2" />
              <polygon points="905,1490 935,1265 985,1300 1005,1490" fill="#1e293b" stroke="#22d3ee" strokeOpacity="0.4" strokeWidth="2" />
              {/* Distant lightning streaks */}
              <polyline points="260,1260 240,1325 268,1338 232,1430" fill="none" stroke="#a5f3fc" strokeWidth="3.5" className="rarisimo-lightning" />
              <polyline points="945,1290 925,1350 955,1362 920,1445" fill="none" stroke="#67e8f9" strokeWidth="3" className="rarisimo-lightning" />
            </g>

            {/* REGION 2: Bosque Encantado (y: 1500–1800, Noche profunda) */}
            <g>
              {/* Gnarled giant enchanted trees flanking the tower */}
              <path d="M120,1820 Q160,1660 110,1520 L185,1520 Q210,1670 245,1820 Z" fill="#052e2b" opacity="0.85" />
              <path d="M1080,1820 Q1040,1660 1090,1520 L1015,1520 Q990,1670 955,1820 Z" fill="#052e2b" opacity="0.85" />
              {/* Bioluminescent canopies & hanging vine bridges */}
              <path d="M190,1625 Q400,1675 560,1615" fill="none" stroke="#34d399" strokeOpacity="0.45" strokeWidth="3" />
              <path d="M640,1615 Q800,1675 1010,1625" fill="none" stroke="#34d399" strokeOpacity="0.45" strokeWidth="3" />
              <ellipse cx="165" cy="1535" rx="95" ry="38" fill="#065f46" opacity="0.72" />
              <ellipse cx="1035" cy="1535" rx="95" ry="38" fill="#065f46" opacity="0.72" />
              {/* Glowing forest mushrooms */}
              <ellipse cx="265" cy="1755" rx="22" ry="9" fill="#34d399" opacity="0.72" />
              <ellipse cx="935" cy="1770" rx="26" ry="10" fill="#2dd4bf" opacity="0.72" />
            </g>

            {/* REGION 1: Base Olvidada (y: 1800–2100, Medianoche) */}
            <g>
              {/* Crescent moon glow behind distant ruins */}
              <circle cx="965" cy="1875" r="46" fill="#fef3c7" opacity="0.16" />
              {/* Ancient crypt arches */}
              <path d="M230,2060 L230,1920 Q290,1850 350,1920 L350,2060 Z" fill="#130f2b" stroke="#6d28d9" strokeOpacity="0.4" strokeWidth="2" />
              <path d="M850,2060 L850,1920 Q910,1850 970,1920 L970,2060 Z" fill="#130f2b" stroke="#6d28d9" strokeOpacity="0.4" strokeWidth="2" />
              {/* Misty ground hills */}
              <path d="M0,2100 Q300,1985 600,2020 Q900,1985 1200,2100 Z" fill="#0a061c" opacity="0.96" />
              {/* Glowing base lanterns */}
              <circle cx="290" cy="1975" r="8" fill="#a78bfa" opacity="0.85" />
              <circle cx="910" cy="1975" r="8" fill="#c084fc" opacity="0.85" />
            </g>

            {/* ================= CENTRAL TOWER SPIRE (spanning all 7 regions!) ================= */}
            <path
              d="M495,2100 L525,1800 L520,1780 L542,1500 L535,1480 L552,1200 L546,1180 L560,900 L556,880 L568,600 L564,580 L576,300 L624,300 L636,580 L632,600 L644,880 L640,900 L654,1180 L648,1200 L665,1480 L658,1500 L680,1780 L675,1800 L705,2100 Z"
              fill="url(#rwStoneMain)"
              stroke="#a78bfa"
              strokeOpacity="0.38"
              strokeWidth="2.5"
            />

            {/* Carved regional stone terrace balconies */}
            {[300, 600, 900, 1200, 1500, 1800].map((ty, idx) => (
              <rect
                key={ty}
                x={510 - idx * 8}
                y={ty - 8}
                width={180 + idx * 16}
                height="16"
                rx="6"
                fill="#2e2452"
                stroke={TOWER_REGIONS[idx]?.accent ?? '#a78bfa'}
                strokeOpacity="0.65"
                strokeWidth="2"
              />
            ))}

            {/* Luminous central mana spine running from Base Olvidada to Summit */}
            <line x1="600" y1="2050" x2="600" y2="265" stroke="url(#rwGoldBeam)" strokeWidth="6" strokeLinecap="round" opacity="0.88" />
            <line x1="600" y1="2050" x2="600" y2="265" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="10 22" opacity="0.6" />

            {/* Subtle illuminated windows */}
            {Array.from({ length: 18 }).map((_, i) => {
              const wy = 350 + i * 95;
              return (
                <rect
                  key={wy}
                  x={i % 2 === 0 ? 574 : 616}
                  y={wy}
                  width="10"
                  height="20"
                  rx="5"
                  fill={wy < 700 ? '#fef08a' : wy < 1200 ? '#fdba74' : wy < 1600 ? '#67e8f9' : '#6ee7b7'}
                  opacity="0.72"
                />
              );
            })}
          </svg>

          {/* Animated Summit Arcane Portal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[48px] w-28 h-28 flex items-center justify-center"
          >
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-amber-200/80 rarisimo-portal-spin" />
            <div className="absolute inset-2.5 rounded-full border-2 border-sky-200/75 rarisimo-portal-spin-rev" />
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-white via-amber-200 to-sky-300 opacity-85 rarisimo-crystal-pulse shadow-[0_0_50px_rgba(254,240,138,0.95)]" />
          </div>

          {/* Ambient fireflies / floating spores in lower enchanted regions */}
          <div className="pointer-events-none absolute inset-x-0 top-[1480px] h-[560px]" aria-hidden="true">
            {[
              { x: 18, y: 80, c: '#6ee7b7', d: '0s' },
              { x: 32, y: 210, c: '#a78bfa', d: '1.1s' },
              { x: 71, y: 120, c: '#6ee7b7', d: '2.2s' },
              { x: 84, y: 260, c: '#67e8f9', d: '0.6s' },
              { x: 24, y: 390, c: '#c084fc', d: '1.8s' },
              { x: 78, y: 420, c: '#fde68a', d: '2.9s' },
            ].map((f, i) => (
              <span
                key={i}
                className="absolute w-2 h-2 rounded-full rarisimo-firefly"
                style={{
                  left: `${f.x}%`,
                  top: `${f.y}px`,
                  backgroundColor: f.c,
                  boxShadow: `0 0 12px ${f.c}`,
                  animationDelay: f.d,
                }}
              />
            ))}
          </div>

          {/* Regional Horizon Signposts */}
          {TOWER_REGIONS.map((reg) => {
            const topY = WORLD_TOP_PAD + (1 - reg.minPct / 100) * (WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD);
            return (
              <div
                key={reg.id}
                className="pointer-events-none absolute left-3 sm:left-6 flex items-center gap-2"
                style={{ top: `${Math.max(96, Math.min(WORLD_HEIGHT - 120, topY - 22))}px` }}
              >
                <span
                  className="px-2.5 py-1 rounded-xl border border-white/20 backdrop-blur-md text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-lg"
                  style={{ backgroundColor: reg.chipBg, color: reg.accent }}
                >
                  {reg.label}
                </span>
                <span className="hidden sm:inline text-[10px] font-bold text-white/75 drop-shadow">
                  {reg.timeLabel} · {Math.round((reg.minPct / 100) * maxScale)} pts
                </span>
              </div>
            );
          })}

          {/* ================= ALL 1–10 PLAYER CLIMBERS (PERSISTENT CUMULATIVE ALTITUDE) ================= */}
          {placed.map((p) => {
            const { item, xPct, yPx, side, isTied, displayScore, palette, tierHit } = p;
            const isMe = item.playerId === currentPlayerId;
            const isAscent = mode === 'ascent';
            const isBigHit = isAscent && settled && (tierHit === 'RARISIMO' || tierHit === 'EXTRAORDINARIA');
            const xPx = (xPct / 100) * viewportW;
            const showGain = (isAscent || mode === 'results') && settled && item.roundPoints > 0;
            const climbed = item.rankDelta > 0;

            return (
              <div
                key={item.playerId}
                className={`absolute top-0 left-0 ${
                  isAscent ? 'rarisimo-climb-token-ascent' : 'rarisimo-climb-token'
                }`}
                style={{
                  transform: `translate3d(${Math.round(xPx)}px, ${Math.round(yPx)}px, 0)`,
                  zIndex: item.isLeader ? 40 : isMe ? 35 : 20 - Math.min(10, item.rank),
                }}
              >
                <div className={`relative -translate-x-1/2 -translate-y-1/2 ${!item.connected ? 'opacity-55' : ''}`}>
                  {/* Dramatic vertical magical trail during 3-second ascent */}
                  {isAscent && settled && item.roundPoints > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full w-3 rounded-full rarisimo-ascent-trail"
                      style={{
                        height: `${Math.max(44, Math.min(180, item.roundPoints * 1.9))}px`,
                        background: `linear-gradient(180deg, ${
                          tierHit === 'RARISIMO' ? '#fde047' : tierHit === 'EXTRAORDINARIA' ? '#f472b6' : palette.ring
                        }, transparent)`,
                      }}
                    />
                  )}

                  {/* Shockwave burst on EXTRAORDINARIA / RARÍSIMO hits */}
                  {isBigHit && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-16 h-16 rounded-full border-4 rarisimo-shockwave"
                      style={{
                        borderColor: tierHit === 'RARISIMO' ? '#fde047' : '#f472b6',
                      }}
                    />
                  )}

                  {/* Non-overlapping Player Nameplate (ALWAYS shows emoji + name + score!) */}
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-xl border backdrop-blur-md whitespace-nowrap shadow-[0_6px_20px_rgba(0,0,0,0.5)] ${
                      side === 'left' ? 'right-[calc(100%+9px)] flex-row-reverse' : 'left-[calc(100%+9px)]'
                    } ${
                      item.isLeader
                        ? 'bg-[#2a1506]/90 border-amber-300/85 text-amber-100'
                        : isMe
                        ? 'bg-[#24104d]/92 border-white/80 text-white'
                        : 'bg-[#0e0722]/86 border-white/25 text-violet-100'
                    }`}
                  >
                    <span className="font-bold text-[11px] sm:text-xs max-w-[92px] sm:max-w-[120px] truncate">
                      {item.playerName}
                    </span>
                    <span
                      className="font-display text-xs sm:text-sm tabular-nums leading-none"
                      style={{ color: item.isLeader ? '#fde047' : palette.text }}
                    >
                      {displayScore}
                    </span>
                    {isTied && <span className="text-[10px] font-black text-sky-300">=</span>}
                    {showGain && (
                      <span className="text-[11px] font-black text-emerald-300 tabular-nums rarisimo-pop-in">
                        +{item.roundPoints}
                      </span>
                    )}
                    {isAscent && settled && climbed && (
                      <span className="text-[10px] font-black text-amber-300 rarisimo-pop-in">
                        ▲{item.rankDelta}
                      </span>
                    )}
                    {showSubmissionStatus && item.hasSubmitted && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    )}
                  </div>

                  {/* Player Emoji Avatar Pedestal */}
                  <div
                    className={`relative rounded-full flex items-center justify-center bg-[#120829]/95 border-2 ${
                      item.isLeader
                        ? 'w-12 h-12 sm:w-14 sm:h-14 text-2xl sm:text-3xl rarisimo-leader-pulse'
                        : isMe
                        ? 'w-11 h-11 sm:w-12 sm:h-12 text-xl sm:text-2xl'
                        : 'w-9 h-9 sm:w-11 sm:h-11 text-lg sm:text-xl'
                    }`}
                    style={{
                      borderColor: item.isLeader ? '#fbbf24' : isMe ? '#ffffff' : palette.ring,
                      boxShadow: `0 0 ${item.isLeader ? '28px' : isMe ? '20px' : '14px'} ${
                        item.isLeader ? 'rgba(251,191,36,0.85)' : palette.glow
                      }`,
                    }}
                  >
                    {item.playerAvatar}
                    {item.isLeader && (
                      <Crown className="absolute -top-4 w-5 h-5 text-amber-300 fill-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]" />
                    )}
                    {showSubmissionStatus && item.hasSubmitted && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0b041c]" />
                    )}
                  </div>

                  {/* Glowing stone hover pedestal under player */}
                  <div
                    aria-hidden="true"
                    className="mx-auto mt-1 h-1.5 rounded-full opacity-90"
                    style={{
                      width: item.isLeader ? '42px' : '30px',
                      backgroundColor: item.isLeader ? '#fbbf24' : palette.ring,
                      boxShadow: `0 0 12px ${palette.glow}`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= FLOATING CAMERA CONTROLS & MINIMAP (ALL 1–10 PLAYERS) ================= */}
      {showControls && (
        <div
          className="fixed right-2.5 sm:right-4 z-20 flex flex-col items-end gap-2 pointer-events-none"
          style={{
            top: `${Math.max(108, topHudReservePx + 8)}px`,
            bottom: `${Math.max(96, bottomHudReservePx + 12)}px`,
          }}
        >
          {/* Current Region Pill */}
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-white/20 backdrop-blur-md text-[10px] font-black uppercase tracking-wider shadow-lg"
            style={{ backgroundColor: 'rgba(10,5,28,0.68)', color: activeRegion.accent }}
          >
            <Compass className="w-3 h-3" /> {activeRegion.label}
          </div>

          {/* Interactive Vertical Minimap showing ALL 1–10 competitors */}
          <div
            className="relative flex-1 min-h-[120px] max-h-[290px] w-7 sm:w-8 rounded-full border border-white/25 bg-[#090418]/65 backdrop-blur-md overflow-hidden pointer-events-auto cursor-pointer shadow-xl"
            title="Pulsa para desplazarte por la torre"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
              scrollToWorldY(ratio * WORLD_HEIGHT, 'smooth');
            }}
          >
            {/* Current viewport bracket */}
            <div
              className="pointer-events-none absolute inset-x-0 border-y border-white/60 bg-white/15"
              style={{
                top: `${minimapViewportTopPct}%`,
                height: `${minimapViewportHeightPct}%`,
              }}
            />
            {/* Dots for ALL 1–10 players */}
            {placed.map((p) => {
              const topPct = Math.max(3, Math.min(97, (p.yPx / WORLD_HEIGHT) * 100));
              const isMe = p.item.playerId === currentPlayerId;
              return (
                <span
                  key={p.item.playerId}
                  title={`${p.item.playerAvatar} ${p.item.playerName}: ${p.item.score}`}
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    top: `${topPct}%`,
                    width: isMe || p.item.isLeader ? '10px' : '7px',
                    height: isMe || p.item.isLeader ? '10px' : '7px',
                    backgroundColor: p.item.isLeader ? '#fbbf24' : p.palette.ring,
                    border: isMe ? '2px solid #ffffff' : '1px solid rgba(0,0,0,0.45)',
                    boxShadow: `0 0 8px ${p.palette.glow}`,
                  }}
                />
              );
            })}
          </div>

          {/* Camera Quick Recenter Buttons */}
          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => meItem && scrollToWorldY(scoreToWorldY(meItem.score), 'smooth')}
              title="Ir a mi personaje"
              aria-label="Ir a mi personaje"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#11082a]/80 hover:bg-violet-600/80 border border-white/25 backdrop-blur-md text-white flex items-center justify-center shadow-lg transition cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
            {!isSolo && leaderItem && (
              <button
                type="button"
                onClick={() => scrollToWorldY(scoreToWorldY(leaderItem.score), 'smooth')}
                title="Ver al líder"
                aria-label="Ver al líder"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#261408]/80 hover:bg-amber-500/80 border border-amber-300/45 backdrop-blur-md text-amber-300 hover:text-slate-950 flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                <Crown className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Subtle Floating Ascent Banner during 3-second cinematic */}
      {mode === 'ascent' && (
        <div className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-30 flex justify-center px-4">
          <div className="px-5 py-2.5 rounded-2xl border border-amber-300/65 bg-[#12062b]/82 backdrop-blur-xl text-center shadow-[0_12px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(251,191,36,0.3)] rarisimo-pop-in">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-300">
              Ascenso · Ronda {round}
            </div>
            <div className="font-display text-xl sm:text-2xl text-white">
              {leaderChanged ? '¡CAMBIO DE LÍDER!' : '¡Subiendo posiciones!'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
