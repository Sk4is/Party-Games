import type { RarisimoTierId } from '../../types/rarisimo';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  endFreq: number,
  startTime: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
  }
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.04, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.03);
}

/**
 * Distinct cosmic audio cues scaled to the earned rarity during round-end comet flight.
 */
export function playFlightRarityCue(tier: RarisimoTierId | null, muted = false): void {
  if (muted || !tier) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (tier === 'RARISIMO') {
      // Spectacular cosmic warp + golden chime arpeggio
      playTone(ctx, 180, 740, now, 0.55, 0.09, 'triangle');
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, i) => {
        playTone(ctx, n, n * 1.015, now + 0.08 + i * 0.075, 0.65, 0.085, 'sine');
      });
      playTone(ctx, 261.63, 523.25, now + 0.14, 0.9, 0.06, 'sine');
    } else if (tier === 'EXTRAORDINARIA') {
      playTone(ctx, 220, 560, now, 0.35, 0.07, 'triangle');
      [440, 554.37, 659.25, 880].forEach((n, i) => {
        playTone(ctx, n, n, now + 0.05 + i * 0.065, 0.42, 0.065, 'sine');
      });
    } else if (tier === 'INUSUAL') {
      playTone(ctx, 329.63, 493.88, now, 0.32, 0.06, 'triangle');
      playTone(ctx, 659.25, 659.25, now + 0.1, 0.36, 0.055, 'sine');
    } else if (tier === 'CURIOSA') {
      playTone(ctx, 392.0, 523.25, now, 0.25, 0.048, 'sine');
    } else if (tier === 'CONOCIDA') {
      playTone(ctx, 329.63, 415.3, now, 0.2, 0.038, 'sine');
    } else {
      playTone(ctx, 277.18, 329.63, now, 0.16, 0.028, 'sine');
    }
  } catch {
    // ignore Web Audio blocks gracefully
  }
}

export const playAscentRarityCue = playFlightRarityCue;

/**
 * Epic cosmic planet impact cinematic audio: warp acceleration -> soft deep boom -> victory shimmer.
 */
export function playPlanetImpactCue(muted = false): void {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warp acceleration sweep
    playTone(ctx, 110, 620, now, 1.55, 0.075, 'sawtooth');
    playTone(ctx, 165, 880, now + 0.15, 1.4, 0.055, 'triangle');

    // Impact bloom (sub boom + bright harmonic ring)
    const impactAt = now + 1.65;
    playTone(ctx, 140, 38, impactAt, 1.25, 0.14, 'sine');
    playTone(ctx, 90, 42, impactAt, 0.85, 0.09, 'triangle');

    // Crystalline celebration cascade
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    chord.forEach((n, i) => {
      playTone(ctx, n, n * 1.005, impactAt + 0.08 + i * 0.11, 1.1, 0.055, 'sine');
    });
  } catch {
    // ignore Web Audio blocks gracefully
  }
}
