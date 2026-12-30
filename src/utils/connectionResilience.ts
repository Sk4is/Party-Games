/**
 * Shared Mobile Presence & Reconnection Resilience Manager
 * Solves the mobile backgrounding / screen lock issue across all multiplayer games:
 * - La Bomba
 * - La Peor Respuesta
 * - Pinturillo
 * - Palabra Secreta
 *
 * When mobile browsers suspend (iOS Safari, Android Chrome), TCP sockets enter zombie states
 * where readyState appears OPEN in memory, but packets cannot be transmitted.
 * This manager listens for tab foregrounding, window focus, and network online events,
 * detects stale sockets, and forces immediate reconnection within the server grace period.
 */

import { safeCloseWebSocket } from './safeWebSocket';

export type GlobalConnectionBannerState = 'hidden' | 'reconnecting' | 'recovered';

type ConnectionBannerListener = (state: GlobalConnectionBannerState) => void;

const bannerListeners = new Set<ConnectionBannerListener>();
let currentBannerState: GlobalConnectionBannerState = 'hidden';
let recoveredClearTimer: ReturnType<typeof setTimeout> | null = null;

export function subscribeConnectionBanner(listener: ConnectionBannerListener): () => void {
  bannerListeners.add(listener);
  listener(currentBannerState);
  return () => {
    bannerListeners.delete(listener);
  };
}

export function reportConnectionStatus(status: 'connected' | 'reconnecting' | 'idle'): void {
  if (recoveredClearTimer) {
    clearTimeout(recoveredClearTimer);
    recoveredClearTimer = null;
  }

  let next: GlobalConnectionBannerState = 'hidden';
  if (status === 'reconnecting') {
    next = 'reconnecting';
  } else if (status === 'connected' && currentBannerState === 'reconnecting') {
    next = 'recovered';
    recoveredClearTimer = setTimeout(() => {
      currentBannerState = 'hidden';
      for (const listener of bannerListeners) listener('hidden');
      recoveredClearTimer = null;
    }, 2600);
  } else {
    next = 'hidden';
  }

  if (next !== currentBannerState) {
    currentBannerState = next;
    for (const listener of bannerListeners) listener(next);
  }
}

export interface ResilienceManagerOptions {
  getSocket: () => WebSocket | null;
  onReconnect: () => void;
  sendPing: () => void;
  getLastActivityTime: () => number;
  logTag?: string;
}

export function createConnectionResilience({
  getSocket,
  onReconnect,
  sendPing,
  getLastActivityTime,
  logTag = '[ConnectionResilience]',
}: ResilienceManagerOptions): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let lastHiddenTimestamp = 0;
  let watchdogTimeout: NodeJS.Timeout | null = null;

  const clearWatchdog = () => {
    if (watchdogTimeout) {
      clearTimeout(watchdogTimeout);
      watchdogTimeout = null;
    }
  };

  const handleForegroundWakeup = () => {
    clearWatchdog();

    const now = Date.now();
    const ws = getSocket();
    const elapsedSinceHidden = lastHiddenTimestamp > 0 ? now - lastHiddenTimestamp : 0;
    const elapsedSinceLastActivity = now - getLastActivityTime();

    // 0. If a connection attempt is already in flight (CONNECTING), allow it to finish
    if (ws && ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    // 1. If socket is closed or closing, reconnect immediately
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      onReconnect();
      return;
    }

    // 2. If app was suspended/backgrounded for > 5 seconds, mobile OS socket is frequently stale.
    // Force immediate silent reconnection inside the server grace period (10 min) and re-sync state.
    if (elapsedSinceHidden > 5000 || elapsedSinceLastActivity > 15000) {
      safeCloseWebSocket(ws, 'Background wakeup reset');
      onReconnect();
      return;
    }

    // 3. Otherwise, if socket appears open, send an immediate heartbeat ping and set a 2000ms watchdog
    if (ws.readyState === WebSocket.OPEN) {
      const pingSentAt = Date.now();
      try {
        sendPing();
      } catch {
        onReconnect();
        return;
      }

      watchdogTimeout = setTimeout(() => {
        const currentLastActivity = getLastActivityTime();
        if (currentLastActivity < pingSentAt) {
          safeCloseWebSocket(ws, 'Zombie socket detected');
          onReconnect();
        }
      }, 2000);
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      lastHiddenTimestamp = Date.now();
    } else if (document.visibilityState === 'visible') {
      handleForegroundWakeup();
      lastHiddenTimestamp = 0;
    }
  };

  const handleOnline = () => {
    console.log(`${logTag} Network came online.`);
    handleForegroundWakeup();
  };

  const handlePageShow = (e: PageTransitionEvent) => {
    console.log(`${logTag} pageshow event (persisted: ${e.persisted})`);
    handleForegroundWakeup();
  };

  const handleFocus = () => {
    if (document.visibilityState === 'visible') {
      handleForegroundWakeup();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleOnline);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('focus', handleFocus);

  return () => {
    clearWatchdog();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('focus', handleFocus);
  };
}
