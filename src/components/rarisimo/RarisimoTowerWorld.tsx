import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, User, CheckCircle2, Compass } from 'lucide-react';
import type { RarisimoTierId } from '../../types/rarisimo';
import type { RarisimoTrackItem } from './RarisimoImpossibleTower';
import { playAscentRarityCue } from './rarisimoAudio';
import { RarisimoFloorTransition } from './RarisimoFloorTransition';
import {
  RegionBaseEffects,
  RegionAstronomerEffects,
  RegionLibraryEffects,
  RegionGardensEffects,
  RegionAtriumAndPalaceEffects,
  RegionSummitEffects,
} from './RarisimoLivingEffects';
import {
  WORLD_HEIGHT,
  WORLD_TOP_PAD,
  WORLD_BOTTOM_PAD,
  computeStableLaneXPct,
  computeTowerMaxMeters,
  computeWorldY,
} from './rarisimoTowerMath';

export {
  WORLD_HEIGHT,
  WORLD_TOP_PAD,
  WORLD_BOTTOM_PAD,
  computeStableLaneXPct,
  computeTowerMaxMeters,
  computeWorldY,
};

// Cohesive high-resolution hand-painted 2D cross-section castle plates (3:2 ratio)
import plateBaseImg from '../../assets/images/tower_r1_base_1798649397413.jpg';
import plateAstronomerImg from '../../assets/images/tower_r2_astronomer_1798649398026.jpg';
import plateLibraryImg from '../../assets/images/tower_r3_library_1798649398689.jpg';
import plateGardensImg from '../../assets/images/tower_r4_gardens_1798649399764.jpg';
import plateAtriumPalaceImg from '../../assets/images/tower_r5_r6_atrium_palace_1798649400362.jpg';
import plateSummitImg from '../../assets/images/tower_r7_summit_1798649400693.jpg';

/**
 * 7 interconnected fantasy regions climbing seamlessly from midnight base to sunlit summit.
 */
export const TOWER_REGIONS = [
  { id: 'summit', label: 'Cima de lo Imposible', timeLabel: 'Pleno día', minPct: 83.3, accent: '#fef08a', chipBg: 'rgba(113,63,18,0.88)' },
  { id: 'palace', label: 'Palacio Celestial', timeLabel: 'Mañana brillante', minPct: 75.0, accent: '#e0f2fe', chipBg: 'rgba(12,74,110,0.85)' },
  { id: 'atrium', label: 'Atrio Dorado', timeLabel: 'Amanecer dorado', minPct: 66.7, accent: '#fde68a', chipBg: 'rgba(92,50,14,0.86)' },
  { id: 'gardens', label: 'Jardines Colgantes', timeLabel: 'Antes del alba', minPct: 50.0, accent: '#a7f3d0', chipBg: 'rgba(10,48,42,0.86)' },
  { id: 'library', label: 'Biblioteca Encantada', timeLabel: 'Noche tardía', minPct: 33.3, accent: '#e9d5ff', chipBg: 'rgba(34,18,52,0.88)' },
  { id: 'astronomer', label: 'Cámara del Astrónomo', timeLabel: 'Noche profunda', minPct: 16.7, accent: '#bae6fd', chipBg: 'rgba(14,26,56,0.88)' },
  { id: 'base', label: 'Base Olvidada', timeLabel: 'Medianoche', minPct: 0, accent: '#cbd5e1', chipBg: 'rgba(12,16,28,0.9)' },
] as const;

const CLIMBER_COLORS = [
  { ring: '#fbbf24', glow: 'rgba(251,191,36,0.72)', text: '#fef08a' },
  { ring: '#e879f9', glow: 'rgba(232,121,249,0.68)', text: '#f5d0fe' },
  { ring: '#38bdf8', glow: 'rgba(56,189,248,0.68)', text: '#bae6fd' },
  { ring: '#34d399', glow: 'rgba(52,211,153,0.65)', text: '#a7f3d0' },
  { ring: '#f472b6', glow: 'rgba(244,114,182,0.68)', text: '#fbcfe8' },
  { ring: '#a78bfa', glow: 'rgba(167,139,250,0.65)', text: '#ddd6fe' },
  { ring: '#fb923c', glow: 'rgba(251,146,60,0.65)', text: '#fed7aa' },
  { ring: '#a3e635', glow: 'rgba(163,230,53,0.6)', text: '#d9f99d' },
  { ring: '#22d3ee', glow: 'rgba(34,211,238,0.65)', text: '#a5f3fc' },
  { ring: '#fb7185', glow: 'rgba(251,113,133,0.65)', text: '#fecdd3' },
];

