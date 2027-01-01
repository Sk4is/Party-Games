const MUTE_KEY = 'fam2play_trivial_muted';

class TrivialAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      } catch {
        // ignore
      }
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore
    }
  }

  public playLockIn(): void {
    this.tone(540, 0.09, 'triangle', 0.08, 0);
    this.tone(720, 0.11, 'sine', 0.06, 0.045);
  }

  public playTick(urgent = false): void {
    this.tone(urgent ? 880 : 620, urgent ? 0.065 : 0.045, 'sine', urgent ? 0.06 : 0.03, 0);
  }

  public playCorrect(): void {
    this.tone(523.25, 0.13, 'triangle', 0.08, 0);
    this.tone(659.25, 0.15, 'triangle', 0.08, 0.07);
    this.tone(783.99, 0.24, 'sine', 0.09, 0.14);
  }

  public playWrong(): void {
    this.tone(240, 0.16, 'sawtooth', 0.045, 0);
    this.tone(185, 0.24, 'triangle', 0.06, 0.09);
  }

  public playRevealNeutral(): void {
    this.tone(392, 0.14, 'triangle', 0.06, 0);
    this.tone(440, 0.16, 'sine', 0.05, 0.07);
  }

  public playFinishFanfare(): void {
    this.tone(523.25, 0.15, 'triangle', 0.08, 0);
    this.tone(659.25, 0.15, 'triangle', 0.08, 0.1);
    this.tone(783.99, 0.18, 'triangle', 0.09, 0.2);
    this.tone(1046.5, 0.42, 'sine', 0.1, 0.31);
  }
}

export const trivialAudio = new TrivialAudioEngine();
