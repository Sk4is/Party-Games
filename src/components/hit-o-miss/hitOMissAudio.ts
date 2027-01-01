import { HOM_EXCERPT_MAX_SECONDS } from '../../types/hitOMiss';

// Minimal 1-sample silent WAV data URI used strictly to unlock mobile audio elements inside a real tap gesture.
const SILENT_UNLOCK_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Client-side audio excerpt controller for HIT O MISS.
 * - Uses a single reusable HTMLAudioElement unlocked inside a real user tap gesture (mobile Chrome / Safari)
 * - Plays against the server's opaque-token stream endpoint (zero metadata leaked)
 * - Clears MediaSession metadata so OS lock-screen controls never disclose track info
 * - Strictly clamps playback to 10 seconds maximum via both timeupdate and safety ceiling timer
 * - Reports playback failures cleanly so zero penalty is applied
 * - Also provides gentle synthesized UI feedback chimes (respecting sound toggle)
 */
class HitOMissAudioController {
  private activeAudio: HTMLAudioElement | null = null;
  private unlockedEl: HTMLAudioElement | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private progressRaf: number | null = null;
  private sfxCtx: AudioContext | null = null;
  private playSeq = 0;

  private clearMediaSessionMetadata(): void {
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = null;
      }
    } catch {
      // ignore unsupported MediaSession
    }
  }

  /**
   * MUST be called synchronously inside the user's Play button click/tap handler
   * so mobile browsers (Android Chrome / iOS Safari) grant playback activation
   * before the asynchronous server PLAYBACK_GRANTED response arrives.
   */
  public unlockAudioFromUserGesture(): void {
    if (typeof window === 'undefined') return;
    this.getSfxContext();
    try {
      if (!this.unlockedEl) {
        this.unlockedEl = new Audio();
        this.unlockedEl.preload = 'none';
      }
      const el = this.unlockedEl;
      el.muted = true;
      el.src = SILENT_UNLOCK_WAV;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
        }).catch(() => {
          el.muted = false;
        });
      } else {
        el.muted = false;
      }
    } catch {
      // ignore gesture unlock errors on restricted browsers
    }
  }

  public stopExcerpt(): void {
    this.playSeq += 1;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.progressRaf) {
      cancelAnimationFrame(this.progressRaf);
      this.progressRaf = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
        this.activeAudio.onloadedmetadata = null;
        this.activeAudio.ontimeupdate = null;
        this.activeAudio.onerror = null;
        this.activeAudio.onended = null;
        this.activeAudio.removeAttribute('src');
        this.activeAudio.load();
      } catch {
        // ignore cleanup errors
      }
      this.activeAudio = null;
    }
    this.clearMediaSessionMetadata();
  }

  public async playExcerpt(params: {
    streamUrl: string;
    startSec: number;
    endSec: number;
    onProgress?: (progress01: number) => void;
    onEnded?: () => void;
    onError?: (reason: string) => void;
  }): Promise<boolean> {
    this.stopExcerpt();
    const mySeq = this.playSeq;

    const maxDurationMs = Math.min(
      HOM_EXCERPT_MAX_SECONDS * 1000,
      Math.max(1000, Math.round((params.endSec - params.startSec) * 1000))
    );
    const maxDurationSec = maxDurationMs / 1000;

    // Reuse the gesture-unlocked element when available for mobile autoplay reliability
    const el = this.unlockedEl ?? new Audio();
    el.muted = false;
    el.preload = 'auto';
    el.src = params.streamUrl;
    this.activeAudio = el;
    this.clearMediaSessionMetadata();

    let started = false;
    let settled = false;
    let effectiveStartSec = params.startSec;

    const finish = () => {
      if (settled || this.playSeq !== mySeq) return;
      settled = true;
      this.stopExcerpt();
      params.onProgress?.(1);
      params.onEnded?.();
    };

    const fail = (reason: string) => {
      if (settled || this.playSeq !== mySeq) return;
      settled = true;
      this.stopExcerpt();
      params.onError?.(reason);
    };

    // Absolute ceiling timer prevents hanging forever on stalled mobile networks
    this.safetyTimer = setTimeout(() => {
      if (!started && !settled && this.playSeq === mySeq) {
        fail('La red tardó demasiado en cargar el audio.');
      }
    }, 10_000);

    return new Promise<boolean>((resolve) => {
      el.onloadedmetadata = () => {
        if (settled || this.playSeq !== mySeq) return;
        try {
          if (Number.isFinite(el.duration) && params.startSec < el.duration - 1) {
            el.currentTime = params.startSec;
            effectiveStartSec = params.startSec;
          } else {
            effectiveStartSec = 0;
          }
        } catch {
          effectiveStartSec = 0;
        }
      };

      el.ontimeupdate = () => {
        if (settled || !started || this.playSeq !== mySeq) return;
        const playedSec = Math.max(0, el.currentTime - effectiveStartSec);
        const progress = Math.min(1, playedSec / maxDurationSec);
        params.onProgress?.(progress);
        if (playedSec >= maxDurationSec) {
          finish();
        }
      };

      el.onerror = () => {
        const code = el.error?.code;
        if (code === 4) {
          fail('Formato de audio no soportado en este navegador.');
        } else if (code === 2) {
          fail('Error de red al descargar el fragmento.');
        } else if (code === 3) {
          fail('Error al decodificar el archivo de audio.');
        } else {
          fail('El navegador no pudo cargar el fragmento de audio.');
        }
        resolve(false);
      };

      el.onended = () => {
        finish();
      };

      el.play()
        .then(() => {
          if (settled || this.playSeq !== mySeq) {
            resolve(false);
            return;
          }
          if (started) return;
          started = true;
          this.clearMediaSessionMetadata();
          if (this.safetyTimer) {
            clearTimeout(this.safetyTimer);
            this.safetyTimer = null;
          }

          const startedAt = performance.now();
          const tick = () => {
            if (settled || !this.activeAudio || this.playSeq !== mySeq) return;
            const elapsed = performance.now() - startedAt;
            const progress = Math.min(1, elapsed / maxDurationMs);
            params.onProgress?.(progress);
            if (progress < 1) {
              this.progressRaf = requestAnimationFrame(tick);
            }
          };
          this.progressRaf = requestAnimationFrame(tick);

          // Hard wall-clock clamp at 10 s maximum so playback always stops on time
          this.stopTimer = setTimeout(() => {
            finish();
          }, maxDurationMs + 150);

          resolve(true);
        })
        .catch((err: any) => {
          if (err?.name === 'NotAllowedError') {
            fail('Pulsa Play de nuevo para permitir la reproducción de audio.');
          } else if (err?.name === 'NotSupportedError') {
            fail('Formato de audio no soportado en este navegador.');
          } else {
            fail('El navegador bloqueó o interrumpió la reproducción.');
          }
          resolve(false);
        });
    });
  }

  private getSfxContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.sfxCtx) this.sfxCtx = new Ctx();
      if (this.sfxCtx.state === 'suspended') {
        void this.sfxCtx.resume();
      }
      return this.sfxCtx;
    } catch {
      return null;
    }
  }

  public playChime(kind: 'artist' | 'title' | 'both' | 'wrong' | 'skip' | 'countdown', enabled = true): void {
    if (!enabled) return;
    const ctx = this.getSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes: Record<typeof kind, Array<[number, number, number]>> = {
      artist: [
        [523.25, 0, 0.14],
        [659.25, 0.08, 0.2],
      ],
      title: [
        [523.25, 0, 0.14],
        [659.25, 0.07, 0.16],
        [783.99, 0.14, 0.24],
        [1046.5, 0.21, 0.34],
      ],
      both: [
        [523.25, 0, 0.14],
        [659.25, 0.06, 0.16],
        [783.99, 0.12, 0.2],
        [1046.5, 0.18, 0.36],
        [1318.5, 0.24, 0.42],
      ],
      wrong: [[220, 0, 0.16]],
      skip: [
        [330, 0, 0.1],
        [247, 0.09, 0.18],
      ],
      countdown: [[440, 0, 0.09]],
    };

    const seq = notes[kind];
    for (const [freq, offset, dur] of seq) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'wrong' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.07, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    }
  }
}

export const hitOMissAudio = new HitOMissAudioController();
