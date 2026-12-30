import React, { useEffect, useRef } from 'react';
import { interpolateCosmicPalette } from './rarisimoSpaceMath';
import { QUALITY_PROFILES, type RarisimoQualityTier } from './rarisimoQuality';

interface RarisimoSpaceCanvasProps {
  /** 0..1 position inside the cosmic journey (defaults to violet nebula/void mix) */
  progress01?: number;
  /** Optional subtle camera drift speed multiplier */
  driftSpeed?: number;
  /** Optional radial warp intensity (0..1) for countdown / transitions */
  warpIntensity?: number;
  /** Adaptive graphics tier */
  qualityTier?: RarisimoQualityTier;
  className?: string;
}

interface AmbientStar {
  x: number;
  y: number;
  radius: number;
  layer: 0 | 1 | 2;
  phase: number;
  twinkleSpeed: number;
  tint: string;
}

interface AmbientAsteroid {
  x: number;
  y: number;
  size: number;
  speed: number;
  rot: number;
  rotSpeed: number;
  seed: number;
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

const STAR_TINTS = ['#ffffff', '#dbeafe', '#e9d5ff', '#bae6fd', '#fef3c7'];

/**
 * Optimized living 2D Canvas cosmic backdrop for Entry, Lobby, and Countdown screens.
 * - Preserves the deep navy/violet starfield, soft nebulae, distant planet, asteroids & shooting stars
 * - Uses refs so prop changes never tear down and rebuild the canvas
 * - Pauses automatically when tab is hidden (`visibilitychange`)
 * - Batches tiny stars via fillRect & adapts density to `qualityTier`
 */
export const RarisimoSpaceCanvas: React.FC<RarisimoSpaceCanvasProps> = ({
  progress01 = 0.2,
  driftSpeed = 1,
  warpIntensity = 0,
  qualityTier = 'high',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ progress01, driftSpeed, warpIntensity, qualityTier });
  propsRef.current = { progress01, driftSpeed, warpIntensity, qualityTier };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, QUALITY_PROFILES[propsRef.current.qualityTier].dprCap);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const cap = QUALITY_PROFILES[propsRef.current.qualityTier].dprCap;
      dpr = Math.min(window.devicePixelRatio || 1, cap);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const isMobile = width < 640;
    const starCount = isMobile ? 95 : 175;
    const stars: AmbientStar[] = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: layer === 0 ? 0.8 + Math.random() * 0.6 : layer === 1 ? 1.1 + Math.random() * 0.8 : 1.5 + Math.random() * 1.0,
        layer,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.7 + Math.random() * 1.7,
        tint: STAR_TINTS[i % STAR_TINTS.length],
      };
    });

    const asteroids: AmbientAsteroid[] = Array.from({ length: isMobile ? 3 : 6 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 6 + Math.random() * 14,
      speed: 6 + Math.random() * 14,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.25,
      seed: Math.random() * 100,
    }));

    const shootingStars: ShootingStar[] = [];
    let nextShootAt = 2.5 + Math.random() * 3.5;
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let lastDprCap = dpr;

    const drawFrame = (ts: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!prefersReduced) elapsed += dt;

      const { progress01: p01, driftSpeed: drift, warpIntensity: warp, qualityTier: tier } = propsRef.current;
      const profile = QUALITY_PROFILES[tier];
      if (profile.dprCap !== lastDprCap) {
        lastDprCap = profile.dprCap;
        resize();
      }

      const palette = interpolateCosmicPalette(p01, 0.28, 0.2);

      // Deep navy-violet sky gradient
      const sky = ctx.createLinearGradient(0, 0, width * 0.45, height);
      sky.addColorStop(0, palette.bgTop);
      sky.addColorStop(0.5, palette.bgMid);
      sky.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Soft nebula clouds
      const driftX = prefersReduced ? 0 : Math.sin(elapsed * 0.14) * 34;
      const driftY = prefersReduced ? 0 : Math.cos(elapsed * 0.11) * 20;

      const neb1 = ctx.createRadialGradient(
        width * 0.22 + driftX,
        height * 0.3 + driftY,
        10,
        width * 0.22 + driftX,
        height * 0.3 + driftY,
        Math.max(width, height) * 0.46,
      );
      neb1.addColorStop(0, palette.nebulaA);
      neb1.addColorStop(0.55, 'rgba(76, 29, 149, 0.08)');
      neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, width, height);

      if (tier !== 'performance') {
        const neb2 = ctx.createRadialGradient(
          width * 0.78 - driftX * 0.7,
          height * 0.68 - driftY * 0.6,
          10,
          width * 0.78 - driftX * 0.7,
          height * 0.68 - driftY * 0.6,
          Math.max(width, height) * 0.42,
        );
        neb2.addColorStop(0, palette.nebulaB);
        neb2.addColorStop(0.55, 'rgba(30, 58, 138, 0.07)');
        neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = neb2;
        ctx.fillRect(0, 0, width, height);
      }

      // Distant soft planet silhouette on horizon
      const px = width * 0.84;
      const py = height * 0.22;
      const pr = Math.min(width, height) * 0.095;
      if (tier !== 'performance') {
        const pGlow = ctx.createRadialGradient(px, py, pr * 0.3, px, py, pr * 2.1);
        pGlow.addColorStop(0, 'rgba(192, 132, 252, 0.26)');
        pGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
        pGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pGlow;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      const pBody = ctx.createRadialGradient(px - pr * 0.32, py - pr * 0.28, pr * 0.1, px, py, pr);
      pBody.addColorStop(0, '#6d28d9');
      pBody.addColorStop(0.55, '#1e1b4b');
      pBody.addColorStop(1, '#070716');
      ctx.fillStyle = pBody;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(216, 180, 254, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, pr + 1, Math.PI * 0.95, Math.PI * 1.92);
      ctx.stroke();

      // Twinkling parallax stars (fast fillRect instead of arc paths!)
      const activeStars = Math.max(24, Math.floor(stars.length * profile.starMultiplier));
      for (let i = 0; i < activeStars; i++) {
        const s = stars[i];
        if (!prefersReduced) {
          const baseV = (s.layer === 0 ? 5 : s.layer === 1 ? 12 : 24) * drift * (1 + warp * 3.8);
          s.x -= baseV * dt;
          if (s.x < -4) {
            s.x = width + 4;
            s.y = Math.random() * height;
          }
        }
        const twinkle = prefersReduced
          ? 0.78
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(elapsed * s.twinkleSpeed + s.phase));
        ctx.globalAlpha = twinkle * (s.layer === 0 ? 0.55 : s.layer === 1 ? 0.8 : 0.95);
        ctx.fillStyle = s.tint;
        if (warp > 0.1 && s.layer >= 1) {
          const len = warp * (s.layer === 2 ? 24 : 12);
          ctx.fillRect(s.x, s.y - s.radius * 0.5, len, s.radius);
        } else {
          const sz = s.radius * 1.65;
          ctx.fillRect(s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
        }
      }
      ctx.globalAlpha = 1;

      // Occasional drifting asteroids
      const activeAst = Math.max(0, Math.floor(asteroids.length * profile.asteroidMultiplier));
      for (let i = 0; i < activeAst; i++) {
        const a = asteroids[i];
        if (!prefersReduced) {
          a.x -= a.speed * drift * dt;
          a.rot += a.rotSpeed * dt;
          if (a.x < -40) {
            a.x = width + 40;
            a.y = Math.random() * height;
          }
        }
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rot);
        ctx.fillStyle = 'rgba(71, 85, 118, 0.36)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const pts = 7;
        for (let k = 0; k < pts; k++) {
          const ang = (k / pts) * Math.PI * 2;
          const rMod = 0.72 + 0.28 * Math.sin(a.seed + k * 2.1);
          const rx = Math.cos(ang) * a.size * rMod;
          const ry = Math.sin(ang) * a.size * rMod * 0.82;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Rare shooting stars
      if (!prefersReduced && profile.enableShootingStars && elapsed >= nextShootAt) {
        nextShootAt = elapsed + 4 + Math.random() * 5.5;
        shootingStars.push({
          x: width * (0.25 + Math.random() * 0.7),
          y: Math.random() * height * 0.45,
          vx: -(290 + Math.random() * 190),
          vy: 110 + Math.random() * 85,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
          length: 70 + Math.random() * 60,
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
        const a = Math.sin((sh.life / sh.maxLife) * Math.PI);
        const norm = Math.hypot(sh.vx, sh.vy) || 1;
        const tx = sh.x - (sh.vx / norm) * sh.length;
        const ty = sh.y - (sh.vy / norm) * sh.length;
        const grad = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
        grad.addColorStop(0, `rgba(255, 255, 255, ${a * 0.88})`);
        grad.addColorStop(0.35, `rgba(192, 132, 252, ${a * 0.45})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!prefersReduced && !rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (prefersReduced) {
      drawFrame(lastTs);
    } else {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none select-none ${className}`}
    />
  );
};
