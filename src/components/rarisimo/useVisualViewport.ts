import { useEffect, useRef, useState } from 'react';

export interface VisualViewportState {
  width: number;
  height: number;
  offsetTop: number;
  offsetLeft: number;
  layoutHeight: number;
  isMobile: boolean;
  isKeyboardOpen: boolean;
  isLandscape: boolean;
  isCompactHeight: boolean;
}

interface NavigatorWithVirtualKeyboard extends Navigator {
  virtualKeyboard?: {
    boundingRect?: DOMRectReadOnly;
    overlaysContent?: boolean;
    addEventListener?: (type: string, listener: EventListener) => void;
    removeEventListener?: (type: string, listener: EventListener) => void;
  };
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
  }
  if (tag === 'TEXTAREA') return true;
  return (el as HTMLElement).isContentEditable === true;
}

function readViewportRaw() {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      offsetTop: 0,
      offsetLeft: 0,
      innerWidth: 1280,
      innerHeight: 720,
      coarsePointer: false,
      vkHeight: 0,
    };
  }
  const vv = window.visualViewport;
  const nav = navigator as NavigatorWithVirtualKeyboard;
  const vkHeight = nav.virtualKeyboard?.overlaysContent
    ? Math.max(0, Math.round(nav.virtualKeyboard.boundingRect?.height ?? 0))
    : 0;
  const innerWidth = Math.round(window.innerWidth);
  const innerHeight = Math.round(window.innerHeight);
  const width = Math.round(vv?.width ?? innerWidth);
  const height = Math.round(vv?.height ?? innerHeight);
  const offsetTop = Math.max(0, Math.round(vv?.offsetTop ?? 0));
  const offsetLeft = Math.max(0, Math.round(vv?.offsetLeft ?? 0));
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  return { width, height, offsetTop, offsetLeft, innerWidth, innerHeight, coarsePointer, vkHeight };
}

/**
 * Tracks the true visible viewport using the Visual Viewport API (with safe
 * progressive fallback for virtualKeyboard / resize / orientationchange).
 * Batches updates with requestAnimationFrame to prevent layout thrash while
 * the mobile virtual keyboard animates open or closed.
 */
export function useVisualViewport(): VisualViewportState {
  const baselineRef = useRef<{ orientationKey: string; width: number; maxHeight: number }>({
    orientationKey: 'init',
    width: 0,
    maxHeight: 0,
  });

  const computeState = (): VisualViewportState => {
    const raw = readViewportRaw();
    const isLandscape = raw.width > raw.height;
    const orientationKey = isLandscape ? 'landscape' : 'portrait';
    const editableFocused =
      typeof document !== 'undefined' ? isEditableElement(document.activeElement) : false;

    // Track the largest observed viewport height per orientation bucket so
    // keyboard detection adapts to any device without hardcoded heights.
    const baseline = baselineRef.current;
    const widthChanged = Math.abs(raw.innerWidth - baseline.width) > 90;
    if (baseline.orientationKey !== orientationKey || widthChanged || baseline.maxHeight === 0) {
      baseline.orientationKey = orientationKey;
      baseline.width = raw.innerWidth;
      baseline.maxHeight = Math.max(raw.innerHeight, raw.height);
    } else if (!editableFocused) {
      // Allow baseline to grow (e.g. browser toolbar collapse) or gently reset
      // if window itself resized taller.
      if (raw.innerHeight > baseline.maxHeight) {
        baseline.maxHeight = raw.innerHeight;
      }
      if (raw.height > baseline.maxHeight) {
        baseline.maxHeight = raw.height;
      }
    }

    const effectiveHeight =
      raw.vkHeight > 0 ? Math.max(120, raw.height - raw.vkHeight) : raw.height;
    const shrinkPx = Math.max(0, baseline.maxHeight - effectiveHeight);

    const isMobile =
      raw.innerWidth < 640 || (raw.coarsePointer && Math.min(raw.innerWidth, raw.innerHeight) < 620);

    // Threshold distinguishes virtual keyboard from browser URL bar collapse
    // (~50-90px) while remaining responsive on small landscape phones.
    const strongShrinkThreshold = Math.max(115, baseline.maxHeight * 0.22);
    const focusedShrinkThreshold = Math.max(70, baseline.maxHeight * 0.14);
    const isKeyboardOpen =
      raw.vkHeight > 60 ||
      (isMobile &&
        (shrinkPx > strongShrinkThreshold || (editableFocused && shrinkPx > focusedShrinkThreshold)));

    return {
      width: raw.width,
      height: effectiveHeight,
      offsetTop: raw.offsetTop,
      offsetLeft: raw.offsetLeft,
      layoutHeight: baseline.maxHeight,
      isMobile,
      isKeyboardOpen,
      isLandscape,
      isCompactHeight: effectiveHeight < 520,
    };
  };

  const [state, setState] = useState<VisualViewportState>(() => computeState());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    let focusTimeoutId = 0;

    const commit = () => {
      rafId = 0;
      const next = computeState();
      setState((prev) => {
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.offsetTop === next.offsetTop &&
          prev.offsetLeft === next.offsetLeft &&
          prev.layoutHeight === next.layoutHeight &&
          prev.isMobile === next.isMobile &&
          prev.isKeyboardOpen === next.isKeyboardOpen &&
          prev.isLandscape === next.isLandscape &&
          prev.isCompactHeight === next.isCompactHeight
        ) {
          return prev;
        }
        return next;
      });
    };

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(commit);
    };

    const handleOrientation = () => {
      // Reset baseline after browser finishes rotating dimensions.
      baselineRef.current = { orientationKey: 'reset', width: 0, maxHeight: 0 };
      schedule();
      window.setTimeout(schedule, 180);
      window.setTimeout(schedule, 400);
    };

    const handleFocusChange = () => {
      schedule();
      window.clearTimeout(focusTimeoutId);
      focusTimeoutId = window.setTimeout(schedule, 220);
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', handleOrientation);
    document.addEventListener('focusin', handleFocusChange);
    document.addEventListener('focusout', handleFocusChange);

    const vk = (navigator as NavigatorWithVirtualKeyboard).virtualKeyboard;
    vk?.addEventListener?.('geometrychange', schedule);

    schedule();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(focusTimeoutId);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', handleOrientation);
      document.removeEventListener('focusin', handleFocusChange);
      document.removeEventListener('focusout', handleFocusChange);
      vk?.removeEventListener?.('geometrychange', schedule);
    };
  }, []);

  return state;
}
