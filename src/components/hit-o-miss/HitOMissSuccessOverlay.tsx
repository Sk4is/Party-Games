import React, { useEffect, useMemo, useState } from 'react';
import { HomGuessFeedbackEvent } from '../../types/hitOMiss';
import { HitOMissArtwork } from './HitOMissArtwork';

export interface HomSuccessOriginRect {
  x: number;
  y: number;
}

interface HitOMissSuccessOverlayProps {
  feedback: HomGuessFeedbackEvent | null;
  originRect: HomSuccessOriginRect | null;
  onComplete: () => void;
}

/**
 * Private FLIP-style GPU-friendly success animation overlay.
 * - ARTIST_ONLY (+1, ~0.75s): lifts artist text to center, purple glow, "+1 PUNTO",
 *   NO album artwork, NO song title, NO spoilers.
 * - TITLE_ONLY (+5, ~1.4s): lifts title text to center, replaces with official title,
 *   reveals album artwork with glow & soft particle burst, artist name, "+5 PUNTOS".
 * - BOTH_CORRECT (+6, ~1.55s): unified richer reveal with artwork, official title,
 *   artist name, "+6 PUNTOS".
 * Never remounts inputs or resets the round timer.
 */
export const HitOMissSuccessOverlay: React.FC<HitOMissSuccessOverlayProps> = ({
  feedback,
  originRect,
  onComplete,
}) => {
  const [stage, setStage] = useState<'origin' | 'center' | 'exit'>('origin');

  const isVisible =
    Boolean(feedback) &&
    (feedback!.kind === 'ARTIST_ONLY' ||
      feedback!.kind === 'TITLE_ONLY' ||
      feedback!.kind === 'BOTH_CORRECT');

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const particles = useMemo(
    () => [
      { x: -110, y: -58, color: '#22d3ee', delay: '0s' },
      { x: 118, y: -52, color: '#c084fc', delay: '0.03s' },
      { x: -94, y: 66, color: '#f472b6', delay: '0.05s' },
      { x: 96, y: 72, color: '#22d3ee', delay: '0.02s' },
      { x: -140, y: 12, color: '#a855f7', delay: '0.04s' },
      { x: 144, y: 8, color: '#67e8f9', delay: '0.06s' },
      { x: 0, y: -96, color: '#e879f9', delay: '0.03s' },
      { x: -46, y: 98, color: '#38bdf8', delay: '0.04s' },
    ],
    []
  );

  useEffect(() => {
    if (!isVisible || !feedback) return;

    const totalMs =
      feedback.kind === 'ARTIST_ONLY'
        ? 780
        : feedback.kind === 'BOTH_CORRECT'
        ? 1520
        : 1380;

    if (prefersReducedMotion) {
      setStage('center');
      const doneTimer = setTimeout(onComplete, totalMs * 0.7);
      return () => clearTimeout(doneTimer);
    }

    setStage('origin');
    const raf = requestAnimationFrame(() => {
      setStage('center');
    });
    const exitTimer = setTimeout(() => {
      setStage('exit');
    }, totalMs - 260);
    const doneTimer = setTimeout(onComplete, totalMs);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [feedback, isVisible, onComplete, prefersReducedMotion]);

  if (!isVisible || !feedback) return null;

  const isArtistOnly = feedback.kind === 'ARTIST_ONLY';
  const isBoth = feedback.kind === 'BOTH_CORRECT';

  // Compute GPU translate3d delta from the real input position to viewport center
  const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 640;
  const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 360;
  const startDx = originRect ? Math.round(originRect.x - centerX) : 0;
  const startDy = originRect ? Math.round(originRect.y - centerY) : 160;

  const transformStyle =
    stage === 'origin'
      ? `translate3d(${startDx}px, ${startDy}px, 0) scale(0.72)`
      : stage === 'center'
      ? 'translate3d(0px, -12px, 0) scale(1)'
      : 'translate3d(0px, -36px, 0) scale(1.06)';

  const pointsText =
    feedback.pointsAwarded === 1
      ? '+1 PUNTO'
      : `+${feedback.pointsAwarded} PUNTOS`;

  const displayMainText = isArtistOnly
    ? feedback.officialArtist || feedback.submittedArtistText || ''
    : feedback.officialTitle || feedback.submittedTitleText || '';

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
      aria-live="polite"
    >
      {/* Subtle radial vignette glow */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${
          stage === 'center' ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: isArtistOnly
            ? 'radial-gradient(circle at center, rgba(168,85,247,0.22) 0%, rgba(5,8,22,0.18) 45%, transparent 72%)'
            : isBoth
            ? 'radial-gradient(circle at center, rgba(34,211,238,0.28) 0%, rgba(168,85,247,0.24) 38%, rgba(5,8,22,0.38) 70%)'
            : 'radial-gradient(circle at center, rgba(34,211,238,0.24) 0%, rgba(139,92,246,0.18) 40%, rgba(5,8,22,0.32) 72%)',
        }}
      />

      {/* Animated focal payload */}
      <div
        className="relative flex flex-col items-center text-center px-6 will-change-transform"
        style={{
          transform: transformStyle,
          opacity: stage === 'origin' ? 0.2 : stage === 'center' ? 1 : 0,
          transition: prefersReducedMotion
            ? 'opacity 180ms ease'
            : stage === 'origin'
            ? 'none'
            : stage === 'center'
            ? 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease'
            : 'transform 260ms ease-in, opacity 240ms ease-in',
        }}
      >
        {/* Soft bounded burst particles (Title / Both only) */}
        {!isArtistOnly && !prefersReducedMotion && stage === 'center' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {particles.map((p, idx) => (
              <span
                key={idx}
                className="absolute w-2.5 h-2.5 rounded-full"
                style={
                  {
                    backgroundColor: p.color,
                    boxShadow: `0 0 12px ${p.color}`,
                    '--bx': `${p.x}px`,
                    '--by': `${p.y}px`,
                    animation: 'homBurstFade 900ms cubic-bezier(0.16,1,0.3,1) forwards',
                    animationDelay: p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Album artwork ONLY on Title (+5) or Both (+6) — strictly omitted for Artist-only (+1) */}
        {!isArtistOnly && feedback.artwork && (
          <div className="mb-4 relative">
            <HitOMissArtwork
              artwork={feedback.artwork}
              title={feedback.officialTitle || ''}
              artist={feedback.officialArtist || ''}
              size={isBoth ? 'lg' : 'md'}
              spinning={stage === 'center'}
              className="ring-2 ring-cyan-300/60"
            />
          </div>
        )}

        {/* Official title (or artist name for Artist-only) */}
        <p
          className={`font-display font-black tracking-wide leading-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)] ${
            isArtistOnly
              ? 'text-2xl sm:text-4xl text-purple-200'
              : isBoth
              ? 'text-3xl sm:text-5xl text-white'
              : 'text-3xl sm:text-4xl text-cyan-100'
          }`}
        >
          {displayMainText}
        </p>

        {/* Artist sub-line shown ONLY after title is correctly guessed */}
        {!isArtistOnly && feedback.officialArtist && (
          <p className="mt-1.5 text-sm sm:text-lg font-semibold text-violet-200/95">
            {feedback.officialArtist}
            {feedback.featuredArtists && feedback.featuredArtists.length > 0
              ? ` · feat. ${feedback.featuredArtists.join(', ')}`
              : ''}
          </p>
        )}

        {/* Points counter callout */}
        <div
          className={`mt-3 text-xl sm:text-3xl font-black font-display tracking-wider tabular-nums ${
            isArtistOnly
              ? 'text-violet-300 drop-shadow-[0_0_20px_rgba(168,85,247,0.65)]'
              : isBoth
              ? 'text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300'
              : 'text-cyan-300 drop-shadow-[0_0_22px_rgba(34,211,238,0.65)]'
          }`}
        >
          {pointsText}
        </div>
      </div>

      <style>{`
        @keyframes homBurstFade {
          0% { transform: translate3d(0, 0, 0) scale(0.35); opacity: 1; }
          100% { transform: translate3d(var(--bx), var(--by), 0) scale(1); opacity: 0; }
        }
      `}</style>
    </div>
  );
};
