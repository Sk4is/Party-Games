import React, { useEffect, useState } from 'react';
import { RARISIMO_CATEGORY_MAP, type RarisimoRoomState } from '../../types/rarisimo';

interface RarisimoCountdownViewProps {
  state: RarisimoRoomState;
  clockOffsetMs: number;
}

/**
 * Pure cosmic radial warp countdown — replaces the legacy rotating diamond geometric shape.
 */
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
  const accent = cat?.accent ?? '#a855f7';

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
      <div className="mb-3 text-xs sm:text-sm font-black uppercase tracking-[0.28em] text-cyan-200/90">
        Ronda {state.round} de {state.totalRounds}
      </div>

      {cat && (
        <div
          className="mb-10 text-sm sm:text-base font-extrabold tracking-wide"
          style={{ color: accent, textShadow: `0 0 18px ${accent}88` }}
        >
          {cat.label}
        </div>
      )}

      {/* Concentric cosmic pulse orb (no rotating squares or diamonds) */}
      <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
        <span
          className="absolute inset-0 rounded-full blur-2xl opacity-45"
          style={{ background: `radial-gradient(circle, ${accent} 0%, rgba(15,10,45,0) 70%)` }}
        />
        <span
          className="absolute inset-3 rounded-full border border-white/20 animate-ping"
          style={{ animationDuration: '1.15s', borderColor: `${accent}88` }}
        />
        <div
          key={secondsLeft}
          className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full flex items-center justify-center animate-countdown-pop"
          style={{
            background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.28) 0%, ${accent}55 45%, rgba(12,10,36,0.92) 100%)`,
            boxShadow: `0 0 60px ${accent}77, inset 0 0 30px rgba(255,255,255,0.22)`,
          }}
        >
          <span className="font-display text-7xl sm:text-8xl text-white tabular-nums drop-shadow-[0_0_24px_rgba(255,255,255,0.75)]">
            {secondsLeft}
          </span>
        </div>
      </div>

      <p className="mt-10 text-base sm:text-lg text-violet-100/85 font-semibold max-w-md">
        Prepara una respuesta que nadie más se atreva a pensar…
      </p>
    </div>
  );
};
