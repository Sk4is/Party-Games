import React, { useEffect, useState } from 'react';
import { RARISIMO_CATEGORY_MAP, type RarisimoRoomState } from '../../types/rarisimo';

interface RarisimoCountdownViewProps {
  state: RarisimoRoomState;
  clockOffsetMs: number;
}

export const RarisimoCountdownView: React.FC<RarisimoCountdownViewProps> = ({
  state,
  clockOffsetMs,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const remaining = Math.max(1, Math.ceil((state.phaseEndsAt - serverNow) / 1000));
      setSecondsLeft(remaining);
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [clockOffsetMs, state.phaseEndsAt]);

  const cat = state.currentQuestion
    ? RARISIMO_CATEGORY_MAP[state.currentQuestion.category]
    : null;

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 text-xs sm:text-sm font-black uppercase tracking-[0.28em] text-fuchsia-300">
        Ronda {state.round} de {state.totalRounds}
      </div>

      {cat && (
        <div
          className="mb-8 px-4 py-1.5 rounded-full border text-sm font-bold tracking-wide"
          style={{
            borderColor: `${cat.accent}66`,
            backgroundColor: `${cat.accent}1f`,
            color: cat.accent,
          }}
        >
          {cat.label}
        </div>
      )}

      <div
        key={secondsLeft}
        className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl rotate-45 border-2 border-violet-300/70 bg-gradient-to-br from-violet-600/50 via-purple-700/50 to-fuchsia-600/50 shadow-[0_0_80px_rgba(168,85,247,0.65)] flex items-center justify-center animate-countdown-pop"
      >
        <span className="-rotate-45 font-display text-7xl sm:text-8xl text-white tabular-nums drop-shadow-[0_0_24px_rgba(255,255,255,0.6)]">
          {secondsLeft}
        </span>
      </div>

      <p className="mt-12 text-base sm:text-lg text-violet-200/85 font-semibold">
        Prepara una respuesta que nadie más se atreva a pensar…
      </p>
    </div>
  );
};
