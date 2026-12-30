import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, User, CheckCircle2, Compass } from 'lucide-react';
import type { RarisimoTierId } from '../../types/rarisimo';
import type { RarisimoTrackItem } from './RarisimoImpossibleTower';
import { playAscentRarityCue } from './rarisimoAudio';

// Coherent hand-painted 2D fantasy environment assets (generated via generate_image)
import bgBaseRuins from '../../assets/images/rarisimo_bg_base_ruins_1798648212319.jpg';
import bgStormDawn from '../../assets/images/rarisimo_bg_storm_dawn_1798648211242.jpg';
import bgCloudSummit from '../../assets/images/rarisimo_bg_cloud_summit_1798648211226.jpg';
import towerTerraceImg from '../../assets/images/rarisimo_tower_terrace_1798648212448.jpg';
import summitCastleImg from '../../assets/images/rarisimo_summit_castle_1798648212824.jpg';
import floatingIslandImg from '../../assets/images/rarisimo_floating_island_1798648212734.jpg';

/**
 * 7 evolving fantasy regions climbing from midnight (bottom) to full daylight summit (top).
 */
export const TOWER_REGIONS = [
  { id: 'summit', label: 'Cima de lo Imposible', timeLabel: 'Pleno día', minPct: 85.7, accent: '#fef08a', chipBg: 'rgba(15,23,42,0.72)' },
  { id: 'celestial', label: 'Ascenso Celestial', timeLabel: 'Mañana', minPct: 71.4, accent: '#7dd3fc', chipBg: 'rgba(12,35,64,0.72)' },
  { id: 'clouds', label: 'Reino sobre las Nubes', timeLabel: 'Salida del sol', minPct: 57.1, accent: '#fdba74', chipBg: 'rgba(54,24,10,0.72)' },
  { id: 'dawn', label: 'Primera Luz', timeLabel: 'Amanecer', minPct: 42.8, accent: '#f9a8d4', chipBg: 'rgba(46,16,56,0.72)' },
  { id: 'storm', label: 'Santuario de Tormenta', timeLabel: 'Antes del alba', minPct: 28.5, accent: '#67e8f9', chipBg: 'rgba(8,31,46,0.75)' },
  { id: 'forest', label: 'Bosque Encantado', timeLabel: 'Noche profunda', minPct: 14.2, accent: '#6ee7b7', chipBg: 'rgba(6,38,34,0.75)' },
  { id: 'base', label: 'Base Olvidada', timeLabel: 'Medianoche', minPct: 0, accent: '#c4b5fd', chipBg: 'rgba(14,9,34,0.78)' },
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

export interface RarisimoTowerWorldProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  round: number;
  totalRounds: number;
  /** 'explore' = free camera scrolling | 'ascent' = 3s synchronized climbing cinematic | 'results' = free scroll showing settled standings */
  mode: 'explore' | 'ascent' | 'results';
  ascentTierByPlayer?: Record<string, RarisimoTierId | null>;
  leaderChanged?: boolean;
  showSubmissionStatus?: boolean;
  scrollTopRef?: React.MutableRefObject<number | null>;
  /** Trigger object incremented whenever user clicks a player emoji in the top mini progress track */
  focusPlayerRequest?: { playerId: string; nonce: number } | null;
  bottomHudReservePx?: number;
  topHudReservePx?: number;
  showControls?: boolean;
  /** Inform parent of computed adaptive maxMeters so top progress track stays synchronized */
  onMaxMetersChange?: (maxMeters: number) => void;
}

