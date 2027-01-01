import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface RequiredLettersBannerProps {
  sequence: string;
  compact?: boolean;
  isMyTurn?: boolean;
  showInstruction?: boolean;
}

export const RequiredLettersBanner: React.FC<RequiredLettersBannerProps> = ({
  sequence,
  compact = false,
  isMyTurn = false,
  showInstruction = false,
}) => {
  const letters = (sequence || '').toUpperCase().split('').filter(Boolean);

  return (
    <div
      id="required-letters-container"
      className={`w-full flex flex-col items-center justify-center select-none pointer-events-none ${
        compact ? 'py-0.5' : 'py-1 sm:py-1.5 md:py-2 lg:py-2.5'
      }`}
    >
      {/* Eyebrow label */}
      <span
        className={`font-black uppercase font-display drop-shadow-sm ${
          compact
            ? 'text-[10px] tracking-[0.22em] mb-1'
            : 'text-[10px] sm:text-xs md:text-xs lg:text-sm xl:text-[15px] tracking-[0.25em] md:tracking-[0.28em] mb-1 md:mb-2 xl:mb-2.5'
        } ${isMyTurn ? 'text-amber-200' : 'text-amber-400/90'}`}
      >
        {isMyTurn ? 'Letras obligatorias' : 'Palabras con'}
      </span>

      {/* Animated Letters Container with smooth pop/scale on change */}
      <AnimatePresence mode="wait">
        <motion.div
          key={sequence || 'empty'}
          initial={{ opacity: 0, scale: 0.88, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.88, y: 6 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={`flex items-center justify-center ${
            compact ? 'gap-1.5' : 'gap-1.5 sm:gap-2.5 md:gap-3 lg:gap-3.5 xl:gap-4'
          }`}
        >
          {letters.length > 0 ? (
            letters.map((char, index) => (
              <motion.div
                key={`${sequence}-${char}-${index}`}
                initial={{ opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, delay: index * 0.03 }}
                className={`relative flex items-center justify-center rounded-2xl xl:rounded-3xl border-2 transition-colors ${
                  compact
                    ? 'min-w-[46px] h-[48px] px-2.5 bg-gradient-to-b from-amber-400/30 via-slate-900 to-slate-950 border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.5)]'
                    : isMyTurn
                    ? 'min-w-[54px] sm:min-w-[62px] md:min-w-[70px] lg:min-w-[80px] xl:min-w-[90px] 2xl:min-w-[98px] h-[58px] sm:h-[66px] md:h-[74px] lg:h-[84px] xl:h-[94px] 2xl:h-[102px] px-2.5 sm:px-3.5 md:px-4 rounded-2xl bg-gradient-to-b from-amber-400/30 via-slate-900/95 to-slate-950 border-amber-300 shadow-[0_0_28px_rgba(245,158,11,0.55)] md:shadow-[0_0_38px_rgba(245,158,11,0.6)]'
                    : 'min-w-[48px] sm:min-w-[56px] md:min-w-[68px] lg:min-w-[78px] xl:min-w-[88px] 2xl:min-w-[96px] h-[52px] sm:h-[60px] md:h-[72px] lg:h-[82px] xl:h-[92px] 2xl:h-[100px] px-2 sm:px-3 md:px-3.5 lg:px-4 xl:px-5 bg-gradient-to-b from-amber-500/20 via-slate-900/95 to-slate-950 border-amber-400/80 shadow-[0_0_24px_rgba(245,158,11,0.35)] md:shadow-[0_0_32px_rgba(245,158,11,0.4)]'
                }`}
              >
                {/* Top specular shine */}
                <div className="absolute top-1 inset-x-2 h-[1px] bg-gradient-to-r from-transparent via-amber-200/60 to-transparent pointer-events-none" />

                {/* Big prominent letter */}
                <span
                  className={`font-mono font-black tracking-tight ${
                    compact
                      ? 'text-3xl text-amber-200 drop-shadow-[0_0_12px_rgba(245,158,11,0.85)]'
                      : isMyTurn
                      ? 'text-3xl sm:text-4xl md:text-5xl lg:text-5xl xl:text-[58px] 2xl:text-6xl text-amber-100 drop-shadow-[0_0_16px_rgba(245,158,11,0.95)]'
                      : 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-[56px] 2xl:text-6xl text-amber-300 drop-shadow-[0_0_14px_rgba(245,158,11,0.85)]'
                  }`}
                >
                  {char}
                </span>
              </motion.div>
            ))
          ) : (
            <div className="text-slate-600 font-mono text-2xl tracking-widest font-black">---</div>
          )}
        </motion.div>
      </AnimatePresence>

      {showInstruction && letters.length > 0 && (
        <span
          className={`text-center text-slate-300/90 font-medium ${
            compact ? 'text-[11px] mt-1' : 'text-xs sm:text-sm mt-1.5'
          }`}
        >
          Escribe una palabra que contenga estas letras.
        </span>
      )}
    </div>
  );
};
