import React from 'react';

export type FloorTransitionTheme =
  | 'slate-to-night'
  | 'night-to-library'
  | 'library-to-garden'
  | 'garden-to-gold'
  | 'gold-to-summit';

interface RarisimoFloorTransitionProps {
  theme: FloorTransitionTheme;
  regionLabel: string;
  regionMeters: number;
  timeLabel: string;
}

const THEME_STYLES: Record<
  FloorTransitionTheme,
  {
    topFade: string;
    bottomFade: string;
    stoneBg: string;
    trimColor: string;
    glowColor: string;
    archFill: string;
    labelColor: string;
    chipBg: string;
    ornament: string;
  }
> = {
  'slate-to-night': {
    topFade: 'rgba(13, 18, 34, 0.92)',
    bottomFade: 'rgba(18, 16, 30, 0.92)',
    stoneBg:
      'linear-gradient(180deg, #1b2238 0%, #2b3248 28%, #1d2336 62%, #131826 100%)',
    trimColor: '#60a5fa',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    archFill: '#0e1425',
    labelColor: '#bae6fd',
    chipBg: 'rgba(10, 18, 36, 0.88)',
    ornament: '#94a3b8',
  },
  'night-to-library': {
    topFade: 'rgba(22, 18, 36, 0.92)',
    bottomFade: 'rgba(24, 18, 34, 0.92)',
    stoneBg:
      'linear-gradient(180deg, #2b2440 0%, #3d334c 28%, #2a2234 65%, #191522 100%)',
    trimColor: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.5)',
    archFill: '#171124',
    labelColor: '#e9d5ff',
    chipBg: 'rgba(24, 12, 38, 0.88)',
    ornament: '#d4b483',
  },
  'library-to-garden': {
    topFade: 'rgba(24, 34, 48, 0.9)',
    bottomFade: 'rgba(28, 22, 26, 0.92)',
    stoneBg:
      'linear-gradient(180deg, #2f4042 0%, #445348 26%, #343c38 62%, #232229 100%)',
    trimColor: '#6ee7b7',
    glowColor: 'rgba(110, 231, 183, 0.5)',
    archFill: '#162624',
    labelColor: '#a7f3d0',
    chipBg: 'rgba(8, 32, 28, 0.88)',
    ornament: '#86efac',
  },
  'garden-to-gold': {
    topFade: 'rgba(92, 62, 36, 0.82)',
    bottomFade: 'rgba(42, 46, 62, 0.88)',
    stoneBg:
      'linear-gradient(180deg, #a67c47 0%, #c89a56 26%, #7d6245 64%, #3c3a44 100%)',
    trimColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.6)',
    archFill: '#3b2814',
    labelColor: '#fef08a',
    chipBg: 'rgba(54, 30, 8, 0.88)',
    ornament: '#fde68a',
  },
  'gold-to-summit': {
    topFade: 'rgba(225, 236, 248, 0.82)',
    bottomFade: 'rgba(176, 194, 220, 0.85)',
    stoneBg:
      'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 32%, #cbd5e1 68%, #94a3b8 100%)',
    trimColor: '#eab308',
    glowColor: 'rgba(250, 204, 21, 0.65)',
    archFill: '#e8eff7',
    labelColor: '#713f12',
    chipBg: 'rgba(255, 251, 235, 0.92)',
    ornament: '#ca8a04',
  },
};

/**
 * Hand-crafted architectural floor slab & central stair-landing arch connecting
 * two consecutive cross-section castle plates with zero visible image seam.
 */
export const RarisimoFloorTransition: React.FC<RarisimoFloorTransitionProps> = ({
  theme,
  regionLabel,
  regionMeters,
  timeLabel,
}) => {
  const st = THEME_STYLES[theme];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative z-10 w-full h-14 sm:h-16 -my-7 sm:-my-8 flex items-center justify-center"
    >
      {/* Top feather mask blending upper floor wall down into the stone slab */}
      <div
        className="absolute inset-x-0 -top-6 h-8"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${st.topFade} 100%)`,
        }}
      />
      {/* Bottom feather mask blending lower ceiling arch up into the stone slab */}
      <div
        className="absolute inset-x-0 -bottom-6 h-8"
        style={{
          background: `linear-gradient(0deg, transparent 0%, ${st.bottomFade} 100%)`,
        }}
      />

      {/* Main carved masonry slab spanning full castle width */}
      <div
        className="relative w-full h-10 sm:h-12 border-y border-black/45 shadow-[0_8px_22px_rgba(0,0,0,0.48),inset_0_2px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(0,0,0,0.42)] flex items-center justify-between px-3 sm:px-6 overflow-hidden"
        style={{ background: st.stoneBg }}
      >
        {/* Subtle stone block mortar joints */}
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(0,0,0,0.55) 0px, rgba(0,0,0,0.55) 1px, transparent 1px, transparent 68px)',
          }}
        />
        {/* Recessed glowing runic inlay along the slab centerline */}
        <div
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] opacity-80"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${st.trimColor} 16%, ${st.trimColor} 84%, transparent 100%)`,
            boxShadow: `0 0 10px ${st.glowColor}`,
          }}
        />

        {/* Left region carved plaque */}
        <div
          className="relative z-10 inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-white/20 shadow-md"
          style={{ backgroundColor: st.chipBg, color: st.labelColor }}
        >
          <span className="text-[10px] sm:text-xs font-extrabold tracking-wide whitespace-nowrap">
            {regionLabel}
          </span>
          <span className="hidden sm:inline text-[10px] opacity-80 tabular-nums whitespace-nowrap">
            · {regionMeters} m · {timeLabel}
          </span>
        </div>

        {/* Center connecting stairwell keystone arch */}
        <div
          className="relative z-10 hidden sm:flex items-center justify-center w-24 h-8 rounded-t-full border border-b-0 shadow-inner"
          style={{
            borderColor: st.ornament,
            backgroundColor: st.archFill,
            boxShadow: `0 0 12px ${st.glowColor}, inset 0 2px 6px rgba(0,0,0,0.5)`,
          }}
        >
          <span
            className="w-2.5 h-2.5 rotate-45 border"
            style={{
              backgroundColor: st.trimColor,
              borderColor: 'rgba(255,255,255,0.65)',
              boxShadow: `0 0 8px ${st.glowColor}`,
            }}
          />
        </div>

        {/* Right subtle altitude readout */}
        <span
          className="relative z-10 text-[10px] sm:text-[11px] font-bold tabular-nums px-2 py-0.5 rounded border border-white/15"
          style={{ backgroundColor: st.chipBg, color: st.labelColor }}
        >
          {regionMeters} m
        </span>
      </div>
    </div>
  );
};
