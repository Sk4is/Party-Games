/**
 * Subtle synthesized Web Audio feedback for ¿QUÉ DIRÍAS?
 */
let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0): void {
  const c = getCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    g.gain.setValueAtTime(0.0001, c.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(gain, c.currentTime + delay + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + dur + 0.02);
  } catch {
    // ignore audio playback restrictions
  }
}

export const qdAudio = {
  setMuted(value: boolean) {
    muted = value;
  },
  isMuted(): boolean {
    return muted;
  },
  tap() {
    tone(520, 0.09, 'triangle', 0.09);
  },
  correct() {
    tone(523.25, 0.14, 'triangle', 0.09, 0);
    tone(659.25, 0.16, 'triangle', 0.09, 0.08);
    tone(783.99, 0.24, 'triangle', 0.1, 0.16);
  },
  wrong() {
    tone(260, 0.16, 'sawtooth', 0.055, 0);
    tone(195, 0.26, 'sawtooth', 0.055, 0.1);
  },
  finish() {
    tone(523.25, 0.16, 'triangle', 0.09, 0);
    tone(659.25, 0.16, 'triangle', 0.09, 0.1);
    tone(783.99, 0.16, 'triangle', 0.09, 0.2);
    tone(1046.5, 0.36, 'triangle', 0.11, 0.3);
  },
};
