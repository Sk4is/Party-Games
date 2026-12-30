import React, { useEffect, useRef } from 'react';

/**
 * HomeAnimatedBackground (optimized for mobile & desktop 60fps)
 *
 * Replaces 8 oversized full-screen CSS `filter: blur(95px..140px)` layers and
 * the always-on `requestAnimationFrame` CSS-variable loop with pre-feathered
 * radial gradients animated solely via GPU-composited `transform`/`opacity`.
 * Zero layout thrashing, zero idle RAF wakeups, pauses when tab is hidden.
 */
export const HomeAnimatedBackground: React.FC = () => {
  const pointerGlowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const el = pointerGlowRef.current;
    if (!el) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = 0;

    const step = () => {
      rafId = 0;
      if (document.hidden) return;
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      currentX += dx * 0.08;
      currentY += dy * 0.08;
      el.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      if (Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6) {
        rafId = requestAnimationFrame(step);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId && !document.hidden) {
        rafId = requestAnimationFrame(step);
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0"
      aria-hidden="true"
    >
      {/* Layer 1: Deep navy base */}
      <div className="absolute inset-0 bg-[#050713]" />

      {/* Layer 2: Pre-feathered GPU-friendly ambient color fields (no CSS blur filters!) */}
      <div
        className="absolute -top-44 -left-40 w-[56rem] h-[56rem] rounded-full animate-home-blob-amber"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 158, 11, 0.20) 0%, rgba(217, 119, 6, 0.09) 34%, transparent 66%)',
        }}
      />
      <div
        className="absolute -top-12 -right-44 w-[60rem] h-[60rem] rounded-full animate-home-blob-rose"
        style={{
          background:
            'radial-gradient(circle, rgba(244, 63, 94, 0.18) 0%, rgba(225, 29, 72, 0.08) 36%, transparent 66%)',
        }}
      />
      <div
        className="absolute -bottom-24 -left-40 w-[54rem] h-[54rem] rounded-full animate-home-blob-cyan"
        style={{
          background:
            'radial-gradient(circle, rgba(6, 182, 212, 0.17) 0%, rgba(14, 165, 233, 0.07) 36%, transparent 66%)',
        }}
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[68rem] h-[60rem] rounded-full animate-home-blob-violet"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(139, 92, 246, 0.17) 0%, rgba(99, 102, 241, 0.08) 36%, transparent 68%)',
        }}
      />
      <div
        className="hidden sm:block absolute -bottom-36 right-0 w-[52rem] h-[52rem] rounded-full animate-home-blob-orange"
        style={{
          background:
            'radial-gradient(circle, rgba(249, 115, 22, 0.16) 0%, rgba(234, 88, 12, 0.06) 38%, transparent 68%)',
        }}
      />

      {/* Layer 3: Soft diagonal aurora wash (no heavy blur filter) */}
      <div
        className="absolute inset-0 opacity-60 animate-home-aurora-stream"
        style={{
          background:
            'linear-gradient(122deg, transparent 14%, rgba(245, 158, 11, 0.07) 28%, rgba(244, 63, 94, 0.08) 44%, rgba(139, 92, 246, 0.10) 60%, rgba(6, 182, 212, 0.07) 74%, transparent 88%)',
        }}
      />

      {/* Layer 4: Desktop-only transform3d pointer ambient glow (stops RAF when idle) */}
      <div
        ref={pointerGlowRef}
        className="hidden md:block absolute top-0 left-0 w-[44rem] h-[44rem] rounded-full pointer-events-none opacity-45"
        style={{
          transform: 'translate3d(50vw, 35vh, 0) translate(-50%, -50%)',
          background:
            'radial-gradient(circle, rgba(251, 146, 60, 0.11) 0%, rgba(139, 92, 246, 0.06) 35%, transparent 66%)',
        }}
      />

      {/* Layer 5: Subtle tactile dot texture */}
      <div className="absolute inset-0 bg-subtle-dots opacity-15" />

      {/* Layer 6: Soft radial focus vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 50% 40%, transparent 35%, rgba(5, 7, 19, 0.55) 70%, rgba(3, 4, 11, 0.92) 100%)',
        }}
      />
    </div>
  );
};
