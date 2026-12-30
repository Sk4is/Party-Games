import React, { useMemo } from 'react';
import { Crown } from 'lucide-react';
import type { RarisimoTrackItem } from './RarisimoImpossibleTower';

interface RarisimoTopProgressTrackProps {
  items: RarisimoTrackItem[];
  currentPlayerId: string;
  maxMeters: number;
  onFocusPlayer: (playerId: string) => void;
}

/**
 * Compact horizontal mini progress indicator at the top of gameplay screens.
 * - Shows ALL 1–10 player emojis positioned by cumulative meters (never reveals hidden round answers!).
 * - Distinguishes overlapping/tied positions cleanly with tiny vertical staggering.
 * - Highlights the leader and lets players tap any emoji to glide the tower camera to that climber.
 */
export const RarisimoTopProgressTrack: React.FC<RarisimoTopProgressTrackProps> = ({
  items,
  currentPlayerId,
  maxMeters,
  onFocusPlayer,
}) => {
  const safeMax = Math.max(100, maxMeters);

  const positioned = useMemo(() => {
    // Group players whose horizontal positions sit within 5% so tied emojis stay readable
    const sorted = [...items].sort((a, b) => a.score - b.score || a.laneIndex - b.laneIndex);
    const out: { item: RarisimoTrackItem; pct: number; stackOffset: number; isTied: boolean }[] = [];

    for (const item of sorted) {
      const pct = Math.max(3, Math.min(97, (item.score / safeMax) * 100));
      const neighbors = out.filter((o) => Math.abs(o.pct - pct) < 5.5);
      const stackIdx = neighbors.length;
      const stackOffset = stackIdx === 0 ? 0 : (stackIdx % 2 === 1 ? -1 : 1) * Math.ceil(stackIdx / 2) * 3;
      out.push({
        item,
        pct,
        stackOffset,
        isTied: neighbors.length > 0,
      });
    }
    return out;
  }, [items, safeMax]);

  return (
    <div
      className="pointer-events-auto w-full max-w-3xl rounded-xl border border-white/15 bg-[#09041b]/75 backdrop-blur-md px-3 sm:px-4 py-1.5 shadow-lg"
      role="group"
      aria-label="Progreso en la torre"
    >
      <div className="relative h-7 flex items-center">
        {/* Progress rail from 0 m to summit */}
        <div className="w-full h-[3px] rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-amber-300 transition-[width] duration-700 ease-out"
            style={{
              width: `${Math.max(
                4,
                Math.min(100, ((items.reduce((m, i) => Math.max(m, i.score), 0) / safeMax) * 100)),
              )}%`,
            }}
          />
        </div>

        {/* All 1–10 player emojis (tap to focus camera) */}
        {positioned.map(({ item, pct, stackOffset }) => {
          const isMe = item.playerId === currentPlayerId;
          return (
            <button
              key={item.playerId}
              type="button"
              onClick={() => onFocusPlayer(item.playerId)}
              title={`${item.playerName} · ${item.score} m`}
              aria-label={`Ver a ${item.playerName} (${item.score} metros)`}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-full"
              style={{
                left: `${pct}%`,
                marginTop: `${stackOffset}px`,
                zIndex: item.isLeader ? 30 : isMe ? 25 : 10,
              }}
            >
              <span
                className={`relative flex items-center justify-center rounded-full bg-[#120829]/95 border transition-transform hover:scale-125 ${
                  item.isLeader
                    ? 'w-6 h-6 text-[13px] border-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.85)]'
                    : isMe
                    ? 'w-6 h-6 text-[13px] border-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                    : 'w-5 h-5 text-[11px] border-violet-300/60'
                }`}
              >
                {item.playerAvatar}
                {item.isLeader && (
                  <Crown className="absolute -top-2.5 w-3 h-3 text-amber-300 fill-amber-300 drop-shadow" />
                )}
              </span>
            </button>
          );
        })}

        {/* Subtle scale labels */}
        <span className="pointer-events-none absolute -bottom-1 left-0 text-[8px] font-bold text-white/45 tabular-nums leading-none">
          0 m
        </span>
        <span className="pointer-events-none absolute -bottom-1 right-0 text-[8px] font-bold text-amber-200/65 tabular-nums leading-none">
          {safeMax} m
        </span>
      </div>
    </div>
  );
};
