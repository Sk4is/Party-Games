import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import {
  subscribeConnectionBanner,
  type GlobalConnectionBannerState,
} from '../../utils/connectionResilience';

/**
 * Unobtrusive, non-blocking floating status banner shared across all multiplayer games.
 * Displays during automatic reconnection ("Reconectando a la partida...")
 * and briefly confirms recovery ("Conexión recuperada.").
 */
export const ConnectionStatusBanner: React.FC = () => {
  const [status, setStatus] = useState<GlobalConnectionBannerState>('hidden');

  useEffect(() => subscribeConnectionBanner(setStatus), []);

  if (status === 'hidden') return null;

  const isRecovered = status === 'recovered';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] pointer-events-none px-3 w-full max-w-xs sm:max-w-sm flex justify-center"
    >
      <div
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-semibold shadow-xl backdrop-blur-md transition-all duration-300 ${
          isRecovered
            ? 'bg-emerald-950/90 border-emerald-400/45 text-emerald-100'
            : 'bg-slate-900/92 border-amber-400/45 text-amber-100'
        }`}
      >
        {isRecovered ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Conexión recuperada.</span>
          </>
        ) : (
          <>
            <RefreshCw className="w-4 h-4 text-amber-300 animate-spin shrink-0" />
            <span>Reconectando a la partida...</span>
          </>
        )}
      </div>
    </div>
  );
};
