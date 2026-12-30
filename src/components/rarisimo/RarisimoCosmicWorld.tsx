import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Globe2 } from 'lucide-react';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_ASCENT_MS,
  RARISIMO_IMPACT_MS,
  type RarisimoCometStyle,
  type RarisimoLeaderboardRow,
  type RarisimoPhase,
  type RarisimoPlayer,
  type RarisimoRevealPayload,
  type RarisimoTierId,
} from '../../types/rarisimo';
import { playFlightRarityCue, playPlanetImpactCue } from './rarisimoAudio';
import {
  COSMIC_WORLD_START_X,
  computePlanetScale,
  computeRaceMaxMeters,
  computeStableLaneYPct,
  computeWorldLength,
  computeWorldX,
  interpolateCosmicPalette,
} from './rarisimoSpaceMath';
import {
  drawCelestialCometCore,
  drawCometTrailFast,
  drawFourPointStar,
  hexToRgba,
} from './rarisimoCometCanvas';
import { drawCachedDestinationPlanet } from './rarisimoPlanetRenderer';
import {
  FrameQualityMonitor,
  QUALITY_PROFILES,
  type RarisimoQualityTier,
} from './rarisimoQuality';

export interface RarisimoTrackItem {
  playerId: string;
  playerName: string;
  comet: RarisimoCometStyle;
  laneIndex: number;
  score: number;
  previousScore: number;
  roundPoints: number;
  tier: RarisimoTierId | null;
  isLeader: boolean;
  isNewLeader: boolean;
  overtookCount: number;
  hasSubmitted: boolean;
  connected: boolean;
}

interface RarisimoCosmicWorldProps {
  phase: RarisimoPhase;
  players: RarisimoPlayer[];
  totalRounds: number;
  reveal: RarisimoRevealPayload | null;
  finalLeaderboard: RarisimoLeaderboardRow[] | null;
  currentPlayerId: string;
  phaseStartedAt: number;
  phaseEndsAt: number;
  clockOffsetMs: number;
  muted?: boolean;
  showControls?: boolean;
  hideMobileControls?: boolean;
  controlsAboveFooter?: boolean;
  compactScene?: boolean;
  focusPlayerRequest?: { playerId: string; nonce: number } | null;
  replayImpactNonce?: number;
  topHudReservePx?: number;
  bottomHudReservePx?: number;
  onMaxMetersChange?: (maxMeters: number) => void;
  onRegionLabelChange?: (label: string) => void;
  onManualCameraChange?: (isManual: boolean) => void;
  cameraActionRef?: React.MutableRefObject<{ recenterMe: () => void; focusPlanet: () => void } | null>;
  qualityTier?: RarisimoQualityTier;
  autoQuality?: boolean;
  onAutoQualityDowngrade?: (tier: RarisimoQualityTier) => void;
}

interface StarParticle {
  xRatio: number;
  yRatio: number;
  radius: number;
  layer: 0 | 1 | 2;
  phase: number;
  speed: number;
  tint: string;
}

interface BeltAsteroid {
  worldXRatio: number;
  yRatio: number;
  size: number;
  rot: number;
  rotSpeed: number;
  seed: number;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dot' | 'spark' | 'ring' | 'shard';
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

const STAR_PALETTE = ['#ffffff', '#e0f2fe', '#ede9fe', '#fef3c7', '#c7d2fe'];

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

function easeInExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c === 0 ? 0 : Math.pow(2, 10 * c - 10);
}

const MAX_SPARK_POOL = 240;

function createEmptySpark(): SparkParticle {
  return {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 2,
    color: '#ffffff',
    kind: 'dot',
  };
}

