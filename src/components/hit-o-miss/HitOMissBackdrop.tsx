import React, { useMemo } from 'react';

interface HitOMissBackdropProps {
  /** Intensifies subtle ambient glow while a 10s music excerpt is actively playing. */
  isPlaying?: boolean;
  /** Reduces distracting floating particles when mobile keyboard is open. */
  compact?: boolean;
}

/**
 * Atmospheric dark blue / deep violet stage with soft neon cyan & electric purple
 * radial pools and lightweight GPU-composited floating music glyphs.
 * Respects prefers-reduced-motion via CSS motion-safe utilities.
 */
export const HitOMissBackdrop: React.FC<HitOMissBackdropProps> = ({
  isPlaying = false,
  compact = false,
}) => {
  const particles = useMemo(
    () => [
      { id: 1, glyph: '♪', left: '8%', top: '18%', size: 'text-lg', delay: '0s', dur: '11s', color: 'text-cyan-300/20' },
      { id: 2, glyph: '♫', left: '21%', top: '72%', size: 'text-xl', delay: '2.1s', dur: '13s', color: 'text-violet-300/20' },
      { id: 3, glyph: '♩', left: '34%', top: '28%', size: 'text-base', delay: '4.2s', dur: '12s', color: 'text-cyan-200/15' },
      { id: 4, glyph: '♬', left: '66%', top: '22%', size: 'text-xl', delay: '1.4s', dur: '14s', color: 'text-fuchsia-300/20' },
      { id: 5, glyph: '♪', left: '82%', top: '68%', size: 'text-lg', delay: '3.6s', dur: '10.5s', color: 'text-cyan-300/20' },
      { id: 6, glyph: '♫', left: '91%', top: '34%', size: 'text-base', delay: '5.1s', dur: '12.5s', color: 'text-violet-300/18' },
      { id: 7, glyph: '♩', left: '49%', top: '82%', size: 'text-lg', delay: '2.8s', dur: '13.5s', color: 'text-cyan-300/14' },
      { id: 8, glyph: '♪', left: '12%', top: '86%', size: 'text-base', delay: '0.9s', dur: '15s', color: 'text-purple-300/15' },
    ],
    []
  );

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 bg-[#050816]"
      aria-hidden="true"
    >
      {/* Base midnight gradient */}
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#050816_0%,#0c0f2b_48%,#130a2e_100%)]" />

      {/* Reactive ambient cyan & violet stage glows */}
      <div
        className={`absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-cyan-500/20 blur-[110px] transition-opacity duration-700 ${
          isPlaying ? 'opacity-90' : 'opacity-50'
        }`}
      />
      <div
        className={`absolute -bottom-36 -right-24 w-[520px] h-[520px] rounded-full bg-violet-600/25 blur-[120px] transition-opacity duration-700 ${
          isPlaying ? 'opacity-95' : 'opacity-55'
        }`}
      />
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-purple-500/12 blur-[130px] transition-transform duration-700 ${
          isPlaying ? 'scale-115 opacity-95' : 'scale-95 opacity-45'
        }`}
      />

      {/* Subtle acoustic concentric rings */}
      {!compact && (
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full border border-cyan-400/[0.06] transition-transform duration-1000 ${
            isPlaying ? 'scale-105 opacity-100' : 'scale-95 opacity-60'
          }`}
        />
      )}
      {!compact && (
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[880px] h-[880px] rounded-full border border-violet-400/[0.05] transition-transform duration-1000 ${
            isPlaying ? 'scale-105 opacity-100' : 'scale-95 opacity-50'
          }`}
        />
      )}

      {/* Subtle floating musical particles (hidden when compact keyboard view is open) */}
      {!compact &&
        particles.map((p) => (
          <span
            key={p.id}
            className={`absolute select-none ${p.size} ${p.color} motion-safe:animate-[floatNote_12s_ease-in-out_infinite]`}
            style={{
              left: p.left,
              top: p.top,
              animationDelay: p.delay,
              animationDuration: p.dur,
            }}
          >
            {p.glyph}
          </span>
        ))}

      <style>{`
        @keyframes floatNote {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(-6deg); opacity: 0.45; }
          50% { transform: translate3d(10px, -22px, 0) rotate(8deg); opacity: 0.85; }
        }
      `}</style>
    </div>
  );
};
