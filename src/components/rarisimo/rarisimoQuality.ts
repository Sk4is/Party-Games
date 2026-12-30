/**
 * Adaptive graphics quality controller for RARÍSIMO 7.0.
 * Measures actual frame pacing (never guessing solely from screen width)
 * and persists the player's manual preference in localStorage.
 */

export type RarisimoQualityMode = 'auto' | 'high' | 'balanced' | 'performance';
export type RarisimoQualityTier = 'high' | 'balanced' | 'performance';

export interface RarisimoQualityProfile {
  tier: RarisimoQualityTier;
  dprCap: number;
  starMultiplier: number;
  asteroidMultiplier: number;
  maxParticles: number;
  enableShootingStars: boolean;
  enableCometGlowSprites: boolean;
  enableOrbitSparks: boolean;
  enablePlanetClouds: boolean;
  enablePlanetRingShading: boolean;
  targetFpsCap: number; // 0 = uncapped (native rAF)
}

const STORAGE_KEY = 'fam2play_rarisimo_quality';

export const QUALITY_PROFILES: Record<RarisimoQualityTier, RarisimoQualityProfile> = {
  high: {
    tier: 'high',
    dprCap: 2,
    starMultiplier: 1.0,
    asteroidMultiplier: 1.0,
    maxParticles: 240,
    enableShootingStars: true,
    enableCometGlowSprites: true,
    enableOrbitSparks: true,
    enablePlanetClouds: true,
    enablePlanetRingShading: true,
    targetFpsCap: 0,
  },
  balanced: {
    tier: 'balanced',
    dprCap: 1.5,
    starMultiplier: 0.65,
    asteroidMultiplier: 0.65,
    maxParticles: 130,
    enableShootingStars: true,
    enableCometGlowSprites: true,
    enableOrbitSparks: false,
    enablePlanetClouds: true,
    enablePlanetRingShading: true,
    targetFpsCap: 0,
  },
  performance: {
    tier: 'performance',
    dprCap: 1,
    starMultiplier: 0.4,
    asteroidMultiplier: 0.35,
    maxParticles: 64,
    enableShootingStars: false,
    enableCometGlowSprites: false,
    enableOrbitSparks: false,
    enablePlanetClouds: false,
    enablePlanetRingShading: false,
    targetFpsCap: 0,
  },
};

export const QUALITY_LABELS: Record<RarisimoQualityMode, string> = {
  auto: 'Auto',
  high: 'Alta',
  balanced: 'Equilibrada',
  performance: 'Rendimiento',
};

export function loadQualityMode(): RarisimoQualityMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'auto' || raw === 'high' || raw === 'balanced' || raw === 'performance') {
      return raw;
    }
  } catch {
    // ignore storage restrictions
  }
  return 'auto';
}

export function saveQualityMode(mode: RarisimoQualityMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage restrictions
  }
}

export function detectInitialAutoQualityTier(): RarisimoQualityTier {
  if (typeof window === 'undefined') return 'balanced';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'performance';
  }
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  if (cores <= 2 || mem <= 2) return 'performance';
  if (cores <= 4 || mem <= 4) return 'balanced';
  return 'high';
}

export function resolveQualityTier(
  mode: RarisimoQualityMode,
  measuredTier: RarisimoQualityTier,
): RarisimoQualityTier {
  return mode === 'auto' ? measuredTier : mode;
}

/**
 * Lightweight frame-time sampler that gracefully downgrades quality
 * only after sustained slow frames, avoiding jitter from one-off hitches.
 */
export class FrameQualityMonitor {
  private samples: number[] = [];
  private currentTier: RarisimoQualityTier;
  private cooldownUntil = 0;

  constructor(initialTier: RarisimoQualityTier = detectInitialAutoQualityTier()) {
    this.currentTier = initialTier;
  }

  public get tier(): RarisimoQualityTier {
    return this.currentTier;
  }

  public recordFrame(dtMs: number, nowMs: number): RarisimoQualityTier | null {
    // Ignore tab-switch spikes or paused frames
    if (dtMs <= 0 || dtMs > 250) return null;
    this.samples.push(dtMs);
    if (this.samples.length > 48) {
      this.samples.shift();
    }
    if (this.samples.length < 36 || nowMs < this.cooldownUntil) return null;

    let sum = 0;
    for (let i = 0; i < this.samples.length; i++) sum += this.samples[i];
    const avg = sum / this.samples.length;

    if (avg > 28 && this.currentTier === 'high') {
      this.currentTier = 'balanced';
      this.samples.length = 0;
      this.cooldownUntil = nowMs + 4000;
      return this.currentTier;
    }
    if (avg > 34 && this.currentTier === 'balanced') {
      this.currentTier = 'performance';
      this.samples.length = 0;
      this.cooldownUntil = nowMs + 6000;
      return this.currentTier;
    }
    return null;
  }
}
