import React from 'react';
import {
  RARISIMO_COMET_COLORS,
  RARISIMO_COMET_CORES,
  RARISIMO_COMET_TRAILS,
  type RarisimoCometCoreId,
  type RarisimoCometStyle,
  type RarisimoCometTrailId,
} from '../../types/rarisimo';
import { RarisimoCometRenderer } from './RarisimoCometRenderer';

interface RarisimoCometCustomizerProps {
  value: RarisimoCometStyle;
  onChange: (next: RarisimoCometStyle) => void;
  playerName?: string;
  compact?: boolean;
}

/**
 * Interactive cosmic comet customization panel used in Entry & Lobby.
 * Replaces emoji pickers with color presets + custom hex, core style, and trail style.
 */
export const RarisimoCometCustomizer: React.FC<RarisimoCometCustomizerProps> = ({
  value,
  onChange,
  playerName,
  compact = false,
}) => {
  const setColor = (color: string) => onChange({ ...value, color: color.toLowerCase() });
  const setCore = (core: RarisimoCometCoreId) => onChange({ ...value, core });
  const setTrail = (trail: RarisimoCometTrailId) => onChange({ ...value, trail });

  return (
    <div className={`space-y-3 ${compact ? '' : 'rounded-2xl border border-white/12 bg-[#0c0a24]/75 p-4 backdrop-blur-md'}`}>
      {/* Live preview stage */}
      <div className="relative flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-gradient-to-r from-[#070b20] via-[#17123a] to-[#0a0f2a] px-4 py-3 overflow-hidden">
        <div
          className="pointer-events-none absolute -right-10 top-1/2 -translate-y-1/2 w-36 h-36 rounded-full blur-2xl opacity-30"
          style={{ backgroundColor: value.color }}
        />
        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <RarisimoCometRenderer comet={value} size={compact ? 38 : 48} />
          <div className="min-w-0">
            <p className="text-sm font-black text-white truncate">
              {playerName?.trim() || 'Tu cometa'}
            </p>
            <p className="text-[11px] font-semibold text-violet-200/75 truncate">
              {RARISIMO_COMET_CORES.find((c) => c.id === value.core)?.label} ·{' '}
              {RARISIMO_COMET_TRAILS.find((t) => t.id === value.trail)?.label}
            </p>
          </div>
        </div>
      </div>

      {/* Color selector */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/70">
          Color
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {RARISIMO_COMET_COLORS.map((preset) => {
            const active = value.color.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setColor(preset.hex)}
                aria-label={preset.label}
                aria-pressed={active}
                title={preset.label}
                className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full transition transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  active ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0c0a24]' : 'hover:scale-105 opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: preset.hex,
                  boxShadow: active ? `0 0 14px ${preset.hex}` : undefined,
                }}
              />
            );
          })}
          <label
            title="Color personalizado"
            className="relative w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-dashed border-white/40 hover:border-white flex items-center justify-center cursor-pointer overflow-hidden text-xs font-bold text-white/80"
            style={{ backgroundColor: value.color }}
          >
            <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">+</span>
            <input
              type="color"
              value={value.color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Elegir color personalizado"
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Core selector */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/70">
          Núcleo
        </span>
        <div className="flex flex-wrap gap-1.5">
          {RARISIMO_COMET_CORES.map((core) => {
            const active = value.core === core.id;
            return (
              <button
                key={core.id}
                type="button"
                onClick={() => setCore(core.id)}
                aria-pressed={active}
                className={`min-h-[38px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#0b0a24] shadow-md'
                    : 'bg-white/8 hover:bg-white/15 text-violet-100/90 border border-white/10'
                }`}
              >
                {core.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Trail selector */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200/70">
          Estela
        </span>
        <div className="flex flex-wrap gap-1.5">
          {RARISIMO_COMET_TRAILS.map((trail) => {
            const active = value.trail === trail.id;
            return (
              <button
                key={trail.id}
                type="button"
                onClick={() => setTrail(trail.id)}
                aria-pressed={active}
                className={`min-h-[38px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#0b0a24] shadow-md'
                    : 'bg-white/8 hover:bg-white/15 text-violet-100/90 border border-white/10'
                }`}
              >
                {trail.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
