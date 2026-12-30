/**
 * Pure math & cosmic palette interpolation for RARÍSIMO 6.0 horizontal comet race.
 * Keeps world coordinates strictly separated from camera viewport coordinates.
 */

export interface CosmicRegion {
  id: string;
  label: string;
  startPct: number;
  endPct: number;
  bgTop: [number, number, number];
  bgMid: [number, number, number];
  bgBottom: [number, number, number];
  nebulaA: [number, number, number];
  nebulaB: [number, number, number];
  starTint: [number, number, number];
  asteroidDensity: number;
}

export const COSMIC_REGIONS: readonly CosmicRegion[] = [
  {
    id: 'dark-void',
    label: 'Vacío Profundo',
    startPct: 0.0,
    endPct: 0.18,
    bgTop: [4, 7, 22],
    bgMid: [9, 13, 38],
    bgBottom: [5, 8, 24],
    nebulaA: [56, 38, 128],
    nebulaB: [22, 68, 138],
    starTint: [216, 228, 255],
    asteroidDensity: 0.12,
  },
  {
    id: 'violet-nebula',
    label: 'Nebulosa Violeta',
    startPct: 0.18,
    endPct: 0.36,
    bgTop: [12, 8, 36],
    bgMid: [30, 14, 68],
    bgBottom: [11, 9, 34],
    nebulaA: [142, 64, 232],
    nebulaB: [214, 78, 178],
    starTint: [242, 224, 255],
    asteroidDensity: 0.25,
  },
  {
    id: 'asteroid-belt',
    label: 'Cinturón de Asteroides',
    startPct: 0.36,
    endPct: 0.54,
    bgTop: [11, 13, 32],
    bgMid: [25, 29, 58],
    bgBottom: [10, 12, 28],
    nebulaA: [88, 108, 168],
    nebulaB: [138, 92, 172],
    starTint: [228, 234, 248],
    asteroidDensity: 1.0,
  },
  {
    id: 'crystal-nebula',
    label: 'Nebulosa de Cristal',
    startPct: 0.54,
    endPct: 0.72,
    bgTop: [5, 16, 40],
    bgMid: [11, 44, 78],
    bgBottom: [8, 20, 48],
    nebulaA: [34, 211, 238],
    nebulaB: [129, 140, 248],
    starTint: [214, 248, 255],
    asteroidDensity: 0.32,
  },
  {
    id: 'solar-approach',
    label: 'Aproximación Solar',
    startPct: 0.72,
    endPct: 0.88,
    bgTop: [18, 11, 40],
    bgMid: [46, 20, 56],
    bgBottom: [24, 14, 34],
    nebulaA: [245, 158, 11],
    nebulaB: [236, 72, 153],
    starTint: [255, 240, 204],
    asteroidDensity: 0.28,
  },
  {
    id: 'final-approach',
    label: 'Aproximación Final',
    startPct: 0.88,
    endPct: 1.0,
    bgTop: [16, 8, 38],
    bgMid: [54, 22, 86],
    bgBottom: [14, 10, 36],
    nebulaA: [251, 191, 36],
    nebulaB: [168, 85, 247],
    starTint: [255, 248, 224],
    asteroidDensity: 0.16,
  },
] as const;

export interface InterpolatedCosmicPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  starTint: string;
  asteroidDensity: number;
  regionLabel: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
  alpha?: number,
): string {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return alpha !== undefined ? `rgba(${r}, ${g}, ${bl}, ${alpha})` : `rgb(${r}, ${g}, ${bl})`;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function getCosmicRegionForProgress(progress01: number): CosmicRegion {
  const p = Math.max(0, Math.min(1, progress01));
  for (const region of COSMIC_REGIONS) {
    if (p <= region.endPct) return region;
  }
  return COSMIC_REGIONS[COSMIC_REGIONS.length - 1];
}

export function interpolateCosmicPalette(
  progress01: number,
  nebulaAlphaA = 0.24,
  nebulaAlphaB = 0.18,
): InterpolatedCosmicPalette {
  const p = Math.max(0, Math.min(1, progress01));
  const count = COSMIC_REGIONS.length;
  const scaled = p * (count - 1);
  const idx = Math.min(count - 2, Math.max(0, Math.floor(scaled)));
  const localT = smoothstep(scaled - idx);
  const from = COSMIC_REGIONS[idx];
  const to = COSMIC_REGIONS[idx + 1];

  return {
    bgTop: lerpRgb(from.bgTop, to.bgTop, localT),
    bgMid: lerpRgb(from.bgMid, to.bgMid, localT),
    bgBottom: lerpRgb(from.bgBottom, to.bgBottom, localT),
    nebulaA: lerpRgb(from.nebulaA, to.nebulaA, localT, nebulaAlphaA),
    nebulaB: lerpRgb(from.nebulaB, to.nebulaB, localT, nebulaAlphaB),
    starTint: lerpRgb(from.starTint, to.starTint, localT),
    asteroidDensity: lerp(from.asteroidDensity, to.asteroidDensity, localT),
    regionLabel: getCosmicRegionForProgress(p).label,
  };
}

export const COSMIC_WORLD_START_X = 240;
export const COSMIC_WORLD_LENGTH_DESKTOP = 4200;
export const COSMIC_WORLD_LENGTH_MOBILE = 3000;

export function computeRaceMaxMeters(totalRounds: number, highestScore = 0): number {
  const safeRounds = Math.max(1, Math.round(totalRounds || 10));
  // Visual journey adapts to configured round count without altering earned scores
  const target = Math.max(200, Math.round((safeRounds * 62) / 50) * 50);
  if (highestScore <= target) return target;
  return Math.ceil((highestScore + 60) / 50) * 50;
}

export function computeWorldLength(isMobile: boolean): number {
  return isMobile ? COSMIC_WORLD_LENGTH_MOBILE : COSMIC_WORLD_LENGTH_DESKTOP;
}

export function computeWorldX(meters: number, maxMeters: number, worldLength: number): number {
  const safeMax = Math.max(100, maxMeters);
  const clampedRatio = Math.max(0, Math.min(1.02, meters / safeMax));
  return COSMIC_WORLD_START_X + clampedRatio * worldLength;
}

/**
 * Fixed horizontal flight lane vertical position (0..100% of safe vertical corridor).
 * - Solo player stays centered at 50%.
 * - Up to 10 comets are spread evenly across distinct non-overlapping lanes.
 * - Lane index comes strictly from player.laneIndex assigned on join — NEVER from rank!
 */
export function computeStableLaneYPct(
  laneIndex: number,
  isSolo: boolean,
  totalPlayers = 10,
): number {
  if (isSolo) return 50;
  const count = Math.max(2, Math.min(10, totalPlayers));
  const safeLane = Math.max(0, Math.min(9, laneIndex));
  if (count === 2) return safeLane % 2 === 0 ? 34 : 66;
  if (count === 3) {
    const slots = [24, 50, 76];
    return slots[safeLane % 3];
  }
  const minPct = count >= 8 ? 8 : 13;
  const maxPct = count >= 8 ? 92 : 87;
  const denom = Math.max(1, Math.min(9, count - 1));
  const clamped = Math.min(denom, safeLane);
  return minPct + (clamped / denom) * (maxPct - minPct);
}

export function computePlanetScale(progress01: number): number {
  const p = Math.max(0, Math.min(1, progress01));
  return 0.52 + Math.pow(p, 1.35) * 0.92;
}
