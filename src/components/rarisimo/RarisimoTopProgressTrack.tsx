import React, { useMemo } from 'react';
import { Crown, Globe2 } from 'lucide-react';
import type { RarisimoTrackItem } from './RarisimoCosmicWorld';

interface RarisimoTopProgressTrackProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  maxMeters: number;
  regionLabel?: string;
  onFocusPlayer: (playerId: string) => void;
}

/**
 * Compact horizontal cosmic race progress overview.
 * Shows start, destination planet, ALL 1–10 mini colored comet markers (NO emojis),
 * leader crown, local player highlight, and tap-to-focus camera navigation.
 */
export const RarisimoTopProgressTrack: React.FC<RarisimoTopProgressTrackProps> = ({
  items,
  currentPlayerId,
  maxMeters,
  regionLabel,
  onFocusPlayer,
}) => {
  const safeMax = Math.max(100, maxMeters);

  const positioned = useMemo(() => {
    const sorted = [...items].sort((a, b) => a.score - b.score || a.laneIndex - b.laneIndex);
    const out: { item: RarisimoTrackItem; pct: number; stackOffset: number }[] = [];

    for (const item of sorted) {
      const pct = Math.max(3, Math.min(95, (item.score / safeMax) * 100));
      const neighbors = out.filter((o) => Math.abs(o.pct - pct) < 5);
      const stackIdx = neighbors.length;
      const stackOffset = stackIdx === 0 ? 0 : (stackIdx % 2 === 1 ? -1 : 1) * Math.ceil(stackIdx / 2) * 3.5;
      out.push({ item, pct, stackOffset });
    }
    return out;
  }, [items, safeMax]);

  const leaderPct = Math.max(
    4,
    Math.min(100, (items.reduce((m, i) => Math.max(m, i.score), 0) / safeMax) * 100),
  );

  return (
    <div
      className="pointer-events-auto w-full max-w-3xl rounded-xl border border-white/15 bg-[#07091f]/90 sm:backdrop-blur-md px-3 sm:px-4 py-1.5 shadow-lg"
      role="group"
      aria-label="Progreso en la carrera cósmica"
    >
      <div className="relative h-7 flex items-center gap-2">
        {/* Progress rail from start to destination planet */}
        <div className="relative flex-1 h-[3px] rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-400 to-amber-300 transition-[width] duration-700 ease-out"
            style={{ width: `${leaderPct}%` }}
          />

          {/* Mini colored comet markers for all 1–10 players (NO emojis) */}
          {positioned.map(({ item, pct, stackOffset }) => {
            const isMe = item.playerId === currentPlayerId;
            return (
              <button
                key={item.playerId}
                type="button"
                onClick={() => onFocusPlayer(item.playerId)}
                title={`${item.playerName} · ${item.score} m`}
                aria-label={`Enfocar cometa de ${item.playerName} (${item.score} metros)`}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-full group"
                style={{
                  left: `${pct}%`,
                  marginTop: `${stackOffset}px`,
                  zIndex: item.isLeader ? 30 : isMe ? 25 : 10,
                }}
              >
                <span
                  className={`relative block rounded-full transition-transform group-hover:scale-150 ${
                    isMe ? 'w-3.5 h-3.5 ring-2 ring-white' : 'w-2.5 h-2.5 ring-1 ring-white/50'
                  }`}
                  style={{
                    backgroundColor: item.comet?.color || '#a855f7',
                    boxShadow: `0 0 ${item.isLeader || isMe ? 10 : 6}px ${item.comet?.color || '#a855f7'}`,
                  }}
                >
                  {item.isLeader && (
                    <Crown className="absolute -top-3 left-1/2 -translate-x-1/2 w-2.5 h-2.5 text-amber-300 fill-amber-300 drop-shadow" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Destination planet icon */}
        <span
          className="shrink-0 w-5 h-5 rounded-full bg-gradient-to-br from-amber-200 via-violet-400 to-indigo-900 flex items-center justify-center shadow-[0_0_10px_rgba(251,191,36,0.55)]"
          title={`Meta planetaria · ${safeMax} m`}
        >
          <Globe2 className="w-3 h-3 text-white/90" />
        </span>

        {/* Compact bottom labels */}
        <span className="pointer-events-none absolute -bottom-1 left-0 text-[8px] font-bold text-white/45 tabular-nums leading-none">
          0 m
        </span>
        {regionLabel && (
          <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-bold text-violet-200/55 uppercase tracking-wider leading-none truncate max-w-[140px] hidden sm:block">
            {regionLabel}
          </span>
        )}
        <span className="pointer-events-none absolute -bottom-1 right-7 text-[8px] font-bold text-amber-200/70 tabular-nums leading-none">
          {safeMax} m
        </span>
      </div>
    </div>
  );
};
