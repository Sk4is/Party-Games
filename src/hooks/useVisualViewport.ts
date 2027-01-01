import { useEffect, useRef, useState } from 'react';

export interface VisualViewportState {
  viewportHeight: number;
  viewportOffsetTop: number;
  keyboardHeight: number;
  isKeyboardOpen: boolean;
  isCompactViewport: boolean;
}

const KEYBOARD_THRESHOLD_PX = 120;

/**
 * Tracks the browser's Visual Viewport to reliably detect mobile virtual keyboard
 * presence, exact visible height, and iOS Safari offsetTop shift without layout hacks.
 * Resets its baseline height cleanly when rotating between portrait and landscape.
 */
export function useVisualViewport(): VisualViewportState {
  const getInitial = (): VisualViewportState => {
    if (typeof window === 'undefined') {
      return {
        viewportHeight: 800,
        viewportOffsetTop: 0,
        keyboardHeight: 0,
        isKeyboardOpen: false,
        isCompactViewport: false,
      };
    }
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    return {
      viewportHeight: Math.round(h),
      viewportOffsetTop: vv ? Math.round(vv.offsetTop) : 0,
      keyboardHeight: 0,
      isKeyboardOpen: false,
      isCompactViewport: h <= 540,
    };
  };

  const [state, setState] = useState<VisualViewportState>(getInitial);
  const baselineHeightRef = useRef<number>(getInitial().viewportHeight);
  const lastWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 390
  );
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;

    const measure = () => {
      rafRef.current = null;
      const currentWidth = window.innerWidth;
      const currentHeight = vv ? vv.height : window.innerHeight;
      const offsetTop = vv ? vv.offsetTop : 0;

      // Orientation change or major width resize: reset baseline height
      if (Math.abs(currentWidth - lastWidthRef.current) > 80) {
        lastWidthRef.current = currentWidth;
        baselineHeightRef.current = Math.max(currentHeight, window.innerHeight);
      } else if (currentHeight > baselineHeightRef.current) {
        // Browser chrome collapsed or keyboard closed cleanly
        baselineHeightRef.current = currentHeight;
      }

      const rawDiff = baselineHeightRef.current - currentHeight;
      // Also account for browsers (e.g. Android Chrome with interactive-widget=resizes-content)
      // where innerHeight shrinks alongside visualViewport.height relative to screen height
      const screenRatioCollapsed =
        window.innerHeight < baselineHeightRef.current - KEYBOARD_THRESHOLD_PX;
      const keyboardHeight =
        rawDiff > KEYBOARD_THRESHOLD_PX || screenRatioCollapsed
          ? Math.max(0, Math.round(rawDiff))
          : 0;
      const isKeyboardOpen = keyboardHeight > KEYBOARD_THRESHOLD_PX;

      // Update CSS custom properties for any pure-CSS fallback positioning
      document.documentElement.style.setProperty('--bomba-vvh', `${Math.round(currentHeight)}px`);
      document.documentElement.style.setProperty('--bomba-vv-top', `${Math.round(offsetTop)}px`);

      setState((prev) => {
        const next: VisualViewportState = {
          viewportHeight: Math.round(currentHeight),
          viewportOffsetTop: Math.round(offsetTop),
          keyboardHeight,
          isKeyboardOpen,
          isCompactViewport: isKeyboardOpen || currentHeight <= 540,
        };
        if (
          prev.viewportHeight === next.viewportHeight &&
          prev.viewportOffsetTop === next.viewportOffsetTop &&
          prev.keyboardHeight === next.keyboardHeight &&
          prev.isKeyboardOpen === next.isKeyboardOpen &&
          prev.isCompactViewport === next.isCompactViewport
        ) {
          return prev;
        }
        return next;
      });
    };

    const scheduleMeasure = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('orientationchange', scheduleMeasure, { passive: true });
    if (vv) {
      vv.addEventListener('resize', scheduleMeasure, { passive: true });
      vv.addEventListener('scroll', scheduleMeasure, { passive: true });
    }

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', scheduleMeasure);
      if (vv) {
        vv.removeEventListener('resize', scheduleMeasure);
        vv.removeEventListener('scroll', scheduleMeasure);
      }
      document.documentElement.style.removeProperty('--bomba-vvh');
      document.documentElement.style.removeProperty('--bomba-vv-top');
    };
  }, []);

  return state;
}