export const RarisimoCosmicWorld: React.FC<RarisimoCosmicWorldProps> = ({
  phase,
  players,
  totalRounds,
  reveal,
  finalLeaderboard,
  currentPlayerId,
  phaseStartedAt,
  phaseEndsAt,
  clockOffsetMs,
  muted = false,
  showControls = true,
  hideMobileControls = false,
  controlsAboveFooter = false,
  compactScene = false,
  focusPlayerRequest = null,
  replayImpactNonce = 0,
  topHudReservePx = 148,
  bottomHudReservePx = 148,
  onMaxMetersChange,
  onRegionLabelChange,
  onManualCameraChange,
  cameraActionRef,
  qualityTier = 'high',
  autoQuality = false,
  onAutoQualityDowngrade,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isManualCamera, setIsManualCamera] = useState(false);

  useEffect(() => {
    onManualCameraChange?.(isManualCamera);
  }, [isManualCamera, onManualCameraChange]);

  const trackItems = useMemo<RarisimoTrackItem[]>(() => {
    const lbMap = new Map<string, RarisimoLeaderboardRow>();
    const revealEntryMap = new Map<string, { points: number; tier: RarisimoTierId | null }>();
    if (reveal) {
      for (const row of reveal.leaderboard) lbMap.set(row.playerId, row);
      for (const e of reveal.entries) revealEntryMap.set(e.playerId, { points: e.points, tier: e.tier });
    }
    const finalMap = new Map<string, RarisimoLeaderboardRow>();
    if (finalLeaderboard) {
      for (const row of finalLeaderboard) finalMap.set(row.playerId, row);
    }
    const topScore = players.reduce((m, p) => Math.max(m, p.score), 0);

    return players.map((p) => {
      const lb = finalMap.get(p.id) ?? lbMap.get(p.id);
      const rev = revealEntryMap.get(p.id);
      const score = lb?.score ?? p.score;
      return {
        playerId: p.id,
        playerName: p.name,
        comet: p.comet ?? DEFAULT_COMET_STYLE,
        laneIndex: p.laneIndex,
        score,
        previousScore: phase === 'ROUND_ASCENT' ? lb?.previousScore ?? p.score : score,
        roundPoints: phase === 'ROUND_ASCENT' || phase === 'ROUND_REVEAL' ? rev?.points ?? lb?.roundPoints ?? 0 : 0,
        tier: phase === 'ROUND_ASCENT' || phase === 'ROUND_REVEAL' ? rev?.tier ?? null : null,
        isLeader: lb ? lb.isLeader : topScore > 0 && score === topScore,
        isNewLeader: lb?.isNewLeader ?? false,
        overtookCount: lb?.overtookCount ?? 0,
        hasSubmitted: p.hasSubmitted,
        connected: p.connected,
      };
    });
  }, [finalLeaderboard, phase, players, reveal]);

  const highestScore = useMemo(
    () => trackItems.reduce((m, it) => Math.max(m, it.score, it.previousScore), 0),
    [trackItems],
  );
  const maxMeters = useMemo(
    () => computeRaceMaxMeters(totalRounds, highestScore),
    [highestScore, totalRounds],
  );

  useEffect(() => {
    onMaxMetersChange?.(maxMeters);
  }, [maxMeters, onMaxMetersChange]);

  // Mutable animation & interaction state kept outside React re-renders for silky 60fps
  const stateRef = useRef({
    phase,
    trackItems,
    maxMeters,
    currentPlayerId,
    phaseStartedAt,
    phaseEndsAt,
    clockOffsetMs,
    topHudReservePx,
    bottomHudReservePx,
    compactScene,
    muted,
    onRegionLabelChange,
    qualityTier,
    autoQuality,
    onAutoQualityDowngrade,
  });
  stateRef.current = {
    phase,
    trackItems,
    maxMeters,
    currentPlayerId,
    phaseStartedAt,
    phaseEndsAt,
    clockOffsetMs,
    topHudReservePx,
    bottomHudReservePx,
    compactScene,
    muted,
    onRegionLabelChange,
    qualityTier,
    autoQuality,
    onAutoQualityDowngrade,
  };

  const cameraRef = useRef({
    x: 0,
    targetX: 0,
    manual: false,
    dragging: false,
    lastPointerX: 0,
    focusPlayerId: currentPlayerId,
    focusPlanet: false,
    initialized: false,
    shakeTime: 0,
    shakeMag: 0,
  });

  const audioTriggeredRef = useRef({
    ascentKey: '',
    impactKey: '',
  });

  const impactReplayRef = useRef({
    active: false,
    startedAt: 0,
    exploded: false,
    nonce: 0,
  });

  const sparksRef = useRef<SparkParticle[]>(
    Array.from({ length: MAX_SPARK_POOL }, createEmptySpark),
  );
  const sparkCursorRef = useRef(0);

  // Trigger audio cues and camera framing on phase changes (never resetting manual pan on submit!)
  const prevPhaseRef = useRef<RarisimoPhase>(phase);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;

    if (phase === 'ROUND_ASCENT') {
      cameraRef.current.manual = false;
      cameraRef.current.focusPlanet = false;
      setIsManualCamera(false);

      const ascentKey = `${phaseStartedAt}:${reveal?.round ?? 0}`;
      if (audioTriggeredRef.current.ascentKey !== ascentKey) {
        audioTriggeredRef.current.ascentKey = ascentKey;
        let bestRank = 0;
        let bestTier: RarisimoTierId | null = null;
        const tierOrder: Record<RarisimoTierId, number> = {
          EVIDENTE: 1,
          CONOCIDA: 2,
          CURIOSA: 3,
          INUSUAL: 4,
          EXTRAORDINARIA: 5,
          RARISIMO: 6,
        };
        for (const it of trackItems) {
          if (it.roundPoints > 0 && it.tier && tierOrder[it.tier] > bestRank) {
            bestRank = tierOrder[it.tier];
            bestTier = it.tier;
          }
        }
        if (bestTier) {
          playFlightRarityCue(bestTier, muted);
        }
        if (bestTier === 'RARISIMO') {
          cameraRef.current.shakeTime = 0.55;
          cameraRef.current.shakeMag = 7;
        } else if (bestTier === 'EXTRAORDINARIA') {
          cameraRef.current.shakeTime = 0.35;
          cameraRef.current.shakeMag = 4;
        }
      }
    } else if (phase === 'PLANET_IMPACT') {
      cameraRef.current.manual = false;
      cameraRef.current.focusPlanet = true;
      setIsManualCamera(false);
      const impactKey = `impact:${phaseStartedAt}`;
      if (audioTriggeredRef.current.impactKey !== impactKey) {
        audioTriggeredRef.current.impactKey = impactKey;
        impactReplayRef.current = {
          active: true,
          startedAt: performance.now(),
          exploded: false,
          nonce: impactReplayRef.current.nonce,
        };
        playPlanetImpactCue(muted);
      }
    } else if (prev === 'ROUND_ASCENT' && phase === 'ROUND_REVEAL') {
      cameraRef.current.focusPlanet = false;
    } else if (phase === 'QUESTION_ACTIVE' && prev !== 'QUESTION_ACTIVE') {
      cameraRef.current.focusPlanet = false;
      cameraRef.current.manual = false;
      cameraRef.current.focusPlayerId = currentPlayerId;
      setIsManualCamera(false);
    }
  }, [currentPlayerId, muted, phase, phaseStartedAt, reveal?.round, trackItems]);

  // Handle local replay impact trigger from Final Results screen
  useEffect(() => {
    if (replayImpactNonce > 0 && replayImpactNonce !== impactReplayRef.current.nonce) {
      impactReplayRef.current = {
        active: true,
        startedAt: performance.now(),
        exploded: false,
        nonce: replayImpactNonce,
      };
      cameraRef.current.manual = false;
      cameraRef.current.focusPlanet = true;
      setIsManualCamera(false);
      playPlanetImpactCue(muted);
    }
  }, [muted, replayImpactNonce]);

  // Focus specific player from top progress strip
  useEffect(() => {
    if (!focusPlayerRequest) return;
    cameraRef.current.manual = false;
    cameraRef.current.focusPlanet = false;
    cameraRef.current.focusPlayerId = focusPlayerRequest.playerId;
    setIsManualCamera(focusPlayerRequest.playerId !== currentPlayerId);
  }, [currentPlayerId, focusPlayerRequest]);

  // Main Canvas rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const container = containerRef.current;
    const readContainerSize = () => {
      const nextW = Math.max(1, Math.round(container?.clientWidth || window.innerWidth));
      const nextH = Math.max(1, Math.round(container?.clientHeight || window.innerHeight));
      return { nextW, nextH };
    };

    const initialSize = readContainerSize();
    let width = initialSize.nextW;
    let height = initialSize.nextH;
    let appliedDprCap = QUALITY_PROFILES[stateRef.current.qualityTier].dprCap;
    let dpr = Math.min(window.devicePixelRatio || 1, appliedDprCap);
    let resizeRafId = 0;

    const resize = (force = false) => {
      const { nextW, nextH } = readContainerSize();
      const nextDprCap = QUALITY_PROFILES[stateRef.current.qualityTier].dprCap;
      const nextDpr = Math.min(window.devicePixelRatio || 1, nextDprCap);
      if (!force && nextW === width && nextH === height && nextDpr === dpr) {
        return;
      }
      width = nextW;
      height = nextH;
      appliedDprCap = nextDprCap;
      dpr = nextDpr;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const scheduleResize = () => {
      if (resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        resize(false);
      });
    };
    resize(true);
    window.addEventListener('resize', scheduleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(scheduleResize)
        : null;
    if (resizeObserver && container) {
      resizeObserver.observe(container);
    }

    const pool = sparksRef.current;
    const spawnSpark = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      life: number,
      maxLife: number,
      size: number,
      color: string,
      kind: SparkParticle['kind'],
      maxActive: number,
    ) => {
      const cap = Math.min(MAX_SPARK_POOL, maxActive);
      const start = sparkCursorRef.current % cap;
      for (let step = 0; step < cap; step++) {
        const idx = (start + step) % cap;
        const slot = pool[idx];
        if (!slot.active) {
          slot.active = true;
          slot.x = x;
          slot.y = y;
          slot.vx = vx;
          slot.vy = vy;
          slot.life = life;
          slot.maxLife = maxLife;
          slot.size = size;
          slot.color = color;
          slot.kind = kind;
          sparkCursorRef.current = (idx + 1) % cap;
          return;
        }
      }
      // Overwrite oldest slot when pool is saturated
      const slot = pool[start];
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = vx;
      slot.vy = vy;
      slot.life = life;
      slot.maxLife = maxLife;
      slot.size = size;
      slot.color = color;
      slot.kind = kind;
      sparkCursorRef.current = (start + 1) % cap;
    };

    const qualityMonitor = new FrameQualityMonitor(stateRef.current.qualityTier);

    const isMobileInit = width < 640;
    const stars: StarParticle[] = Array.from({ length: isMobileInit ? 110 : 210 }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2;
      return {
        xRatio: Math.random(),
        yRatio: Math.random(),
        radius: layer === 0 ? 0.6 + Math.random() * 0.7 : layer === 1 ? 1.0 + Math.random() * 0.85 : 1.5 + Math.random() * 1.15,
        layer,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.8,
        tint: STAR_PALETTE[i % STAR_PALETTE.length],
      };
    });

    const asteroids: BeltAsteroid[] = Array.from({ length: isMobileInit ? 16 : 30 }, () => ({
      worldXRatio: 0.08 + Math.random() * 0.84,
      yRatio: 0.08 + Math.random() * 0.84,
      size: 6 + Math.random() * 15,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.3,
      seed: Math.random() * 99,
    }));

    const shootingStars: ShootingStar[] = [];
    let nextShootAt = 3 + Math.random() * 4;
    let lastRegionLabel = '';
    let lastTs = performance.now();
    let elapsed = 0;
    let rafId = 0;
    let paused = document.hidden;

    const frame = (ts: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const rawDtMs = ts - lastTs;
      const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
      lastTs = ts;
      if (!prefersReduced) elapsed += dt;

      const s = stateRef.current;
      const profile = QUALITY_PROFILES[s.qualityTier];

      if (s.autoQuality && !prefersReduced) {
        const downgraded = qualityMonitor.recordFrame(rawDtMs, ts);
        if (downgraded) {
          s.onAutoQualityDowngrade?.(downgraded);
        }
      }

      if (profile.dprCap !== appliedDprCap) {
        resize();
      }

      const isMobile = width < 640;
      const worldLength = computeWorldLength(isMobile);
      const planetWorldX = COSMIC_WORLD_START_X + worldLength;
      const maxCameraX = Math.max(0, planetWorldX - width * 0.62);

      // Compute normalized round-end flight progress (0..1)
      const serverNow = Date.now() + s.clockOffsetMs;
      let ascentProgress = 1;
      if (s.phase === 'ROUND_ASCENT') {
        const dur = Math.max(1000, s.phaseEndsAt - s.phaseStartedAt || RARISIMO_ASCENT_MS);
        ascentProgress = Math.max(0, Math.min(1, (serverNow - s.phaseStartedAt) / dur));
      }

      // Check Planet Impact / Replay timer (0..1)
      const isImpactActive =
        s.phase === 'PLANET_IMPACT' ||
        (impactReplayRef.current.active && ts - impactReplayRef.current.startedAt < RARISIMO_IMPACT_MS);
      if (impactReplayRef.current.active && s.phase !== 'PLANET_IMPACT' && ts - impactReplayRef.current.startedAt >= RARISIMO_IMPACT_MS) {
        impactReplayRef.current.active = false;
        cameraRef.current.focusPlanet = false;
      }

      let impactElapsedSec = 0;
      if (isImpactActive) {
        if (s.phase === 'PLANET_IMPACT') {
          impactElapsedSec = Math.max(0, (serverNow - s.phaseStartedAt) / 1000);
          if (impactReplayRef.current.active) {
            impactElapsedSec = Math.max(impactElapsedSec, (ts - impactReplayRef.current.startedAt) / 1000);
          }
        } else {
          impactElapsedSec = Math.max(0, (ts - impactReplayRef.current.startedAt) / 1000);
        }
      }

      // Determine each comet's animated world position & Y coordinate.
      // When the mobile keyboard shrinks the visual viewport, use the actual
      // measured header/footer reserves so comets stay framed in the visible band.
      const isShortViewport = s.compactScene || height < 460;
      const minCorridor = isShortViewport ? 48 : 140;
      let safeTop = isShortViewport
        ? Math.max(0, Math.min(height - minCorridor, s.topHudReservePx))
        : Math.max(76, Math.min(height * 0.36, s.topHudReservePx));
      let safeBottom = isShortViewport
        ? Math.max(0, Math.min(height - minCorridor, s.bottomHudReservePx))
        : Math.max(82, Math.min(height * 0.34, s.bottomHudReservePx));
      if (safeTop + safeBottom > height - minCorridor) {
        const overflow = safeTop + safeBottom - (height - minCorridor);
        const total = Math.max(1, safeTop + safeBottom);
        safeTop = Math.max(0, safeTop - overflow * (safeTop / total));
        safeBottom = Math.max(0, safeBottom - overflow * (safeBottom / total));
      }
      const corridorTop = safeTop;
      const corridorHeight = Math.max(minCorridor, height - safeTop - safeBottom);
      const isSolo = s.trackItems.length <= 1;

      const leaderScore = s.trackItems.reduce((m, it) => Math.max(m, it.score), 0);
      const renderedComets = s.trackItems.map((it) => {
        let displayMeters = it.score;
        let burst = 0;
        if (s.phase === 'ROUND_ASCENT') {
          if (it.roundPoints > 0) {
            const eased =
              it.tier === 'RARISIMO' || it.tier === 'EXTRAORDINARIA'
                ? easeInOutQuart(ascentProgress)
                : easeOutCubic(ascentProgress);
            displayMeters = it.previousScore + it.roundPoints * eased;
            const tierPower =
              it.tier === 'RARISIMO'
                ? 1.0
                : it.tier === 'EXTRAORDINARIA'
                ? 0.78
                : it.tier === 'INUSUAL'
                ? 0.56
                : it.tier === 'CURIOSA'
                ? 0.38
                : 0.22;
            burst = Math.sin(ascentProgress * Math.PI) * tierPower;
          } else {
            // 0 m earned -> NO forward movement and NO boost!
            displayMeters = it.previousScore;
            burst = 0;
          }
        }

        const isWinner = leaderScore > 0 && it.score === leaderScore;
        let worldX = computeWorldX(displayMeters, s.maxMeters, worldLength);

        // During PLANET_IMPACT, winning comet(s) (including ties!) race into the planet
        if (isImpactActive && isWinner) {
          const strikeT = Math.max(0, Math.min(1, impactElapsedSec / 1.7));
          const strikeEased = easeInExpo(strikeT);
          const launchX = Math.max(worldX, planetWorldX - (isMobile ? 480 : 680));
          worldX = launchX + (planetWorldX - launchX) * strikeEased;
          burst = 0.8 + strikeT * 1.1;
        }

        const lanePct = computeStableLaneYPct(it.laneIndex, isSolo, s.trackItems.length);
        const worldY = corridorTop + (lanePct / 100) * corridorHeight;
        return { item: it, worldX, worldY, displayMeters, burst, isWinner };
      });

      // Camera target calculation (world X -> viewport offset)
      if (!cameraRef.current.manual) {
        if (isImpactActive || cameraRef.current.focusPlanet) {
          cameraRef.current.targetX = Math.max(0, planetWorldX - width * (isMobile ? 0.68 : 0.72));
        } else if (s.phase === 'ROUND_ASCENT') {
          const me = renderedComets.find((c) => c.item.playerId === s.currentPlayerId);
          const leader = [...renderedComets].sort((a, b) => b.worldX - a.worldX)[0];
          const focusX = me && me.item.roundPoints > 0 ? me.worldX : (leader?.worldX ?? COSMIC_WORLD_START_X);
          cameraRef.current.targetX = Math.max(0, Math.min(maxCameraX, focusX - width * 0.42));
        } else {
          const focusId = cameraRef.current.focusPlayerId || s.currentPlayerId;
          const target =
            renderedComets.find((c) => c.item.playerId === focusId) ??
            renderedComets.find((c) => c.item.playerId === s.currentPlayerId) ??
            renderedComets[0];
          const anchorX = target ? target.worldX : COSMIC_WORLD_START_X;
          cameraRef.current.targetX = Math.max(0, Math.min(maxCameraX, anchorX - width * (isMobile ? 0.34 : 0.38)));
        }
      } else {
        cameraRef.current.targetX = Math.max(0, Math.min(maxCameraX, cameraRef.current.targetX));
      }

      if (!cameraRef.current.initialized || prefersReduced) {
        cameraRef.current.x = cameraRef.current.targetX;
        cameraRef.current.initialized = true;
      } else {
        const smoothing = cameraRef.current.dragging ? 0.55 : isImpactActive ? 0.09 : 0.08;
        cameraRef.current.x += (cameraRef.current.targetX - cameraRef.current.x) * smoothing;
      }

      // Camera shake offset (sparingly used for high rarity / planet impact)
      let shakeX = 0;
      let shakeY = 0;
      if (!prefersReduced && cameraRef.current.shakeTime > 0) {
        cameraRef.current.shakeTime = Math.max(0, cameraRef.current.shakeTime - dt);
        const mag = cameraRef.current.shakeMag * (cameraRef.current.shakeTime / 0.55);
        shakeX = (Math.random() - 0.5) * mag * 2;
        shakeY = (Math.random() - 0.5) * mag * 2;
      }

      const camX = cameraRef.current.x - shakeX;
      const worldProgress = Math.max(0, Math.min(1, (camX + width * 0.38 - COSMIC_WORLD_START_X) / worldLength));
      const palette = interpolateCosmicPalette(worldProgress, 0.28, 0.2);

      if (palette.regionLabel !== lastRegionLabel) {
        lastRegionLabel = palette.regionLabel;
        s.onRegionLabelChange?.(palette.regionLabel);
      }

      // 1. Deep space gradient sky
      const sky = ctx.createLinearGradient(0, 0, width * 0.35, height);
      sky.addColorStop(0, palette.bgTop);
      sky.addColorStop(0.5, palette.bgMid);
      sky.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft parallax nebula clouds
      const nebShift = (camX * 0.08) % (width * 1.4);
      const neb1X = width * 0.28 - nebShift * 0.3 + Math.sin(elapsed * 0.12) * 24;
      const neb1 = ctx.createRadialGradient(neb1X, height * 0.3, 12, neb1X, height * 0.3, Math.max(width, height) * 0.48);
      neb1.addColorStop(0, palette.nebulaA);
      neb1.addColorStop(0.58, 'rgba(67, 56, 202, 0.06)');
      neb1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, width, height);

      const neb2X = width * 0.8 - nebShift * 0.2 + Math.cos(elapsed * 0.1) * 20;
      const neb2 = ctx.createRadialGradient(neb2X, height * 0.72, 12, neb2X, height * 0.72, Math.max(width, height) * 0.44);
      neb2.addColorStop(0, palette.nebulaB);
      neb2.addColorStop(0.55, 'rgba(30, 58, 138, 0.05)');
      neb2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, width, height);

      // 3. Multi-layer twinkling parallax stars (batched fillRect scaled by quality profile)
      const starCount = Math.max(24, Math.floor(stars.length * profile.starMultiplier));
      for (let i = 0; i < starCount; i++) {
        const st = stars[i];
        const pFactor = st.layer === 0 ? 0.12 : st.layer === 1 ? 0.28 : 0.48;
        const sx = ((st.xRatio * width - camX * pFactor) % width + width) % width;
        const sy = st.yRatio * height;
        const twinkle = prefersReduced
          ? 0.82
          : 0.44 + 0.56 * (0.5 + 0.5 * Math.sin(elapsed * st.speed + st.phase));
        ctx.globalAlpha = twinkle * (st.layer === 0 ? 0.55 : st.layer === 1 ? 0.8 : 0.96);
        ctx.fillStyle = st.tint;
        const sz = st.radius * 1.45;
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;

      // 4. Occasional shooting stars
      if (!prefersReduced && profile.enableShootingStars && elapsed >= nextShootAt) {
        nextShootAt = elapsed + 4.5 + Math.random() * 5.5;
        shootingStars.push({
          x: width * (0.3 + Math.random() * 0.65),
          y: Math.random() * height * 0.4,
          vx: -(300 + Math.random() * 190),
          vy: 105 + Math.random() * 75,
          life: 0,
          maxLife: 0.8 + Math.random() * 0.4,
          length: 75 + Math.random() * 55,
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const sh = shootingStars[i];
        sh.life += dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        if (sh.life >= sh.maxLife) {
          shootingStars.splice(i, 1);
          continue;
        }
        const alpha = Math.sin((sh.life / sh.maxLife) * Math.PI);
        const norm = Math.hypot(sh.vx, sh.vy) || 1;
        const tx = sh.x - (sh.vx / norm) * sh.length;
        const ty = sh.y - (sh.vy / norm) * sh.length;
        const grad = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.9})`);
        grad.addColorStop(0.4, `rgba(192,132,252,${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      // 5. Asteroid belt decorations (denser in mid-journey, scaled by quality profile)
      const asteroidCount = Math.max(4, Math.floor(asteroids.length * profile.asteroidMultiplier));
      for (let i = 0; i < asteroidCount; i++) {
        const ast = asteroids[i];
        const worldX = COSMIC_WORLD_START_X + ast.worldXRatio * worldLength;
        const sx = worldX - camX * 0.86;
        if (sx < -60 || sx > width + 60) continue;
        const visibility = Math.min(1, palette.asteroidDensity * 1.15);
        if (i % 3 === 2 && visibility < 0.4) continue;
        const sy = ast.yRatio * height + shakeY * 0.3;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ast.rot + (prefersReduced ? 0 : elapsed * ast.rotSpeed));
        ctx.globalAlpha = 0.25 + visibility * 0.35;
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI * 2;
          const rMod = 0.72 + 0.28 * Math.sin(ast.seed + k * 2.2);
          const px = Math.cos(ang) * ast.size * rMod;
          const py = Math.sin(ang) * ast.size * rMod * 0.8;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 6. Subtle horizontal flight lane rails & distance markers (world space)
      const laneRailStart = Math.max(0, COSMIC_WORLD_START_X - camX - 40);
      const laneRailEnd = Math.min(width, planetWorldX - camX);
      if (laneRailEnd > laneRailStart) {
        ctx.save();
        ctx.setLineDash([4, 14]);
        ctx.lineWidth = 1;
        for (const c of renderedComets) {
          ctx.strokeStyle = hexToRgba(c.item.comet.color, 0.16);
          ctx.beginPath();
          ctx.moveTo(laneRailStart, c.worldY + shakeY);
          ctx.lineTo(laneRailEnd, c.worldY + shakeY);
          ctx.stroke();
        }
        ctx.restore();

        // Subtle distance ticks along top of corridor (hidden in compact keyboard mode to avoid bleeding under question card)
        if (!isShortViewport && corridorHeight > 110) {
          const stepMeters = s.maxMeters > 700 ? 150 : 100;
          ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          for (let m = 0; m <= s.maxMeters; m += stepMeters) {
            const mx = computeWorldX(m, s.maxMeters, worldLength) - camX;
            if (mx < 16 || mx > width - 16) continue;
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(mx, corridorTop + shakeY);
            ctx.lineTo(mx, corridorTop + corridorHeight + shakeY);
            ctx.stroke();
            ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
            ctx.fillText(`${m} m`, mx, corridorTop - 6 + shakeY);
          }
        }
      }

      // 7. Giant Destination Planet (always glowing toward the right, grows with progress)
      const planetScale = computePlanetScale(worldProgress);
      const rawPlanetR = isMobile ? 86 : 132;
      const corridorPlanetCap = isShortViewport ? Math.max(28, corridorHeight * 0.48) : rawPlanetR * 1.25;
      const planetR = Math.min(corridorPlanetCap, rawPlanetR * (isImpactActive ? 1.18 : planetScale));
      const planetScreenX = planetWorldX - camX;
      const planetScreenY = corridorTop + corridorHeight * 0.5 + shakeY;

      if (planetScreenX > -planetR * 2.5 && planetScreenX < width + planetR * 2.5) {
        drawCachedDestinationPlanet(
          ctx,
          planetScreenX,
          planetScreenY,
          planetR,
          dpr,
          elapsed,
          profile.enablePlanetClouds && !prefersReduced,
          profile.enablePlanetRingShading,
        );

        // Label on approaching planet
        if (!isImpactActive && planetScreenX - planetR < width) {
          ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(254, 243, 199, 0.86)';
          ctx.fillText('META PLANETARIA', planetScreenX, planetScreenY - planetR - 14);
        }
      }

      // 8. Spawn impact shockwave explosion at t = 1.68s
      if (isImpactActive && impactElapsedSec >= 1.68 && !impactReplayRef.current.exploded) {
        impactReplayRef.current.exploded = true;
        cameraRef.current.shakeTime = 0.65;
        cameraRef.current.shakeMag = 13;

        const winnerColors = renderedComets
          .filter((c) => c.isWinner)
          .map((c) => c.item.comet.color);
        const burstPalette = [
          ...(winnerColors.length > 0 ? winnerColors : ['#a855f7']),
          '#fbbf24',
          '#22d3ee',
          '#ffffff',
        ];
        const impactX = planetWorldX;
        const impactY = corridorTop + corridorHeight * 0.5;
        const count = Math.min(profile.maxParticles - 6, isMobile ? 68 : 112);
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * (isMobile ? 310 : 480);
          spawnSpark(
            impactX,
            impactY,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            0,
            1.0 + Math.random() * 1.4,
            i % 4 === 0 ? 5 + Math.random() * 6 : 2 + Math.random() * 3.8,
            burstPalette[i % burstPalette.length],
            i % 5 === 0 ? 'shard' : i % 3 === 0 ? 'spark' : 'dot',
            profile.maxParticles,
          );
        }
        // Expanding colorful shockwave rings
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          spawnSpark(
            impactX,
            impactY,
            0,
            0,
            -rIdx * 0.14,
            1.45,
            planetR * (0.8 + rIdx * 0.25),
            burstPalette[rIdx % burstPalette.length],
            'ring',
            profile.maxParticles,
          );
        }
      }

      // 9. Draw all 1–10 comets in their fixed horizontal lanes
      const baseCometRadius = isMobile
        ? s.trackItems.length >= 8
          ? 7.5
          : 9.5
        : s.trackItems.length >= 8
        ? 9.5
        : 12.5;
      const cometRadius = isShortViewport
        ? Math.max(6, Math.min(baseCometRadius, corridorHeight * 0.14))
        : baseCometRadius;

      for (const c of renderedComets) {
        // Hide struck winning comets briefly after explosion flash
        if (isImpactActive && c.isWinner && impactElapsedSec > 1.72) continue;

        const sx = c.worldX - camX;
        const sy = c.worldY + shakeY;
        if (sx < -220 || sx > width + 220) continue;

        const tailLen = (isMobile ? 48 : 74) + c.burst * (isMobile ? 90 : 145);

        // Emit trail burst sparks during flight / impact acceleration (object-pooled)
        const sparkChance = s.qualityTier === 'performance' ? 0.35 : s.qualityTier === 'balanced' ? 0.65 : 0.9;
        if (!prefersReduced && c.burst > 0.18 && Math.random() < Math.min(sparkChance, c.burst * 0.85)) {
          spawnSpark(
            c.worldX - cometRadius * 0.8,
            c.worldY + (Math.random() - 0.5) * cometRadius * 1.4,
            -(60 + Math.random() * 140) * (1 + c.burst),
            (Math.random() - 0.5) * 46,
            0,
            0.35 + Math.random() * 0.35,
            1.6 + Math.random() * 2.6,
            c.item.tier === 'RARISIMO' ? '#fde047' : c.item.comet.color,
            Math.random() < 0.3 ? 'spark' : 'dot',
            profile.maxParticles,
          );
        }

        // Expanding pulse ring on high rarity / RARÍSIMO
        if (s.phase === 'ROUND_ASCENT' && (c.item.tier === 'RARISIMO' || c.item.tier === 'EXTRAORDINARIA') && ascentProgress < 0.85) {
          const pulseR = cometRadius * (1.8 + ascentProgress * 4.5);
          ctx.strokeStyle =
            c.item.tier === 'RARISIMO'
              ? `rgba(251, 191, 36, ${(1 - ascentProgress) * 0.65})`
              : hexToRgba(c.item.comet.color, (1 - ascentProgress) * 0.5);
          ctx.lineWidth = c.item.tier === 'RARISIMO' ? 3 : 2;
          ctx.beginPath();
          ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw upgraded celestial trail & core (cached glow sprite + distinct silhouettes)
        drawCometTrailFast(
          ctx,
          sx,
          sy,
          tailLen,
          cometRadius,
          c.item.comet,
          elapsed,
          c.burst,
          s.qualityTier === 'performance',
        );
        drawCelestialCometCore(
          ctx,
          sx,
          sy,
          cometRadius,
          c.item.comet,
          elapsed,
          c.burst,
          profile.enableCometGlowSprites,
          profile.enableOrbitSparks && !prefersReduced,
        );

        // Ready indicator ring during QUESTION_ACTIVE multiplayer
        if (s.phase === 'QUESTION_ACTIVE' && !isSolo && c.item.hasSubmitted) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, cometRadius * 1.65, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Local player subtle focus chevron (keep inside compact keyboard corridor)
        const isMe = c.item.playerId === s.currentPlayerId;
        const skipDenseLabel = isShortViewport && corridorHeight < 92 && s.trackItems.length >= 5 && !isMe && !c.item.isLeader;
        if (!skipDenseLabel) {
          const labelText = c.item.playerName;
          ctx.font = `${isMe ? '800' : '700'} ${isMobile ? 10 : 11.5}px ui-sans-serif, system-ui, sans-serif`;
          const textW = ctx.measureText(labelText).width;
          const pillW = textW + 12;
          const pillH = isMobile ? 16 : 18;
          const labelYOffset = s.trackItems.length >= 8 ? -(cometRadius + 10) : -(cometRadius + 14);
          const lx = Math.max(textW * 0.5 + 8, Math.min(width - textW * 0.5 - 8, sx));
          let ly = sy + labelYOffset;
          if (isShortViewport) {
            const minLy = corridorTop + pillH * 0.65 + 2;
            const maxLy = corridorTop + corridorHeight - pillH * 0.45 - 2;
            if (maxLy >= minLy) {
              ly = Math.max(minLy, Math.min(maxLy, ly));
            }
          }

          ctx.fillStyle = isMe ? 'rgba(15, 10, 42, 0.86)' : 'rgba(9, 10, 28, 0.68)';
          ctx.beginPath();
          ctx.roundRect(lx - pillW * 0.5, ly - pillH * 0.6, pillW, pillH, 999);
          ctx.fill();
          if (c.item.isLeader) {
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else if (isMe) {
            ctx.strokeStyle = hexToRgba(c.item.comet.color, 0.85);
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = c.item.isLeader ? '#fde68a' : '#f8fafc';
          ctx.fillText(labelText, lx, ly - pillH * 0.6 + pillH * 0.5);
        }

        // Floating earned distance badge during ROUND_ASCENT (strictly hidden for 0 m!)
        if (s.phase === 'ROUND_ASCENT' && c.item.roundPoints > 0) {
          const badgeText = `+${c.item.roundPoints} m`;
          const badgeAlpha = Math.min(1, ascentProgress * 5) * Math.max(0.15, 1 - Math.max(0, ascentProgress - 0.8) * 4);
          ctx.save();
          ctx.globalAlpha = badgeAlpha;
          ctx.font = `900 ${c.item.tier === 'RARISIMO' ? 16 : 13}px ui-sans-serif, system-ui, sans-serif`;
          ctx.textAlign = 'left';
          ctx.fillStyle =
            c.item.tier === 'RARISIMO'
              ? '#fde047'
              : c.item.tier === 'EXTRAORDINARIA'
              ? '#f472b6'
              : '#bae6fd';
          ctx.fillText(badgeText, sx + cometRadius + 10, sy + 1 - ascentProgress * 10);
          ctx.restore();
        }
      }

      // 10. Impact core flash overlay right at contact moment
      if (isImpactActive && impactElapsedSec >= 1.62 && impactElapsedSec <= 2.35) {
        const flashT = (impactElapsedSec - 1.62) / 0.73;
        const flashAlpha = Math.pow(1 - flashT, 2.2) * 0.75;
        const flash = ctx.createRadialGradient(
          planetScreenX,
          planetScreenY,
          10,
          planetScreenX,
          planetScreenY,
          Math.max(width, height) * 0.72,
        );
        flash.addColorStop(0, `rgba(255,255,255,${flashAlpha})`);
        flash.addColorStop(0.35, `rgba(251,191,36,${flashAlpha * 0.6})`);
        flash.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, width, height);
      }

      // 11. Render object-pooled world-space sparks, shards & expanding shockwave rings
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life < 0) continue;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        const t = p.life / p.maxLife;
        const alpha = 1 - t;
        const sx = p.x - camX;
        const sy = p.y + shakeY;

        if (p.kind === 'ring') {
          const r = p.size + t * (isMobile ? 280 : 480);
          ctx.strokeStyle = hexToRgba(p.color, alpha * 0.82);
          ctx.lineWidth = Math.max(1.5, 10 * alpha);
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'spark') {
          drawFourPointStar(ctx, sx, sy, p.size * (1.2 - t * 0.4));
          ctx.fill();
        } else if (p.kind === 'shard') {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(t * 7 + p.size);
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
          ctx.restore();
        } else {
          const sz = p.size * (1 - t * 0.35) * 1.8;
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }
      ctx.globalAlpha = 1;

      if (!prefersReduced && !paused) {
        rafId = requestAnimationFrame(frame);
      }
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (paused) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!prefersReduced && !rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    if (prefersReduced) {
      frame(lastTs);
    } else if (!paused) {
      rafId = requestAnimationFrame(frame);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Horizontal pointer drag + wheel panning handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase === 'PLANET_IMPACT') return;
    cameraRef.current.dragging = true;
    cameraRef.current.lastPointerX = e.clientX;
    cameraRef.current.manual = true;
    cameraRef.current.focusPlanet = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!cameraRef.current.dragging) return;
    const dx = e.clientX - cameraRef.current.lastPointerX;
    cameraRef.current.lastPointerX = e.clientX;
    cameraRef.current.targetX -= dx * 1.15;
    if (Math.abs(dx) > 2) {
      setIsManualCamera(true);
    }
  };

  const handlePointerUp = () => {
    cameraRef.current.dragging = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (phase === 'PLANET_IMPACT') return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 2) return;
    cameraRef.current.manual = true;
    cameraRef.current.focusPlanet = false;
    cameraRef.current.targetX += delta * 0.9;
    setIsManualCamera(true);
  };

  const handleRecenterMe = () => {
    cameraRef.current.manual = false;
    cameraRef.current.focusPlanet = false;
    cameraRef.current.focusPlayerId = currentPlayerId;
    setIsManualCamera(false);
  };

  const handleFocusPlanet = () => {
    cameraRef.current.manual = false;
    cameraRef.current.focusPlanet = true;
    setIsManualCamera(true);
  };

  useEffect(() => {
    if (!cameraActionRef) return;
    cameraActionRef.current = {
      recenterMe: handleRecenterMe,
      focusPlanet: handleFocusPlanet,
    };
    return () => {
      if (cameraActionRef.current) {
        cameraActionRef.current = null;
      }
    };
  });

  return (
    <div ref={containerRef} className="absolute inset-0 z-0 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`w-full h-full touch-pan-y ${phase === 'PLANET_IMPACT' ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
        aria-label="Carrera cósmica de cometas"
      />

      {/* Camera navigation buttons (hidden on mobile during active question to avoid overlapping input/Send) */}
      {showControls && phase !== 'PLANET_IMPACT' && (
        <div
          className={`absolute right-3 sm:right-4 sm:bottom-4 z-20 items-center gap-2 pointer-events-none ${
            hideMobileControls ? 'hidden sm:flex' : 'flex'
          } ${
            controlsAboveFooter
              ? 'bottom-[calc(5.2rem+env(safe-area-inset-bottom))]'
              : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {isManualCamera ? (
            <button
              type="button"
              onClick={handleRecenterMe}
              className="pointer-events-auto min-h-[38px] px-3 rounded-full bg-[#0e0b2b]/90 hover:bg-[#19144a] border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 sm:backdrop-blur-md shadow-lg transition cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-cyan-300" />
              Volver a mi cometa
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFocusPlanet}
              className="pointer-events-auto min-h-[38px] px-3 rounded-full bg-[#0e0b2b]/88 hover:bg-[#19144a] border border-white/20 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 sm:backdrop-blur-md shadow-lg transition cursor-pointer"
              title="Ver planeta destino"
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver planeta</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
