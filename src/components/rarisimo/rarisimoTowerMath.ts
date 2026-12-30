/**
 * Pure deterministic geometry & adaptive scale helpers for La Torre Imposible.
 * Kept free of asset/DOM imports so both React UI and Node.js test suites
 * execute the exact same coordinate logic.
 */

/**
 * STRICT HORIZONTAL LANE TABLE (10 wide symmetrical lanes filling 10%..90%).
 * Assigned outward from center so 2 players feel balanced and 10 players occupy the full wide tower
 * with guaranteed minimum separation of 8.8% between any two lanes.
 *
 * CRITICAL INVARIANT:
 * worldX = computeStableLaneXPct(laneIndex, isSolo) — CONSTANT throughout the entire match!
 * NEVER depends on rank, ties, leader status, score, or game phase.
 */
export const STABLE_LANE_X_PCT = [45.6, 54.4, 36.7, 63.3, 27.8, 72.2, 18.9, 81.1, 10.0, 90.0] as const;

export function computeStableLaneXPct(laneIndex: number, isSolo = false): number {
  if (isSolo) return 50;
  const safe = Math.abs(Math.floor(laneIndex)) % STABLE_LANE_X_PCT.length;
  return STABLE_LANE_X_PCT[safe];
}

export const WORLD_HEIGHT = 2400; // Expansive illustrated vertical climb
export const WORLD_TOP_PAD = 245; // Space for summit citadel & top HUD
export const WORLD_BOTTOM_PAD = 225; // Space for forgotten ruins & bottom input HUD

/**
 * Adaptive visual scale separating REAL earned meters from the tower presentation height.
 * - 5-round match  -> compact ~400 m adventure
 * - 10-round match -> balanced ~750 m climb
 * - 20-round match -> grand ~1400 m expedition
 * Automatically expands if any player exceeds the visual cap without altering real meters!
 */
export function computeTowerMaxMeters(totalRounds: number, highestMeters: number, isSolo = false): number {
  const safeRounds = Math.max(1, totalRounds);
  const baseTarget = isSolo
    ? Math.max(100, safeRounds * 95)
    : Math.max(250, Math.round((safeRounds * 68 + 60) / 50) * 50);
  const needed = highestMeters > 0 ? Math.ceil((highestMeters * 1.12) / 50) * 50 : 0;
  return Math.max(baseTarget, needed);
}

/**
 * Pure monotonic coordinate mapping:
 * Higher meters -> strictly smaller Y pixel (higher altitude).
 * Equal meters -> strictly identical Y pixel (zero wobble / zero jump).
 */
export function computeWorldY(meters: number, maxMeters: number): number {
  const usableH = WORLD_HEIGHT - WORLD_TOP_PAD - WORLD_BOTTOM_PAD;
  const ratio = maxMeters > 0 ? Math.max(0, Math.min(1, meters / maxMeters)) : 0;
  return WORLD_TOP_PAD + (1 - ratio) * usableH;
}
