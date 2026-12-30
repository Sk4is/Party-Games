import React from 'react';

/**
 * Original electric violet / midnight purple / obsidian geometric backdrop for RARÍSIMO.
 * Uses GPU-composited transforms and respects prefers-reduced-motion.
 */
export const RarisimoBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#06020e]">
      {/* Deep midnight radial gradients */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(139, 92, 246, 0.32), transparent 65%), radial-gradient(ellipse 60% 45% at 90% 85%, rgba(232, 121, 249, 0.16), transparent 65%), radial-gradient(ellipse 55% 45% at 8% 75%, rgba(56, 189, 248, 0.12), transparent 60%)',
        }}
      />

      {/* Subtle architectural perspective grid */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(196, 181, 253, 0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(196, 181, 253, 0.7) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 45%, #000 30%, transparent 100%)',
        }}
      />

      {/* Floating geometric shards (pure CSS, zero canvas cost) */}
      <div className="rarisimo-shape-a absolute top-[12%] left-[7%] w-16 h-16 sm:w-24 sm:h-24 rotate-45 border border-violet-400/25 bg-violet-500/[0.06] rounded-lg" />
      <div className="rarisimo-shape-b absolute top-[18%] right-[9%] w-14 h-14 sm:w-20 sm:h-20 rounded-full border border-fuchsia-400/25 bg-fuchsia-500/[0.05]" />
      <div className="rarisimo-shape-a absolute bottom-[16%] left-[12%] w-12 h-12 sm:w-16 sm:h-16 rotate-12 border border-sky-400/20 bg-sky-400/[0.05] rounded-md" />
      <div className="rarisimo-shape-b absolute bottom-[22%] right-[14%] w-20 h-20 sm:w-28 sm:h-28 -rotate-12 border border-amber-300/20 bg-amber-300/[0.04] rounded-2xl" />
      <div className="rarisimo-shape-a absolute top-[52%] left-[4%] w-8 h-8 rotate-45 bg-purple-400/20 blur-[1px]" />
      <div className="rarisimo-shape-b absolute top-[46%] right-[5%] w-10 h-10 rotate-45 border border-pink-400/30" />

      {/* Crisp neon star dust specks */}
      <div className="absolute top-[14%] left-[28%] w-1.5 h-1.5 rounded-full bg-violet-300/70 shadow-[0_0_8px_#a78bfa]" />
      <div className="absolute top-[30%] right-[24%] w-1.5 h-1.5 rounded-full bg-fuchsia-300/70 shadow-[0_0_8px_#e879f9]" />
      <div className="absolute bottom-[28%] left-[32%] w-1 h-1 rounded-full bg-amber-200/80 shadow-[0_0_8px_#fcd34d]" />
      <div className="absolute top-[70%] right-[30%] w-1.5 h-1.5 rounded-full bg-sky-300/70 shadow-[0_0_8px_#38bdf8]" />
    </div>
  );
};
