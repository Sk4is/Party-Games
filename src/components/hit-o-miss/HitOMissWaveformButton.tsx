import React from 'react';
import { Lock, Play, Volume2, VolumeX } from 'lucide-react';
import { HOM_EXCERPT_MAX_SECONDS } from '../../types/hitOMiss';

interface HitOMissWaveformButtonProps {
  /** Whether an authorized real audio source is available for this round. */
  audioAvailable: boolean;
  /** True while the 10s excerpt is actively playing. */
  isPlaying: boolean;
  /** True once the player consumed their single 10s listen. */
  hasPlayed: boolean;
  /** 0..1 progress across the 10s excerpt window. */
  progress: number;
  /** Compact mode when mobile virtual keyboard is open. */
  compact?: boolean;
  /** Disabled (e.g., player skipped or round locked). */
  disabled?: boolean;
  /** Label shown when audio is not configured (honest demo state). */
  unavailableLabel?: string;
  onPlay: () => void;
}

const WAVE_BAR_HEIGHTS = [24, 48, 72, 92, 62, 86, 44, 78, 56, 36];

/**
 * Prominent central Play button framed by animated neon audio waveform bars
 * and a circular 10-second excerpt progress ring.
 */
export const HitOMissWaveformButton: React.FC<HitOMissWaveformButtonProps> = ({
  audioAvailable,
  isPlaying,
  hasPlayed,
  progress,
  compact = false,
  disabled = false,
  unavailableLabel = 'Sin audio autorizado',
  onPlay,
}) => {
  const canClick = audioAvailable && !isPlaying && !hasPlayed && !disabled;
  const radius = compact ? 38 : 54;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);
  const svgSize = (radius + 10) * 2;

  const statusText = !audioAvailable
    ? unavailableLabel
    : isPlaying
    ? `Reproduciendo (${Math.max(1, Math.ceil((1 - clampedProgress) * HOM_EXCERPT_MAX_SECONDS))} s)`
    : hasPlayed
    ? 'Fragmento escuchado'
    : `Escuchar fragmento (${HOM_EXCERPT_MAX_SECONDS} s)`;

  return (
    <div className={`flex flex-col items-center ${compact ? 'gap-1.5' : 'gap-3'}`}>
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        {/* Left animated waveform */}
        {!compact && (
          <div className="hidden sm:flex items-center gap-1.5 h-16 w-28 justify-end" aria-hidden="true">
            {WAVE_BAR_HEIGHTS.slice(0, 6).map((h, i) => (
              <span
                key={`l-${i}`}
                className={`w-1.5 rounded-full bg-gradient-to-t from-violet-500 to-cyan-300 transition-opacity duration-300 ${
                  isPlaying
                    ? 'opacity-100 motion-safe:animate-[homWave_0.75s_ease-in-out_infinite]'
                    : audioAvailable
                    ? 'opacity-35'
                    : 'opacity-15'
                }`}
                style={{
                  height: `${isPlaying ? h : Math.max(18, Math.round(h * 0.35))}%`,
                  animationDelay: `${i * 0.09}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* Central circular Play button with progress ring */}
        <div className="relative flex items-center justify-center">
          <svg
            width={svgSize}
            height={svgSize}
            className="-rotate-90 pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx={svgSize / 2}
              cy={svgSize / 2}
              r={radius}
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={compact ? 4 : 5}
              fill="none"
            />
            <circle
              cx={svgSize / 2}
              cy={svgSize / 2}
              r={radius}
              stroke={audioAvailable ? 'url(#homRingGrad)' : 'rgba(148,163,184,0.28)'}
              strokeWidth={compact ? 4 : 5}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: isPlaying ? 'none' : 'stroke-dashoffset 220ms ease' }}
            />
            <defs>
              <linearGradient id="homRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
          </svg>

          <button
            type="button"
            onClick={canClick ? onPlay : undefined}
            disabled={!canClick}
            aria-label={statusText}
            className={`absolute rounded-full flex items-center justify-center transition-all duration-200 select-none ${
              compact ? 'w-[68px] h-[68px]' : 'w-[96px] h-[96px]'
            } ${
              canClick
                ? 'bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-600 text-slate-950 shadow-[0_0_32px_rgba(34,211,238,0.42)] hover:scale-105 active:scale-95 cursor-pointer'
                : isPlaying
                ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-[0_0_38px_rgba(168,85,247,0.5)] cursor-default'
                : 'bg-slate-800/80 text-slate-400 border border-white/10 cursor-not-allowed'
            }`}
          >
            {!audioAvailable ? (
              <VolumeX className={compact ? 'w-6 h-6' : 'w-8 h-8'} />
            ) : isPlaying ? (
              <Volume2 className={`${compact ? 'w-7 h-7' : 'w-9 h-9'} motion-safe:animate-pulse`} />
            ) : hasPlayed ? (
              <Lock className={compact ? 'w-5 h-5' : 'w-7 h-7'} />
            ) : (
              <Play className={`${compact ? 'w-7 h-7 ml-0.5' : 'w-9 h-9 ml-1'} fill-current`} />
            )}
          </button>
        </div>

        {/* Right animated waveform */}
        {!compact && (
          <div className="hidden sm:flex items-center gap-1.5 h-16 w-28 justify-start" aria-hidden="true">
            {WAVE_BAR_HEIGHTS.slice(4, 10).map((h, i) => (
              <span
                key={`r-${i}`}
                className={`w-1.5 rounded-full bg-gradient-to-t from-violet-500 to-cyan-300 transition-opacity duration-300 ${
                  isPlaying
                    ? 'opacity-100 motion-safe:animate-[homWave_0.75s_ease-in-out_infinite]'
                    : audioAvailable
                    ? 'opacity-35'
                    : 'opacity-15'
                }`}
                style={{
                  height: `${isPlaying ? h : Math.max(18, Math.round(h * 0.35))}%`,
                  animationDelay: `${(i + 2) * 0.08}s`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Single-line clean status caption (zero pills) */}
      <p
        className={`text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap ${
          !audioAvailable
            ? 'text-slate-400'
            : isPlaying
            ? 'text-cyan-300'
            : hasPlayed
            ? 'text-violet-300/80'
            : 'text-slate-200'
        }`}
      >
        {statusText}
      </p>

      <style>{`
        @keyframes homWave {
          0%, 100% { transform: scaleY(0.32); }
          50% { transform: scaleY(1); }
        }
      `}</style>
    </div>
  );
};