const TERRACE_PCTS = [14.2, 28.5, 42.8, 57.1, 71.4, 85.7] as const;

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
  onMaxMetersChange,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [viewportH, setViewportH] = useState(720);
  const [viewportW, setViewportW] = useState(960);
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
      const maxScroll = Math.max(0, WORLD_HEIGHT - el.clientHeight);
      const next = Math.max(0, Math.min(maxScroll, targetWorldY - visibleCenterOffset));
      el.scrollTo({ top: next, behavior });
    },
    [bottomHudReservePx, topHudReservePx],
  );

  // Compute deterministic, TELEPORT-FREE world coordinates for ALL 1–10 climbers!
  //worldX = constant(laneIndex) | worldY = monotonic(displayMeters)
  const placed = useMemo(() => {
    return items.map((item) => {
      const displayMeters =
        mode === 'ascent' ? (settled ? item.score : item.previousScore) : item.score;
      const xPct = computeStableLaneXPct(item.laneIndex, isSolo);
      const yPx = computeWorldY(displayMeters, maxMeters);
      const palette = CLIMBER_COLORS[Math.abs(item.laneIndex) % CLIMBER_COLORS.length];
      const tierHit = ascentTierByPlayer?.[item.playerId] ?? null;
      return { item, xPct, yPx, displayMeters, palette, tierHit };
    });
  }, [items, mode, settled, maxMeters, isSolo, ascentTierByPlayer]);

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

  // Initialize camera once on mount (restores saved scroll offset; NEVER snaps while typing!)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || hasInitializedScrollRef.current) return;
    hasInitializedScrollRef.current = true;

    if (scrollTopRef?.current !== null && scrollTopRef?.current !== undefined) {
      el.scrollTop = scrollTopRef.current;
      setScrollTopState(scrollTopRef.current);
      return;
    }

    const focusMeters = meItem?.score ?? 0;
    const focusY = computeWorldY(focusMeters, maxMeters);
    const maxScroll = Math.max(0, WORLD_HEIGHT - (el.clientHeight || window.innerHeight || 720));
    const initial = Math.max(0, Math.min(maxScroll, focusY - (el.clientHeight || 720) * 0.56));
    el.scrollTop = initial;
    setScrollTopState(initial);
    if (scrollTopRef) scrollTopRef.current = initial;
  }, [meItem?.score, maxMeters, scrollTopRef]);

  // Smooth camera glide when clicking any player emoji in the top horizontal progress track
  useEffect(() => {
    if (!focusPlayerRequest) return;
    const target = items.find((i) => i.playerId === focusPlayerRequest.playerId);
    if (!target) return;
    scrollToWorldY(computeWorldY(target.score, maxMeters), 'smooth');
  }, [focusPlayerRequest, items, maxMeters, scrollToWorldY]);

  // Temporary synchronized camera ride during 3-second ROUND_ASCENT (only glides up if someone actually climbed!)
  useEffect(() => {
    if (mode !== 'ascent' || !leaderItem) return;
    const startY = computeWorldY(Math.max(0, leaderItem.previousScore), maxMeters);
    const endY = computeWorldY(leaderItem.score, maxMeters);
    scrollToWorldY(startY, 'auto');
    if (leaderItem.score > leaderItem.previousScore) {
      const t = setTimeout(() => scrollToWorldY(endY, 'smooth'), 300);
      return () => clearTimeout(t);
    }
  }, [mode, round, leaderItem, maxMeters, scrollToWorldY]);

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
    const usableH = WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD;
    const pct = Math.max(0, Math.min(100, (1 - (centerWorldY - WORLD_TOP_PAD) / usableH) * 100));
    return TOWER_REGIONS.find((r) => pct >= r.minPct) ?? TOWER_REGIONS[TOWER_REGIONS.length - 1];
  }, [scrollTopState, viewportH]);

  const minimapViewportTopPct = (scrollTopState / WORLD_HEIGHT) * 100;
  const minimapViewportHeightPct = Math.min(100, (viewportH / WORLD_HEIGHT) * 100);
  const compactLabels = items.length > 6 || viewportW < 640;

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#060412]">
      {/* Persistent Scrollable Illustrated Fantasy World */}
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
          className="relative w-full overflow-hidden"
          style={{
            height: `${WORLD_HEIGHT}px`,
            background:
              'linear-gradient(180deg, #4fa8e8 0%, #7ec3f0 18%, #f4b27a 36%, #59356e 58%, #103242 78%, #07121f 100%)',
          }}
        >
          {/* ================= LAYER 1: CONTINUOUS HAND-PAINTED 2D FANTASY PANORAMA ================= */}
          {/* Top zone: Cloud Kingdom & Celestial Ascent */}
          <img
            src={bgCloudSummit}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-x-0 top-0 w-full h-[980px] object-cover object-center"
            style={{
              WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
              maskImage: 'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 74%, rgba(0,0,0,0) 100%)',
            }}
          />

          {/* Middle zone: Storm Sanctuary & First Dawn */}
          <img
            src={bgStormDawn}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-x-0 top-[760px] w-full h-[960px] object-cover object-center"
            style={{
              WebkitMaskImage:
                'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 16%, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 16%, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%)',
            }}
          />

          {/* Bottom zone: Forgotten Ruins & Enchanted Bioluminescent Forest */}
          <img
            src={bgBaseRuins}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-[980px] object-cover object-bottom"
            style={{
              WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 100%)',
              maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 100%)',
            }}
          />

          {/* Gentle contrast scrim so emojis & names pop crisply over detailed artwork */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 92% at 50% 50%, rgba(6,4,18,0.12) 0%, rgba(6,4,18,0.42) 100%)',
            }}
          />

          {/* ================= LAYER 2: SUMMIT CITADEL LANDMARK ================= */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-0 h-[360px] flex justify-center overflow-hidden"
          >
            <img
              src={summitCastleImg}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full max-w-[1160px] h-full object-cover object-top opacity-95"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 84% 88% at 50% 42%, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'radial-gradient(ellipse 84% 88% at 50% 42%, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)',
              }}
            />
          </div>

          {/* Floating Illustrated Sanctuary Islands flanking the wide climbing corridor */}
          <img
            src={floatingIslandImg}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none hidden md:block absolute left-2 top-[1180px] w-[260px] opacity-80 rarisimo-float-slow mix-blend-lighten"
            style={{
              WebkitMaskImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 46%, rgba(0,0,0,0) 78%)',
              maskImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 46%, rgba(0,0,0,0) 78%)',
            }}
          />
          <img
            src={floatingIslandImg}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none hidden lg:block absolute right-3 top-[690px] w-[240px] opacity-75 rarisimo-float-alt mix-blend-screen -scale-x-100"
            style={{
              WebkitMaskImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 44%, rgba(0,0,0,0) 76%)',
              maskImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,1) 44%, rgba(0,0,0,0) 76%)',
            }}
          />

          {/* ================= LAYER 3: WIDE ARCHITECTURAL STONE TERRACES (SPANNING ALL 10 LANES) ================= */}
          {TERRACE_PCTS.map((pct, idx) => {
            const topY = WORLD_TOP_PAD + (1 - pct / 100) * (WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD);
            return (
              <div
                key={pct}
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-x-[2%] sm:inset-x-[4%] h-[96px] overflow-hidden"
                style={{ top: `${Math.round(topY - 30)}px` }}
              >
                <img
                  src={towerTerraceImg}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center opacity-55"
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.95) 10%, rgba(0,0,0,0.95) 90%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.95) 10%, rgba(0,0,0,0.95) 90%, rgba(0,0,0,0) 100%)',
                    filter: idx >= 4 ? 'brightness(1.25) saturate(0.85)' : idx >= 2 ? 'brightness(1.08)' : 'brightness(0.95)',
                  }}
                />
                {/* Soft glowing ledge hairline */}
                <div
                  className="absolute inset-x-[6%] top-[36px] h-[2px] opacity-65"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${TOWER_REGIONS[idx]?.accent ?? '#c4b5fd'}, transparent)`,
                    boxShadow: `0 0 12px ${TOWER_REGIONS[idx]?.accent ?? '#c4b5fd'}`,
                  }}
                />
              </div>
            );
          })}

          {/* Subtle vertical lane guide threads spanning the wide tower (makes fixed lanes feel intentional!) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-[220px] inset-x-0">
            {placed.map((p) => (
              <div
                key={`lane-${p.item.playerId}`}
                className="absolute inset-y-0 w-[1px] -translate-x-1/2 opacity-20"
                style={{
                  left: `${p.xPct}%`,
                  background: `linear-gradient(180deg, transparent, ${p.palette.ring} 15%, ${p.palette.ring} 85%, transparent)`,
                }}
              />
            ))}
          </div>

          {/* Ambient fireflies / floating spores */}
          <div className="pointer-events-none absolute inset-x-0 top-[1560px] h-[680px]" aria-hidden="true">
            {[
              { x: 14, y: 80, c: '#6ee7b7', d: '0s' },
              { x: 28, y: 240, c: '#c4b5fd', d: '1.1s' },
              { x: 64, y: 120, c: '#6ee7b7', d: '2.2s' },
              { x: 82, y: 310, c: '#67e8f9', d: '0.6s' },
              { x: 22, y: 470, c: '#f0abfc', d: '1.8s' },
              { x: 76, y: 520, c: '#fde68a', d: '2.9s' },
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

          {/* Regional Horizon Signposts (labeled in METERS!) */}
          {TOWER_REGIONS.map((reg) => {
            const topY = WORLD_TOP_PAD + (1 - reg.minPct / 100) * (WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD);
            const regionMeters = Math.round((reg.minPct / 100) * maxMeters);
            return (
              <div
                key={reg.id}
                className="pointer-events-none absolute left-2.5 sm:left-5 flex items-center gap-2"
                style={{ top: `${Math.max(120, Math.min(WORLD_HEIGHT - 120, topY - 26))}px` }}
              >
                <span
                  className="px-2.5 py-1 rounded-lg border border-white/20 backdrop-blur-md text-[10px] sm:text-xs font-extrabold tracking-wide shadow-lg"
                  style={{ backgroundColor: reg.chipBg, color: reg.accent }}
                >
                  {reg.label}
                </span>
                <span className="hidden sm:inline text-[10px] font-bold text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] tabular-nums">
                  {regionMeters} m · {reg.timeLabel}
                </span>
              </div>
            );
          })}

          {/* ================= LAYER 4: ALL 1–10 STABLE-LANE CLIMBERS (VERTICAL-ONLY MOVEMENT!) ================= */}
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
            const xPx = (xPct / 100) * viewportW;

            return (
              <div
                key={item.playerId}
                data-player-lane={item.laneIndex}
                data-world-x-pct={xPct}
                data-world-y={Math.round(yPx)}
                className={`absolute top-0 left-0 ${
                  isAscent && didClimb ? 'rarisimo-climb-token-ascent' : 'rarisimo-climb-token'
                }`}
                style={{
                  // STRICT INVARIANT: xPx comes ONLY from persistent laneIndex!
                  // yPx comes ONLY from cumulative meters!
                  transform: `translate3d(${Math.round(xPx)}px, ${Math.round(yPx)}px, 0)`,
                  zIndex: item.isLeader ? 42 : isMe ? 38 : 20 + item.laneIndex,
                }}
              >
                <div className={`relative -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${!item.connected ? 'opacity-55' : ''}`}>
                  {/* Rarity-tiered vertical magical trail ONLY when player actually climbed (+m > 0) */}
                  {isAscent && settled && didClimb && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[34px] rounded-full rarisimo-ascent-trail"
                      style={{
                        width: isRarisimoHit ? '18px' : isExtraHit ? '14px' : isMidHit ? '10px' : '6px',
                        height: `${Math.max(36, Math.min(220, item.roundPoints * 2.1))}px`,
                        background: `linear-gradient(180deg, ${
                          isRarisimoHit
                            ? '#fde047'
                            : isExtraHit
                            ? '#f472b6'
                            : isMidHit
                            ? '#34d399'
                            : palette.ring
                        }, transparent)`,
                        filter: isRarisimoHit || isExtraHit ? 'blur(1px)' : undefined,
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
            style={{ backgroundColor: 'rgba(10,5,28,0.72)', color: activeRegion.accent }}
          >
            <Compass className="w-3 h-3" /> {activeRegion.label}
          </div>

          {/* Interactive Vertical Minimap */}
          <div
            className="relative flex-1 min-h-[110px] max-h-[260px] w-7 sm:w-8 rounded-full border border-white/25 bg-[#090418]/70 backdrop-blur-md overflow-hidden pointer-events-auto cursor-pointer shadow-xl"
            title="Pulsa para desplazarte por la torre"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
              scrollToWorldY(ratio * WORLD_HEIGHT, 'smooth');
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
              const topPct = Math.max(3, Math.min(97, (p.yPx / WORLD_HEIGHT) * 100));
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
              onClick={() => meItem && scrollToWorldY(computeWorldY(meItem.score, maxMeters), 'smooth')}
              title="Ir a mi personaje"
              aria-label="Ir a mi personaje"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#11082a]/85 hover:bg-violet-600/85 border border-white/25 backdrop-blur-md text-white flex items-center justify-center shadow-lg transition cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
            {!isSolo && leaderItem && (
              <button
                type="button"
                onClick={() => scrollToWorldY(computeWorldY(leaderItem.score, maxMeters), 'smooth')}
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
          <div className="px-5 py-2.5 rounded-2xl border border-amber-300/65 bg-[#12062b]/86 backdrop-blur-xl text-center shadow-[0_12px_40px_rgba(0,0,0,0.55)] rarisimo-pop-in">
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
