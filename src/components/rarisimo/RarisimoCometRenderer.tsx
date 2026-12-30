import React, { useId } from 'react';
import type { RarisimoCometStyle } from '../../types/rarisimo';

interface RarisimoCometRendererProps {
  comet: RarisimoCometStyle;
  size?: number;
  className?: string;
}

/**
 * High-craft inline SVG celestial comet renderer matching the in-world Canvas comets.
 * Distinct silhouettes for all 5 cores (crystal prism, solar fireball, ringed energy orb,
 * 8-ray radiant star, twin-arc plasma vortex) and all 6 luminous trail styles.
 */
export const RarisimoCometRenderer: React.FC<RarisimoCometRendererProps> = ({
  comet,
  size = 44,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const color = comet.color || '#a855f7';
  const width = Math.round(size * 2.35);
  const height = size;
  const cx = width * 0.72;
  const cy = height * 0.5;
  const r = size * 0.23;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`trail_${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="52%" stopColor={color} stopOpacity="0.44" />
          <stop offset="90%" stopColor={color} stopOpacity="0.82" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.96" />
        </linearGradient>
        <radialGradient id={`glow_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="28%" stopColor={color} stopOpacity="0.72" />
          <stop offset="62%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft outer dust plume */}
      <path
        d={`M ${width * 0.04} ${cy} Q ${width * 0.4} ${cy - r * 1.28} ${cx} ${cy - r * 0.58} L ${cx} ${cy + r * 0.58} Q ${width * 0.4} ${cy + r * 1.28} ${width * 0.04} ${cy} Z`}
        fill={color}
        fillOpacity="0.16"
      />

      {/* Trail style */}
      {comet.trail === 'fire' ? (
        <>
          <path
            d={`M ${width * 0.06} ${cy} Q ${width * 0.36} ${cy - r * 1.18} ${cx} ${cy - r * 0.65} L ${cx} ${cy + r * 0.65} Q ${width * 0.36} ${cy + r * 1.18} ${width * 0.06} ${cy} Z`}
            fill={`url(#trail_${uid})`}
          />
          <path
            d={`M ${width * 0.25} ${cy} Q ${width * 0.48} ${cy - r * 0.48} ${cx} ${cy - r * 0.3} L ${cx} ${cy + r * 0.3} Q ${width * 0.48} ${cy + r * 0.48} ${width * 0.25} ${cy} Z`}
            fill="#fef08a"
            fillOpacity="0.65"
          />
        </>
      ) : comet.trail === 'electric' ? (
        <>
          <path
            d={`M ${width * 0.08} ${cy} L ${cx} ${cy - r * 0.4} L ${cx} ${cy + r * 0.4} Z`}
            fill={`url(#trail_${uid})`}
            fillOpacity="0.72"
          />
          <polyline
            points={`${width * 0.09},${cy - r * 0.16} ${width * 0.23},${cy + r * 0.46} ${width * 0.37},${cy - r * 0.55} ${width * 0.51},${cy + r * 0.34} ${cx},${cy}`}
            fill="none"
            stroke="#e0f2fe"
            strokeWidth={Math.max(1.2, size * 0.036)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : comet.trail === 'neon-streak' ? (
        <>
          <line
            x1={width * 0.07}
            y1={cy - r * 0.24}
            x2={cx}
            y2={cy - r * 0.24}
            stroke={`url(#trail_${uid})`}
            strokeWidth={Math.max(2.2, r * 0.46)}
            strokeLinecap="round"
          />
          <line
            x1={width * 0.18}
            y1={cy + r * 0.28}
            x2={cx}
            y2={cy + r * 0.28}
            stroke="#ffffff"
            strokeOpacity="0.72"
            strokeWidth={Math.max(1.2, r * 0.24)}
            strokeLinecap="round"
          />
        </>
      ) : comet.trail === 'cosmic-dust' ? (
        <>
          <path
            d={`M ${width * 0.04} ${cy} L ${cx} ${cy - r * 0.8} L ${cx} ${cy + r * 0.8} Z`}
            fill={`url(#trail_${uid})`}
            fillOpacity="0.54"
          />
          {[0.18, 0.3, 0.41, 0.51, 0.59].map((fx, i) => (
            <circle
              key={fx}
              cx={width * fx}
              cy={cy + (i % 2 === 0 ? -1 : 1) * r * (0.28 + (i % 3) * 0.18)}
              r={Math.max(1, r * (0.16 + (i % 2) * 0.08))}
              fill={i % 2 === 0 ? '#ffffff' : color}
              fillOpacity={0.75}
            />
          ))}
        </>
      ) : comet.trail === 'stardust' ? (
        <>
          <path
            d={`M ${width * 0.08} ${cy} L ${cx} ${cy - r * 0.55} L ${cx} ${cy + r * 0.55} Z`}
            fill={`url(#trail_${uid})`}
            fillOpacity="0.68"
          />
          {[0.16, 0.29, 0.43, 0.56].map((fx, i) => (
            <circle
              key={fx}
              cx={width * fx}
              cy={cy + (i % 2 === 0 ? -1 : 1) * r * 0.42}
              r={Math.max(1.1, r * 0.2)}
              fill="#fef9c3"
              fillOpacity={0.88}
            />
          ))}
        </>
      ) : (
        <>
          <path
            d={`M ${width * 0.06} ${cy} L ${cx} ${cy - r * 0.58} L ${cx} ${cy + r * 0.58} Z`}
            fill={`url(#trail_${uid})`}
          />
          {[0.21, 0.37, 0.52].map((fx, i) => (
            <path
              key={fx}
              d={`M ${width * fx} ${cy + (i === 1 ? -r * 0.55 : r * 0.42) - r * 0.25} l ${r * 0.09} ${r * 0.18} l ${r * 0.18} ${r * 0.07} l -${r * 0.18} ${r * 0.07} l -${r * 0.09} ${r * 0.18} l -${r * 0.09} -${r * 0.18} l -${r * 0.18} -${r * 0.07} l ${r * 0.18} -${r * 0.07} z`}
              fill="#ffffff"
              fillOpacity="0.92"
            />
          ))}
        </>
      )}

      {/* Outer luminous coma */}
      <circle cx={cx} cy={cy} r={r * 2.1} fill={`url(#glow_${uid})`} />

      {/* Subtle forward bow-shock arc */}
      <path
        d={`M ${cx + r * 0.48} ${cy - r * 1.1} A ${r * 1.25} ${r * 1.25} 0 0 1 ${cx + r * 0.48} ${cy + r * 1.1}`}
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.52"
        strokeWidth={Math.max(1, r * 0.13)}
        strokeLinecap="round"
      />

      {/* Core celestial silhouette */}
      {comet.core === 'crystal' ? (
        <>
          <polygon
            points={`${cx + r * 1.32},${cy} ${cx + r * 0.36},${cy - r * 0.9} ${cx - r * 0.85},${cy - r * 0.54} ${cx - r * 1.02},${cy} ${cx - r * 0.85},${cy + r * 0.54} ${cx + r * 0.36},${cy + r * 0.9}`}
            fill={color}
            stroke="#ffffff"
            strokeWidth={Math.max(1, size * 0.025)}
          />
          <polygon
            points={`${cx + r * 1.32},${cy} ${cx + r * 0.36},${cy - r * 0.9} ${cx - r * 0.2},${cy - r * 0.08}`}
            fill="#ffffff"
            fillOpacity="0.45"
          />
          <ellipse cx={cx + r * 0.2} cy={cy} rx={r * 0.44} ry={r * 0.26} fill="#ffffff" />
        </>
      ) : comet.core === 'star-core' ? (
        <>
          <path
            d={`M ${cx} ${cy - r * 1.05} L ${cx + r * 0.3} ${cy - r * 0.3} L ${cx + r * 1.05} ${cy} L ${cx + r * 0.3} ${cy + r * 0.3} L ${cx} ${cy + r * 1.05} L ${cx - r * 0.3} ${cy + r * 0.3} L ${cx - r * 1.05} ${cy} L ${cx - r * 0.3} ${cy - r * 0.3} Z`}
            fill={color}
            fillOpacity="0.82"
            transform={`rotate(45 ${cx} ${cy})`}
          />
          <path
            d={`M ${cx} ${cy - r * 1.38} L ${cx + r * 0.32} ${cy - r * 0.32} L ${cx + r * 1.38} ${cy} L ${cx + r * 0.32} ${cy + r * 0.32} L ${cx} ${cy + r * 1.38} L ${cx - r * 0.32} ${cy + r * 0.32} L ${cx - r * 1.38} ${cy} L ${cx - r * 0.32} ${cy - r * 0.32} Z`}
            fill="#ffffff"
            stroke={color}
            strokeWidth={Math.max(0.9, size * 0.022)}
          />
        </>
      ) : comet.core === 'fireball' ? (
        <>
          <path
            d={`M ${cx + r * 1.12} ${cy} C ${cx + r * 0.9} ${cy - r * 1.05} ${cx - r * 0.65} ${cy - r * 1.0} ${cx - r * 1.25} ${cy - r * 0.16} L ${cx - r * 1.25} ${cy + r * 0.16} C ${cx - r * 0.65} ${cy + r * 1.0} ${cx + r * 0.9} ${cy + r * 1.05} ${cx + r * 1.12} ${cy} Z`}
            fill={color}
          />
          <ellipse cx={cx + r * 0.14} cy={cy} rx={r * 0.78} ry={r * 0.6} fill="#fde047" />
          <circle cx={cx + r * 0.32} cy={cy - r * 0.06} r={r * 0.34} fill="#ffffff" />
        </>
      ) : comet.core === 'plasma-core' ? (
        <>
          <circle cx={cx} cy={cy} r={r * 0.78} fill={color} />
          <ellipse
            cx={cx}
            cy={cy}
            rx={r * 1.28}
            ry={r * 0.42}
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.88"
            strokeWidth={Math.max(1.1, r * 0.14)}
            transform={`rotate(28 ${cx} ${cy})`}
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={r * 1.22}
            ry={r * 0.4}
            fill="none"
            stroke={color}
            strokeWidth={Math.max(1.2, r * 0.16)}
            transform={`rotate(-34 ${cx} ${cy})`}
          />
          <circle cx={cx + r * 0.08} cy={cy} r={r * 0.38} fill="#ffffff" />
        </>
      ) : (
        <>
          <ellipse
            cx={cx}
            cy={cy}
            rx={r * 1.32}
            ry={r * 0.42}
            fill="none"
            stroke={color}
            strokeOpacity="0.72"
            strokeWidth={Math.max(1.3, r * 0.16)}
            transform={`rotate(-18 ${cx} ${cy})`}
          />
          <circle cx={cx} cy={cy} r={r * 0.9} fill={color} />
          <ellipse
            cx={cx - r * 0.22}
            cy={cy - r * 0.24}
            rx={r * 0.4}
            ry={r * 0.24}
            fill="#ffffff"
            fillOpacity="0.9"
            transform={`rotate(-32 ${cx - r * 0.22} ${cy - r * 0.24})`}
          />
        </>
      )}
    </svg>
  );
};