export interface RarisimoTowerWorldProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  round: number;
  totalRounds: number;
  mode: 'explore' | 'ascent' | 'results';
  ascentTierByPlayer?: Record<string, RarisimoTierId | null>;
  leaderChanged?: boolean;
  showSubmissionStatus?: boolean;
  scrollTopRef?: React.MutableRefObject<number | null>;
  focusPlayerRequest?: { playerId: string; nonce: number } | null;
  bottomHudReservePx?: number;
  topHudReservePx?: number;
  showControls?: boolean;
  celebrateSummit?: boolean;
  onMaxMetersChange?: (maxMeters: number) => void;
}

const TIER_RANK: Record<RarisimoTierId, number> = {
  EVIDENTE: 1,
  CONOCIDA: 2,
  CURIOSA: 3,
  INUSUAL: 4,
  EXTRAORDINARIA: 5,
  RARISIMO: 6,
};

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
  focusPlayerRequest,
  bottomHudReservePx = 112,
  topHudReservePx = 152,
  showControls = true,
  celebrateSummit = false,
  onMaxMetersChange,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const castleRef = useRef<HTMLDivElement | null>(null);
  const [viewportH, setViewportH] = useState(720);
  const [towerW, setTowerW] = useState(960);
  const [towerH, setTowerH] = useState(WORLD_HEIGHT);
  const [scrollTopState, setScrollTopState] = useState(WORLD_HEIGHT - 720);
  const [settled, setSettled] = useState(mode !== 'ascent');
  const [userDragging, setUserDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; scrollTop: number } | null>(null);
  const hasInitializedScrollRef = useRef(false);
  const lastAudioRoundRef = useRef<number>(-1);

  const isSolo = items.length === 1;

  // Adaptive visual scale (never alters real player meters!)
  const highestMeters = useMemo(
    () => items.reduce((m, it) => Math.max(m, it.score, it.previousScore), 0),
    [items],
  );
  const maxMeters = useMemo(
    () => computeTowerMaxMeters(totalRounds, highestMeters, isSolo),
    [totalRounds, highestMeters, isSolo],
  );

  useEffect(() => {
    onMaxMetersChange?.(maxMeters);
  }, [maxMeters, onMaxMetersChange]);

  // Measure live viewport & actual rendered cross-section castle height (responsive desktop/mobile!)
  useEffect(() => {
    const scroller = scrollerRef.current;
    const castle = castleRef.current;
    const measure = () => {
      if (scroller) setViewportH(scroller.clientHeight || window.innerHeight || 720);
      if (castle) {
        if (castle.clientHeight > 200) setTowerH(castle.clientHeight);
        if (castle.clientWidth > 100) setTowerW(castle.clientWidth);
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      if (scroller) ro.observe(scroller);
      if (castle) ro.observe(castle);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Trigger synchronized 3-second ascent animation & rarity audio cue
  useEffect(() => {
    if (mode !== 'ascent') {
      setSettled(true);
      return;
    }
    setSettled(false);
    if (lastAudioRoundRef.current !== round) {
      lastAudioRoundRef.current = round;
      let bestTier: RarisimoTierId | null = null;
      if (ascentTierByPlayer) {
        for (const it of items) {
          if (it.roundPoints <= 0) continue;
          const t = ascentTierByPlayer[it.playerId] ?? null;
          if (t && (!bestTier || TIER_RANK[t] > TIER_RANK[bestTier])) {
            bestTier = t;
          }
        }
      }
      if (bestTier) {
        const audioTimer = setTimeout(() => playAscentRarityCue(bestTier), 240);
        const settleTimer = setTimeout(() => setSettled(true), 220);
        return () => {
          clearTimeout(audioTimer);
          clearTimeout(settleTimer);
        };
      }
    }
    const t = setTimeout(() => setSettled(true), 220);
    return () => clearTimeout(t);
  }, [mode, round, ascentTierByPlayer, items]);

  const scrollToWorldY = useCallback(
    (targetWorldY: number, behavior: ScrollBehavior = 'smooth') => {
      const el = scrollerRef.current;
      if (!el) return;
      const visibleCenterOffset = (el.clientHeight - bottomHudReservePx + topHudReservePx) / 2;
      const maxScroll = Math.max(0, towerH - el.clientHeight);
      const next = Math.max(0, Math.min(maxScroll, targetWorldY - visibleCenterOffset));
      el.scrollTo({ top: next, behavior });
    },
    [bottomHudReservePx, topHudReservePx, towerH],
  );

  // PURE, TELEPORT-FREE WORLD COORDINATES:
  // left = computeStableLaneXPct(laneIndex, isSolo)%  (CSS %, NEVER transitioned, ZERO resize jump!)
  // transform = translate3d(-50%, computeWorldY(displayMeters, maxMeters, towerH)px, 0)  (vertical only!)
  const placed = useMemo(() => {
    return items.map((item) => {
      const displayMeters =
        mode === 'ascent' ? (settled ? item.score : item.previousScore) : item.score;
      const xPct = computeStableLaneXPct(item.laneIndex, isSolo);
      const yPx = computeWorldY(displayMeters, maxMeters, towerH);
      const palette = CLIMBER_COLORS[Math.abs(item.laneIndex) % CLIMBER_COLORS.length];
      const tierHit = ascentTierByPlayer?.[item.playerId] ?? null;
      return { item, xPct, yPx, displayMeters, palette, tierHit };
    });
  }, [items, mode, settled, maxMeters, towerH, isSolo, ascentTierByPlayer]);

  const leaderItem = useMemo(() => {
    if (items.length === 0) return null;
    return [...items].sort((a, b) => a.rank - b.rank || b.score - a.score)[0];
  }, [items]);

  const meItem = useMemo(
    () => items.find((o) => o.playerId === currentPlayerId) ?? leaderItem,
    [items, currentPlayerId, leaderItem],
  );

  const anyClimbedThisRound = useMemo(
    () => items.some((it) => it.roundPoints > 0),
    [items],
  );

  // Initialize camera scroll position ONCE per tower session
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || hasInitializedScrollRef.current || towerH <= 200) return;
    hasInitializedScrollRef.current = true;
    if (scrollTopRef && scrollTopRef.current !== null) {
      el.scrollTop = Math.max(0, Math.min(towerH - el.clientHeight, scrollTopRef.current));
      setScrollTopState(el.scrollTop);
      return;
    }
    const targetMeters = meItem?.score ?? 0;
    const targetY = computeWorldY(targetMeters, maxMeters, towerH);
    const maxScroll = Math.max(0, towerH - el.clientHeight);
    const initial = Math.max(0, Math.min(maxScroll, targetY - el.clientHeight * 0.56));
    el.scrollTop = initial;
    setScrollTopState(initial);
    if (scrollTopRef) scrollTopRef.current = initial;
  }, [meItem?.score, maxMeters, towerH, scrollTopRef]);

  // Smooth camera glide when clicking any player emoji in the top horizontal progress track
  useEffect(() => {
    if (!focusPlayerRequest) return;
    const target = items.find((i) => i.playerId === focusPlayerRequest.playerId);
    if (!target) return;
    scrollToWorldY(computeWorldY(target.score, maxMeters, towerH), 'smooth');
  }, [focusPlayerRequest, items, maxMeters, towerH, scrollToWorldY]);

  // Temporary synchronized camera ride during 3-second ROUND_ASCENT (only glides up if someone actually climbed!)
  useEffect(() => {
    if (mode !== 'ascent' || !leaderItem) return;
    const startY = computeWorldY(Math.max(0, leaderItem.previousScore), maxMeters, towerH);
    const endY = computeWorldY(leaderItem.score, maxMeters, towerH);
    scrollToWorldY(startY, 'auto');
    if (leaderItem.score > leaderItem.previousScore) {
      const t = setTimeout(() => scrollToWorldY(endY, 'smooth'), 300);
      return () => clearTimeout(t);
    }
  }, [mode, round, leaderItem, maxMeters, towerH, scrollToWorldY]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setScrollTopState(el.scrollTop);
    if (scrollTopRef) scrollTopRef.current = el.scrollTop;
  };

  // Mouse drag-to-scroll on desktop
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

  const activeRegion = useMemo(() => {
    const centerWorldY = scrollTopState + viewportH * 0.5;
    const pct = Math.max(0, Math.min(100, (1 - centerWorldY / Math.max(1, towerH)) * 100));
    return TOWER_REGIONS.find((r) => pct >= r.minPct) ?? TOWER_REGIONS[TOWER_REGIONS.length - 1];
  }, [scrollTopState, viewportH, towerH]);

  const minimapViewportTopPct = (scrollTopState / Math.max(1, towerH)) * 100;
  const minimapViewportHeightPct = Math.min(100, (viewportH / Math.max(1, towerH)) * 100);
  const compactLabels = items.length > 6 || towerW < 640;

  // Regional meter milestones shown on architectural floor dividers
  const meterAt = (pct: number) => Math.round((pct / 100) * maxMeters);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#060914]">
      {/* Scrollable World Container */}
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
        {/* Seamless Full-Viewport Sky Backdrop surrounding the central castle cross-section */}
        <div
          className="relative w-full"
          style={{
            background:
              'linear-gradient(180deg, #439ce6 0%, #72c0f2 16%, #b4dbf5 27%, #f5c088 37%, #584376 50%, #1d2848 66%, #0b152c 82%, #040711 100%)',
          }}
        >
          {/* Outer atmospheric parallax stars & clouds (keeps ultrawide desktops gorgeous & cohesive) */}
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden opacity-45">
            <div
              className="absolute top-[10%] left-[2%] w-64 h-20 rounded-full bg-white/25 blur-2xl rarisimo-cloud-drift"
            />
            <div
              className="absolute top-[18%] right-[3%] w-72 h-20 rounded-full bg-white/20 blur-2xl rarisimo-cloud-drift"
              style={{ animationDelay: '-8s' }}
            />
          </div>

          {/* ================= ONE CONTINUOUS SEAMLESS CROSS-SECTION CASTLE ================= */}
          <div
            ref={castleRef}
            className="relative mx-auto w-full max-w-[1180px] shadow-[0_0_90px_rgba(0,0,0,0.68)]"
          >
            {/* Continuous Left & Right Carved Stone Outer Buttresses (unifying all 7 floors as ONE building!) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-2 sm:w-5 z-20 border-r border-black/35"
              style={{
                background:
                  'linear-gradient(180deg, #f8fafc 0%, #dbeafe 18%, #e2c593 34%, #475c54 52%, #36304c 69%, #273047 84%, #181f2f 100%)',
                boxShadow: 'inset -2px 0 6px rgba(0,0,0,0.45), inset 2px 0 4px rgba(255,255,255,0.2)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-2 sm:w-5 z-20 border-l border-black/35"
              style={{
                background:
                  'linear-gradient(180deg, #f8fafc 0%, #dbeafe 18%, #e2c593 34%, #475c54 52%, #36304c 69%, #273047 84%, #181f2f 100%)',
                boxShadow: 'inset 2px 0 6px rgba(0,0,0,0.45), inset -2px 0 4px rgba(255,255,255,0.2)',
              }}
            />

            {/* ---------- FLOOR 7: LA CIMA DE LO IMPOSIBLE (Radiant Daylight) ---------- */}
            <section
              data-region="summit"
              className="relative w-full aspect-[3/2] min-h-[300px] overflow-hidden bg-[#5caee9]"
            >
              <img
                src={plateSummitImg}
                alt="Cima de lo Imposible"
                draggable={false}
                loading="eager"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionSummitEffects celebrate={celebrateSummit} />
              {/* Summit plaque tucked cleanly on left */}
              <div className="pointer-events-none absolute left-3 sm:left-8 top-4 sm:top-7 z-10 inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-amber-200/70 bg-amber-950/75 text-amber-100 shadow-lg backdrop-blur-sm">
                <span className="text-[10px] sm:text-xs font-extrabold tracking-wide">Cima de lo Imposible</span>
                <span className="hidden sm:inline text-[10px] text-amber-200/90 tabular-nums">· {maxMeters} m · Pleno día</span>
              </div>
            </section>

            {/* Architectural Slab: Palace -> Summit */}
            <RarisimoFloorTransition
              theme="gold-to-summit"
              regionLabel="Palacio Celestial"
              regionMeters={meterAt(75)}
              timeLabel="Mañana brillante"
            />

            {/* ---------- FLOORS 5 & 6: ATRIO DORADO -> PALACIO CELESTIAL ---------- */}
            <section
              data-region="atrium-palace"
              className="relative w-full aspect-[3/2] min-h-[330px] overflow-hidden bg-[#4d6e9c]"
            >
              <img
                src={plateAtriumPalaceImg}
                alt="Palacio Celestial y Atrio Dorado"
                draggable={false}
                decoding="async"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionAtriumAndPalaceEffects />
              {/* Mid-level golden plaque identifying Region 5 (Golden Atrium) cleanly */}
              <div className="pointer-events-none absolute left-3 sm:left-8 bottom-8 sm:bottom-12 z-10 inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-amber-300/60 bg-amber-950/80 text-amber-100 shadow-lg backdrop-blur-sm">
                <span className="text-[10px] sm:text-xs font-extrabold tracking-wide">Atrio Dorado</span>
                <span className="hidden sm:inline text-[10px] text-amber-200/90 tabular-nums">· {meterAt(67)} m · Amanecer</span>
              </div>
            </section>

            {/* Architectural Slab: Gardens -> Golden Atrium */}
            <RarisimoFloorTransition
              theme="garden-to-gold"
              regionLabel="Jardines Colgantes"
              regionMeters={meterAt(50)}
              timeLabel="Antes del alba"
            />

            {/* ---------- FLOOR 4: JARDINES COLGANTES (Pre-Dawn) ---------- */}
            <section
              data-region="gardens"
              className="relative w-full aspect-[3/2] min-h-[310px] overflow-hidden bg-[#243448]"
            >
              <img
                src={plateGardensImg}
                alt="Jardines Colgantes"
                draggable={false}
                decoding="async"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionGardensEffects />
            </section>

            {/* Architectural Slab: Library -> Gardens */}
            <RarisimoFloorTransition
              theme="library-to-garden"
              regionLabel="Biblioteca Encantada"
              regionMeters={meterAt(33)}
              timeLabel="Noche tardía"
            />

            {/* ---------- FLOOR 3: BIBLIOTECA ENCANTADA (Late Night) ---------- */}
            <section
              data-region="library"
              className="relative w-full aspect-[3/2] min-h-[310px] overflow-hidden bg-[#1a1524]"
            >
              <img
                src={plateLibraryImg}
                alt="Biblioteca Encantada"
                draggable={false}
                decoding="async"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionLibraryEffects />
            </section>

            {/* Architectural Slab: Astronomer -> Library */}
            <RarisimoFloorTransition
              theme="night-to-library"
              regionLabel="Cámara del Astrónomo"
              regionMeters={meterAt(17)}
              timeLabel="Noche profunda"
            />

            {/* ---------- FLOOR 2: CÁMARA DEL ASTRÓNOMO (Deep Night) ---------- */}
            <section
              data-region="astronomer"
              className="relative w-full aspect-[3/2] min-h-[310px] overflow-hidden bg-[#111831]"
            >
              <img
                src={plateAstronomerImg}
                alt="Cámara del Astrónomo"
                draggable={false}
                decoding="async"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionAstronomerEffects />
            </section>

            {/* Architectural Slab: Forgotten Base -> Astronomer */}
            <RarisimoFloorTransition
              theme="slate-to-night"
              regionLabel="Base Olvidada"
              regionMeters={0}
              timeLabel="Medianoche"
            />

            {/* ---------- FLOOR 1: LA BASE OLVIDADA (Midnight Dungeon) ---------- */}
            <section
              data-region="base"
              className="relative w-full aspect-[3/2] min-h-[310px] overflow-hidden bg-[#0a0f1c]"
            >
              <img
                src={plateBaseImg}
                alt="Base Olvidada"
                draggable={false}
                loading="eager"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none w-full h-full object-cover object-center"
              />
              <RegionBaseEffects />
            </section>

            {/* Subtle full-height vertical readability veil keeping architectural art razor-sharp */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10"
              style={{
                background:
                  'radial-gradient(ellipse 84% 96% at 50% 50%, rgba(0,0,0,0.0) 0%, rgba(4,6,16,0.22) 100%)',
              }}
            />

            {/* ================= FIXED-LANE COORDINATE OVERLAY (ZERO HORIZONTAL TELEPORTATION!) ================= */}
            <div
              data-tower-lanes="true"
              className="pointer-events-none absolute inset-y-0 left-3 right-3 sm:left-6 sm:right-6 z-30"
            >
              {/* Subtle vertical lane guide lines */}
              {placed.map((p) => (
                <div
                  key={`lane-${p.item.playerId}`}
                  aria-hidden="true"
                  className="absolute inset-y-12 w-[1px] -translate-x-1/2 opacity-20"
                  style={{
                    left: `${p.xPct}%`,
                    background: `linear-gradient(180deg, transparent, ${p.palette.ring} 12%, ${p.palette.ring} 88%, transparent)`,
                  }}
                />
              ))}

              {/* ALL 1–10 Climbers — STRICT INVARIANT:
                  left = constant lane percentage (NEVER transitioned, NEVER depends on viewportW/region/rank/phase)
                  transform = translate3d(-50%, verticalYpx, 0) (compositor-only, vertical-only!) */}
              {placed.map(({ item, xPct, yPx, displayMeters, palette, tierHit }) => {
                const isMe = item.playerId === currentPlayerId;
                const isAscent = mode === 'ascent';
                const didClimb = item.roundPoints > 0;
                const isSmallHit = isAscent && settled && didClimb && item.roundPoints <= 20;
                const isMidHit = isAscent && settled && didClimb && item.roundPoints >= 35 && item.roundPoints <= 55;
                const isExtraHit = isAscent && settled && didClimb && tierHit === 'EXTRAORDINARIA';
                const isRarisimoHit = isAscent && settled && didClimb && tierHit === 'RARISIMO';
                const showGainBadge = (isAscent || mode === 'results') && settled && didClimb;
                const showZeroBadge = isAscent && settled && !didClimb;

                return (
                  <div
                    key={item.playerId}
                    data-player-lane={item.laneIndex}
                    data-world-x-pct={xPct}
                    data-world-y={Math.round(yPx)}
                    className={`absolute top-0 ${
                      isAscent && didClimb ? 'rarisimo-climb-token-ascent' : 'rarisimo-climb-token'
                    }`}
                    style={{
                      left: `${xPct}%`,
                      transform: `translate3d(-50%, ${Math.round(yPx)}px, 0)`,
                      zIndex: item.isLeader ? 42 : isMe ? 38 : 20 + item.laneIndex,
                    }}
                  >
                    <div className={`relative -translate-y-1/2 flex flex-col items-center ${!item.connected ? 'opacity-55' : ''}`}>
                      {/* Rarity-tiered vertical magical trail ONLY when player actually climbed (+m > 0) */}
                      {isAscent && settled && didClimb && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[34px] rounded-full rarisimo-ascent-trail"
                          style={{
                            width: isRarisimoHit ? '18px' : isExtraHit ? '14px' : isMidHit ? '10px' : '6px',
                            height: `${Math.max(36, Math.min(240, item.roundPoints * 2.2))}px`,
                            background: `linear-gradient(180deg, ${
                              isRarisimoHit
                                ? '#fde047'
                                : isExtraHit
                                ? '#f472b6'
                                : isMidHit
                                ? '#34d399'
                                : palette.ring
                            }, transparent)`,
                          }}
                        />
                      )}

                      {/* Dramatic Shockwave on 80 m / 100 m */}
                      {(isRarisimoHit || isExtraHit) && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[18px] left-1/2 w-16 h-16 rounded-full border-4 rarisimo-shockwave"
                          style={{
                            borderColor: isRarisimoHit ? '#fde047' : '#f472b6',
                            boxShadow: isRarisimoHit ? '0 0 36px #fde047' : '0 0 28px #f472b6',
                          }}
                        />
                      )}

                      {/* Floating "+XX m" or "+0 m" pop-up right beside character */}
                      {showGainBadge && (
                        <div
                          className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-lg border text-[11px] sm:text-xs font-black tabular-nums shadow-lg rarisimo-pop-in"
                          style={{
                            backgroundColor: isRarisimoHit
                              ? 'rgba(66,32,6,0.94)'
                              : isExtraHit
                              ? 'rgba(63,11,44,0.92)'
                              : 'rgba(6,44,34,0.9)',
                            borderColor: isRarisimoHit
                              ? '#fde047'
                              : isExtraHit
                              ? '#f472b6'
                              : '#34d399',
                            color: isRarisimoHit
                              ? '#fef08a'
                              : isExtraHit
                              ? '#fbcfe8'
                              : '#6ee7b7',
                          }}
                        >
                          +{item.roundPoints} m
                          {isRarisimoHit ? ' ★' : ''}
                        </div>
                      )}
                      {showZeroBadge && (
                        <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-lg border border-slate-400/50 bg-slate-900/90 text-[10px] font-bold text-slate-300 tabular-nums shadow">
                          +0 m
                        </div>
                      )}

                      {/* Player Emoji Avatar Medallion */}
                      <div
                        className={`relative rounded-full flex items-center justify-center bg-[#120829]/95 border-2 ${
                          item.isLeader
                            ? 'w-12 h-12 sm:w-14 sm:h-14 text-2xl sm:text-3xl rarisimo-leader-pulse'
                            : isMe
                            ? 'w-11 h-11 sm:w-12 sm:h-12 text-xl sm:text-2xl'
                            : compactLabels
                            ? 'w-9 h-9 text-lg'
                            : 'w-10 h-10 sm:w-11 sm:h-11 text-lg sm:text-xl'
                        }`}
                        style={{
                          borderColor: item.isLeader ? '#fbbf24' : isMe ? '#ffffff' : palette.ring,
                          boxShadow: isRarisimoHit
                            ? '0 0 42px rgba(253,224,71,0.95)'
                            : isExtraHit
                            ? '0 0 32px rgba(244,114,182,0.9)'
                            : isSmallHit
                            ? `0 0 18px ${palette.glow}`
                            : `0 0 ${item.isLeader ? '26px' : isMe ? '18px' : '12px'} ${
                                item.isLeader ? 'rgba(251,191,36,0.8)' : palette.glow
                              }`,
                        }}
                      >
                        {item.playerAvatar}
                        {item.isLeader && (
                          <Crown className="absolute -top-4 w-4 h-4 sm:w-5 sm:h-5 text-amber-300 fill-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]" />
                        )}
                        {showSubmissionStatus && item.hasSubmitted && (
                          <CheckCircle2 className="absolute -bottom-1 -right-1 w-4 h-4 text-emerald-300 fill-[#06241b] drop-shadow" />
                        )}
                      </div>

                      {/* Centered Lane Pedestal Bar */}
                      <div
                        aria-hidden="true"
                        className="mt-0.5 h-1.5 rounded-full opacity-95"
                        style={{
                          width: item.isLeader ? '42px' : compactLabels ? '24px' : '32px',
                          backgroundColor: item.isLeader ? '#fbbf24' : palette.ring,
                          boxShadow: `0 0 10px ${palette.glow}`,
                        }}
                      />

                      {/* Centered Non-Overlapping Name + Meters Plate directly inside its fixed lane */}
                      <div
                        className={`mt-1 px-1.5 py-0.5 rounded-lg border backdrop-blur-md text-center shadow-[0_4px_14px_rgba(0,0,0,0.65)] ${
                          item.isLeader
                            ? 'bg-[#2a1506]/92 border-amber-300/85 text-amber-100'
                            : isMe
                            ? 'bg-[#24104d]/94 border-white/80 text-white'
                            : 'bg-[#0e0722]/90 border-white/25 text-violet-100'
                        }`}
                      >
                        <div
                          className={`font-bold leading-tight truncate ${
                            compactLabels ? 'text-[9px] max-w-[54px]' : 'text-[10px] sm:text-[11px] max-w-[78px]'
                          }`}
                        >
                          {item.playerName}
                        </div>
                        <div
                          className="font-display text-[10px] sm:text-[11px] leading-tight tabular-nums"
                          style={{ color: item.isLeader ? '#fde047' : palette.text }}
                        >
                          {displayMeters} m
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ================= FLOATING CAMERA CONTROLS & MINIMAP (ALL 1–10 PLAYERS) ================= */}
      {showControls && (
        <div
          className="fixed right-2.5 sm:right-4 z-20 flex flex-col items-end gap-2 pointer-events-none"
          style={{
            top: `${Math.max(126, topHudReservePx + 6)}px`,
            bottom: `${Math.max(96, bottomHudReservePx + 12)}px`,
          }}
        >
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/20 backdrop-blur-md text-[10px] font-extrabold tracking-wide shadow-lg"
            style={{ backgroundColor: 'rgba(10,5,28,0.78)', color: activeRegion.accent }}
          >
            <Compass className="w-3 h-3" /> {activeRegion.label}
          </div>

          {/* Interactive Vertical Minimap */}
          <div
            className="relative flex-1 min-h-[110px] max-h-[260px] w-7 sm:w-8 rounded-full border border-white/25 bg-[#090418]/75 backdrop-blur-md overflow-hidden pointer-events-auto cursor-pointer shadow-xl"
            title="Pulsa para desplazarte por la torre"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
              scrollToWorldY(ratio * towerH, 'smooth');
            }}
          >
            <div
              className="pointer-events-none absolute inset-x-0 border-y border-white/60 bg-white/15"
              style={{
                top: `${minimapViewportTopPct}%`,
                height: `${minimapViewportHeightPct}%`,
              }}
            />
            {placed.map((p) => {
              const topPct = Math.max(3, Math.min(97, (p.yPx / Math.max(1, towerH)) * 100));
              const isMe = p.item.playerId === currentPlayerId;
              return (
                <span
                  key={p.item.playerId}
                  title={`${p.item.playerAvatar} ${p.item.playerName}: ${p.item.score} m`}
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

          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => meItem && scrollToWorldY(computeWorldY(meItem.score, maxMeters, towerH), 'smooth')}
              title="Ir a mi personaje"
              aria-label="Ir a mi personaje"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#11082a]/85 hover:bg-violet-600/85 border border-white/25 backdrop-blur-md text-white flex items-center justify-center shadow-lg transition cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
            {!isSolo && leaderItem && (
              <button
                type="button"
                onClick={() => scrollToWorldY(computeWorldY(leaderItem.score, maxMeters, towerH), 'smooth')}
                title="Ver al líder"
                aria-label="Ver al líder"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#261408]/85 hover:bg-amber-500/85 border border-amber-300/45 backdrop-blur-md text-amber-300 hover:text-slate-950 flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                <Crown className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Synchronized Ascent Banner (truthful copy when nobody climbed!) */}
      {mode === 'ascent' && (
        <div className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-30 flex justify-center px-4">
          <div className="px-5 py-2.5 rounded-2xl border border-amber-300/65 bg-[#12062b]/88 backdrop-blur-xl text-center shadow-[0_12px_40px_rgba(0,0,0,0.55)] rarisimo-pop-in">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
              Ascenso · Ronda {round}
            </div>
            <div className="font-display text-xl sm:text-2xl text-white">
              {!anyClimbedThisRound
                ? 'Sin avance esta ronda.'
                : leaderChanged
                ? '¡Cambio de líder!'
                : '¡Subiendo metros!'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
