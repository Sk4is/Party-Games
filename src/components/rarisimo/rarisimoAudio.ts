import type { RarisimoTierId } from '../../types/rarisimo';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // ignore autoplay block
    });
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffsetSec);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffsetSec + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffsetSec + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

/**
 * Plays a gentle synthesized Web Audio chime matching the highest rarity hit during ascent.
 * Silent for +0 m rounds and safely no-ops if Web Audio is unavailable or blocked.
 */
export function playAscentRarityCue(bestTier: RarisimoTierId | null): void {
  if (!bestTier) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (bestTier === 'RARISIMO') {
      // Spectacular ascending golden arpeggio
      playTone(ctx, 523.25, 0, 0.28, 0.09, 'triangle');
      playTone(ctx, 659.25, 0.09, 0.28, 0.09, 'triangle');
      playTone(ctx, 783.99, 0.18, 0.34, 0.1, 'triangle');
      playTone(ctx, 1046.5, 0.27, 0.65, 0.11, 'sine');
      playTone(ctx, 1318.5, 0.36, 0.72, 0.07, 'sine');
    } else if (bestTier === 'EXTRAORDINARIA') {
      playTone(ctx, 440, 0, 0.25, 0.07, 'triangle');
      playTone(ctx, 554.37, 0.1, 0.28, 0.075, 'triangle');
      playTone(ctx, 659.25, 0.2, 0.45, 0.08, 'sine');
    } else if (bestTier === 'INUSUAL' || bestTier === 'CURIOSA') {
      playTone(ctx, 392, 0, 0.22, 0.055, 'triangle');
      playTone(ctx, 523.25, 0.1, 0.32, 0.06, 'sine');
    } else {
      playTone(ctx, 329.63, 0, 0.22, 0.04, 'sine');
    }
  } catch {
    // ignore Web Audio exceptions
  }
}
