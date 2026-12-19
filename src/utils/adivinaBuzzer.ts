/**
 * Dedicated Web Audio API sound & end-of-turn buzzer system for Adivina Como Puedas.
 * Zero external audio files required — plays instantaneously without network delay.
 * Guarantees each completed turn plays the buzzer AT MOST ONCE per device (survives refresh).
 */

const PLAYED_BUZZERS_STORAGE_KEY = 'acp_played_buzzer_turns';
const MAX_TRACKED_TURNS = 40;

class AdivinaBuzzerAudio {
  private ctx: AudioContext | null = null;
  private playedTurnIds = new Set<string>();
  private audioBlocked = false;
  private listeners = new Set<(blocked: boolean) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(PLAYED_BUZZERS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((id) => {
              if (typeof id === 'string') this.playedTurnIds.add(id);
            });
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  private persistPlayedTurns() {
    if (typeof window === 'undefined') return;
    try {
      const list = Array.from(this.playedTurnIds).slice(-MAX_TRACKED_TURNS);
      sessionStorage.setItem(PLAYED_BUZZERS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage errors
    }
  }

  private setAudioBlocked(blocked: boolean) {
    if (this.audioBlocked !== blocked) {
      this.audioBlocked = blocked;
      this.listeners.forEach((fn) => fn(blocked));
    }
  }

  public isAudioBlocked(): boolean {
    return this.audioBlocked;
  }

  public subscribeBlocked(listener: (blocked: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  /**
   * Unlocks Web Audio on an explicit user gesture (button click / tap).
   */
  public async unlock(): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play a silent 1-sample buffer to unlock iOS Safari audio reliably
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);

      const unlocked = ctx.state === 'running';
      this.setAudioBlocked(!unlocked);
      return unlocked;
    } catch {
      this.setAudioBlocked(true);
      return false;
    }
  }

  public hasPlayedBuzzerForTurn(turnId: string): boolean {
    return this.playedTurnIds.has(turnId);
  }

  public markTurnBuzzerPlayed(turnId: string): void {
    if (!turnId) return;
    this.playedTurnIds.add(turnId);
    if (this.playedTurnIds.size > MAX_TRACKED_TURNS) {
      const first = this.playedTurnIds.values().next().value;
      if (first) this.playedTurnIds.delete(first);
    }
    this.persistPlayedTurns();
  }

  /**
   * Plays a bold, unmistakable 1.45-second game-show buzzer/horn once per turnId.
   * Layered detuned sawtooth + square horn tones through a soft low-pass filter
   * with a clean attack and fade-out to sound punchy without harsh digital clipping.
   */
  public playEndOfTurnBuzzer(options: {
    turnId?: string;
    volume?: number;
    forcePreview?: boolean;
  }): boolean {
    const { turnId, volume = 0.85, forcePreview = false } = options;

    if (!forcePreview && turnId && this.playedTurnIds.has(turnId)) {
      return false;
    }

    const safeVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.85));
    if (safeVolume <= 0) {
      if (turnId) this.markTurnBuzzerPlayed(turnId);
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.setAudioBlocked(true);
      return false;
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        this.setAudioBlocked(true);
      });
    }

    if (ctx.state !== 'running') {
      // Mark as attempted only if preview isn't running so UI can show fallback unlock prompt
      this.setAudioBlocked(true);
      return false;
    }

    this.setAudioBlocked(false);

    if (!forcePreview && turnId) {
      this.markTurnBuzzerPlayed(turnId);
    }

    try {
      const now = ctx.currentTime;
      const duration = 1.45;

      // Master compressor to keep the horn loud and full without distortion
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, now);
      compressor.knee.setValueAtTime(16, now);
      compressor.ratio.setValueAtTime(6, now);
      compressor.attack.setValueAtTime(0.005, now);
      compressor.release.setValueAtTime(0.15, now);
      compressor.connect(ctx.destination);

      const masterGain = ctx.createGain();
      const peakGain = safeVolume * 0.55;
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      // Slight double-pulse energy like a real TV game-show horn
      masterGain.gain.setValueAtTime(peakGain, now + 0.55);
      masterGain.gain.linearRampToValueAtTime(peakGain * 0.72, now + 0.62);
      masterGain.gain.linearRampToValueAtTime(peakGain * 0.96, now + 0.70);
      masterGain.gain.setValueAtTime(peakGain * 0.88, now + 1.12);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      masterGain.connect(compressor);

      // Warm low-pass filter to round off harsh upper buzz
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.frequency.exponentialRampToValueAtTime(980, now + duration);
      filter.Q.setValueAtTime(2.4, now);
      filter.connect(masterGain);

      // Classic game-show dissonant horn chord (Bb2 + D3 + E3 / F3 buzzer bite)
      const freqs: Array<{ type: OscillatorType; f: number; gain: number }> = [
        { type: 'sawtooth', f: 146.83, gain: 0.42 }, // D3
        { type: 'sawtooth', f: 155.56, gain: 0.36 }, // Eb3 (distinct buzzer bite)
        { type: 'square', f: 220.0, gain: 0.24 }, // A3
        { type: 'square', f: 293.66, gain: 0.16 }, // D4
      ];

      freqs.forEach(({ type, f, gain: gVal }) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f, now);
        // Subtle pitch drop at tail for classic buzzer horn feel
        osc.frequency.setValueAtTime(f, now + 1.0);
        osc.frequency.exponentialRampToValueAtTime(f * 0.93, now + duration);
        g.gain.setValueAtTime(gVal, now);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + duration + 0.05);
      });

      return true;
    } catch {
      this.setAudioBlocked(true);
      return false;
    }
  }

  public playCorrectChime(volume: number = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || volume <= 0) return;

    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(Math.min(0.28, volume * 0.28), start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // Ignore
    }
  }

  public playSkipSound(volume: number = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || volume <= 0) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(175, now + 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.18, volume * 0.18), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Ignore
    }
  }

  public playTurnStartPing(volume: number = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || volume <= 0) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.24, volume * 0.24), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {
      // Ignore
    }
  }

  public playWarningTick(secondsLeft: number, volume: number = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || volume <= 0) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const pitch = secondsLeft <= 2 ? 980 : 760;
      osc.frequency.setValueAtTime(pitch, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(0.16, volume * 0.16), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // Ignore
    }
  }
}

export const adivinaBuzzer = new AdivinaBuzzerAudio();
