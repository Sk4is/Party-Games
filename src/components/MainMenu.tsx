import React, { useState, useEffect } from 'react';
import { Play, Sparkles, HelpCircle, ArrowRight, Monitor, Lock } from 'lucide-react';
import { SoundToggle } from './SoundToggle';
import { HowToPlayModal } from './HowToPlayModal';
import { HomeAnimatedBackground } from './HomeAnimatedBackground';
import { audio } from '../utils/audio';
import { isDesktopDevice } from '../utils/deviceDetection';

interface MainMenuProps {
  onSelectGame: (gameId: string) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({ onSelectGame }) => {
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [comingSoonToast, setComingSoonToast] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  const [pcOnlyToast, setPcOnlyToast] = useState<boolean>(false);

  useEffect(() => {
    setIsDesktop(isDesktopDevice());
  }, []);

  // Isolated dev-only diagnostic check for /assets/fonts/BLAZTER.ttf (never blocks or throws)
  useEffect(() => {
    try {
      const isDev = typeof import.meta !== 'undefined' && (import.meta as any).env?.DEV;
      if (!isDev || typeof window === 'undefined' || typeof fetch !== 'function') return;

      fetch('/assets/fonts/BLAZTER.ttf', { method: 'HEAD' })
        .then((res) => {
          const contentType = res.headers.get('content-type') || '';
          if (!res.ok || contentType.includes('text/html')) {
            console.warn(
              '[FAM2PLAY][Font] /assets/fonts/BLAZTER.ttf not found or returned HTML fallback — rendering FAM2PLAY with fallback display font.'
            );
          }
        })
        .catch((err) => {
          console.warn('[FAM2PLAY][Font] Could not verify /assets/fonts/BLAZTER.ttf:', err);
        });
    } catch {
      // Never propagate diagnostic errors
    }
  }, []);

  const handleSelectGame = (gameId: string) => {
    audio.playTurnChange();
    onSelectGame(gameId);
  };

  const handleKeyDown = (e: React.KeyboardEvent, gameId: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectGame(gameId);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between p-4 sm:p-8 md:p-12 overflow-hidden bg-[#050713]">
      {/* =========================================================================
          ATMOSPHERIC ANIMATED BACKGROUND (MULTI-LAYER DEPTH + LIVING AMBIENT BLOBS + AURORA)
          ========================================================================= */}
      <HomeAnimatedBackground />

      {/* =========================================================================
          TOP BAR: EDICIÓN AMIGOS Y FAMILIA BADGE + ACTIONS (CÓMO JUGAR & SONIDO)
          ========================================================================= */}
      <header className="relative z-10 flex items-center justify-between w-full max-w-6xl mx-auto pb-4 sm:pb-6">
        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.12)] backdrop-blur-md select-none">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> EDICIÓN AMIGOS Y FAMILIA
          </span>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            id="how-to-play-header-button"
            type="button"
            onClick={() => setShowHowToPlay(true)}
            className="group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full fam-card-surface hover:bg-slate-800/80 border border-white/10 hover:border-white/20 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold transition-all duration-200 shadow-md backdrop-blur-md cursor-pointer active:scale-95 select-none"
          >
            <HelpCircle className="w-4 h-4 text-amber-400 group-hover:rotate-12 transition-transform duration-200" />
            <span>Cómo jugar</span>
          </button>
          <SoundToggle />
        </div>
      </header>

      {/* =========================================================================
          HERO SECTION: FAM2PLAY BRAND WORDMARK & POLISHED SUBTITLE
          ========================================================================= */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-6xl mx-auto w-full py-3 sm:py-5 md:py-7">
        <div className="text-center mb-6 sm:mb-9 md:mb-11 max-w-4xl mx-auto px-2 overflow-visible">
          <h1 className="fam2play-wordmark mb-1 sm:mb-2 select-none">
            FAM2PLAY
          </h1>
          <p className="text-base sm:text-xl text-slate-300/90 font-medium max-w-2xl mx-auto leading-relaxed animate-hero-sub">
            Juegos multijugador rápidos, competitivos y ligeramente caóticos para jugar con amigos.
          </p>
        </div>

        {/* Coming soon toast notification */}
        {comingSoonToast && (
          <div className="fixed top-20 z-50 animate-bounce px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-black shadow-2xl border border-amber-300 flex items-center gap-2">
            <span>⏳</span>
            <span>¡{comingSoonToast} estará disponible muy pronto! Juega a La Bomba mientras tanto.</span>
          </div>
        )}

        {/* PC only toast notification */}
        {pcOnlyToast && (
          <div className="fixed top-20 z-50 animate-bounce px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-black shadow-2xl border border-amber-300 flex items-center gap-2">
            <span>🖥️</span>
            <span>Dark Protocol requiere un PC con teclado y ratón.</span>
          </div>
        )}

        {/* =========================================================================
            GAME GRID: STRICT 3-COLUMN DESKTOP (3 PER ROW) WITH UNIFIED TRANSLUCENT SURFACES
            ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 w-full max-w-6xl mx-auto items-stretch">
          {/* CARD 1: LA BOMBA */}
          <div
            id="card-la-bomba"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('la-bomba')}
            onKeyDown={(e) => handleKeyDown(e, 'la-bomba')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#FFB000]/30 hover:border-[#FFB000] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(255,176,0,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,176,0,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#FFB000] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#FFB000] to-[#FF8A00] flex items-center justify-center text-3xl shadow-lg shadow-[#FFB000]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  💣
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FFB000] transition-colors duration-200">
                LA BOMBA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Piensa rápido antes de que explote.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">2–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Multijugador Online</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300/90 font-bold">Alta tensión</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#FFB000] group-hover:text-[#ffc338] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#FFB000] group-hover:bg-[#FF8A00] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#FFB000]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 2: LA PEOR RESPUESTA */}
          <div
            id="card-la-peor-respuesta"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('la-peor-respuesta')}
            onKeyDown={(e) => handleKeyDown(e, 'la-peor-respuesta')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#FF3B4F]/30 hover:border-[#FF3B4F] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(255,59,79,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.04s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,59,79,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#FF3B4F] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#FF3B4F] to-[#E6293D] flex items-center justify-center text-3xl shadow-lg shadow-[#FF3B4F]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  💀
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FF3B4F] transition-colors duration-200">
                LA PEOR RESPUESTA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Cuanto peor, mejor.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">3–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Multijugador Online</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300/90 font-bold">Votación simultánea</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#FF3B4F] group-hover:text-[#ff5c6d] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#FF3B4F] group-hover:bg-[#E6293D] text-white flex items-center justify-center font-black shadow-md shadow-[#FF3B4F]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 3: LIENZO LOCO */}
          <div
            id="card-pinturillo"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('pinturillo')}
            onKeyDown={(e) => handleKeyDown(e, 'pinturillo')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#00BCEB]/30 hover:border-[#00BCEB] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(0,188,235,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.08s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,188,235,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#00BCEB] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#00BCEB] to-[#009ED0] flex items-center justify-center text-3xl shadow-lg shadow-[#00BCEB]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🎨
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#00BCEB] transition-colors duration-200">
                LIENZO LOCO
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Dibuja, adivina y compite en tiempo real.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">2–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Multijugador Online</span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300/90 font-bold">Lienzo en vivo</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#00BCEB] group-hover:text-[#38d4fc] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#00BCEB] group-hover:bg-[#009ED0] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#00BCEB]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 4: PALABRA SECRETA */}
          <div
            id="card-palabra-secreta"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('palabra-secreta')}
            onKeyDown={(e) => handleKeyDown(e, 'palabra-secreta')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#10B981]/30 hover:border-[#10B981] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(16,185,129,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.12s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#10B981] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center text-3xl shadow-lg shadow-[#10B981]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  🗣️
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#10B981] transition-colors duration-200">
                PALABRA SECRETA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;3 modos de juego: Clásico, Contraseña y Emoji Misterioso.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">4–16 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Por Equipos</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">3 Modos de Juego</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#10B981] group-hover:text-[#34d399] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#10B981] group-hover:bg-[#059669] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#10B981]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 5: CÓDIGO ROJO */}
          <div
            id="card-codigo-rojo"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('codigo-rojo')}
            onKeyDown={(e) => handleKeyDown(e, 'codigo-rojo')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#FF3B30]/30 hover:border-[#FF3B30] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(255,59,48,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.16s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,59,48,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#FF3B30] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#FF3B30] to-[#991B1B] flex items-center justify-center text-3xl shadow-lg shadow-[#FF3B30]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🚨
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FF453A] transition-colors duration-200">
                CÓDIGO ROJO
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Describe la máquina. Sigue el manual. Que no cunda el pánico.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">2–6 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 font-bold">Cooperativo</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Comunicación</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#FF453A] group-hover:text-[#ff6b62] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#FF3B30] group-hover:bg-[#DC2626] text-white flex items-center justify-center font-black shadow-md shadow-[#FF3B30]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 6: COARTADA */}
          <div
            id="card-coartada"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('coartada')}
            onKeyDown={(e) => handleKeyDown(e, 'coartada')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#f59e0b]/30 hover:border-[#f59e0b] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(245,158,11,0.28)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.2s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.12),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#f59e0b] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#b45309] to-[#78350f] border border-[#f59e0b]/40 flex items-center justify-center text-3xl shadow-lg shadow-[#d97706]/20 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  🕵️
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#f59e0b] transition-colors duration-200">
                COARTADA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Uno es el detective, el otro el sospechoso. Interrogatorio, coartadas y una verdad oculta bajo la lluvia.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-amber-300 font-bold">2 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200">Deducción 1v1</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Interrogatorio</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#f59e0b] group-hover:text-[#fbbf24] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#f59e0b] group-hover:bg-[#d97706] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#d97706]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 7: ENTRE TOPOS */}
          <div
            id="card-entre-topos"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('entre-topos')}
            onKeyDown={(e) => handleKeyDown(e, 'entre-topos')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#EAB308]/40 hover:border-[#EAB308] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(234,179,8,0.3)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.24s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(234,179,8,0.14),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#EAB308] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#EAB308] to-[#CA8A04] flex items-center justify-center text-3xl shadow-lg shadow-[#EAB308]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🐾
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FACC15] transition-colors duration-200">
                ENTRE TOPOS
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;16 palabras. Una está marcada con rotulador. Todos la saben excepto el topo... ¡Encuéntralo!&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">3–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Deducción Social</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Pizarra de Pistas</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#EAB308] group-hover:text-[#fde047] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#EAB308] group-hover:bg-[#CA8A04] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#EAB308]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 8: LA CANTINA DEL FAROL */}
          <div
            id="card-la-cantina-del-farol"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('la_cantina_del_farol')}
            onKeyDown={(e) => handleKeyDown(e, 'la_cantina_del_farol')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#D97706]/40 hover:border-[#F59E0B] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(245,158,11,0.3)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.28s' }}
          >
            {/* Unified top inner sheen and game-specific radial spotlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.14),transparent_65%)] pointer-events-none opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-15 bg-[#D97706] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#F59E0B] via-[#D97706] to-[#9A3412] border border-[#FBBF24]/35 flex items-center justify-center text-3xl shadow-lg shadow-[#D97706]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  🏮
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FBBF24] transition-colors duration-200">
                LA CANTINA DEL FAROL
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Miente, acusa y juega tus cartas con sangre fría. En esta cantina, una mala decisión puede acabar en disparo.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">2–4 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300">Engaño</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-950/50 border border-rose-500/30 text-rose-300/90 font-bold">Supervivencia</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#F59E0B] group-hover:text-[#FBBF24] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#F59E0B] group-hover:bg-[#D97706] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#D97706]/25 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 9: FORTUNARIUM */}
          <div
            id="card-fortunarium"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('fortunarium')}
            onKeyDown={(e) => handleKeyDown(e, 'fortunarium')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#FF2A6D]/45 hover:border-[#FF2A6D] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(255,42,109,0.38)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.32s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FF2A6D]/45 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,42,109,0.18),transparent_65%)] pointer-events-none opacity-75 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#FF2A6D] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#FF2A6D] via-[#D91B5B] to-[#590925] border border-[#FF7AA2]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#FF2A6D]/35 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🎰
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FF2A6D] transition-colors duration-200">
                FORTUNARIUM
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Una misma tragaperras para todo el grupo. Superad la cuota, mejorad la máquina y comparad quién amasa o arruina la fortuna.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#FF2A6D]/15 border border-[#FF2A6D]/40 text-[#FF7AA2] font-bold">1–4 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">Cooperativo</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">Tragaperras Cyberpunk</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#FF2A6D] group-hover:text-[#FF7AA2] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la sala <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#FF2A6D] group-hover:bg-[#E01E5A] text-white flex items-center justify-center font-black shadow-md shadow-[#FF2A6D]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 10: LA CRIPTA */}
          <div
            id="card-la-cripta"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('la-cripta')}
            onKeyDown={(e) => handleKeyDown(e, 'la-cripta')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#E7A54A]/45 hover:border-[#E7A54A] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(231,165,74,0.34)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.36s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E7A54A]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(231,165,74,0.16),rgba(118,86,168,0.12)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#E7A54A] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#282039] via-[#19111D] to-[#0B0A0E] border border-[#E7A54A]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#E7A54A]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  🕯️
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#E7A54A] transition-colors duration-200">
                LA CRIPTA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Seis clases, veinte mazmorras y tres puertas ante ti o tu grupo. Alza la antorcha y elige qué umbral cruzar.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#E7A54A]/15 border border-[#E7A54A]/40 text-[#D8C6A0] font-bold">1–4 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-[#7656A8]/20 border border-[#7656A8]/40 text-purple-200">Cooperativo</span>
                <span className="px-2.5 py-1 rounded-lg bg-[#8F263D]/25 border border-[#8F263D]/45 text-rose-200 font-bold">Mazmorras Procedurales</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#E7A54A] group-hover:text-[#D8C6A0] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la cripta <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#E7A54A] group-hover:bg-[#D8C6A0] text-[#0B0A0E] flex items-center justify-center font-black shadow-md shadow-[#E7A54A]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 11: DARK PROTOCOL */}
          <div
            id="card-dark-protocol"
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!isDesktop) {
                setPcOnlyToast(true);
                setTimeout(() => setPcOnlyToast(false), 4000);
                return;
              }
              handleSelectGame('dark-protocol');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isDesktop) {
                  setPcOnlyToast(true);
                  setTimeout(() => setPcOnlyToast(false), 4000);
                  return;
                }
                handleSelectGame('dark-protocol');
              }
            }}
            className={`group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#A855F7]/45 hover:border-[#A855F7] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(168,85,247,0.36)] transition-all duration-300 transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal ${
              !isDesktop ? 'opacity-85 cursor-not-allowed' : 'cursor-pointer'
            }`}
            style={{ animationDelay: '0.40s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#A855F7]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.18),rgba(15,23,42,0.12)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#A855F7] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#3b0764] via-[#1e1b4b] to-[#030712] border border-[#A855F7]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#A855F7]/25 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  👁️
                </div>
                {isDesktop ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                    ONLINE
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-amber-500/40 text-amber-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                    EXCLUSIVO PARA PC
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#A855F7] transition-colors duration-200">
                DARK PROTOCOL
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Dos supervivientes, un Ente en la red y una instalación en sombras. Restablece la energía, evita las cámaras o muere en el intento.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#A855F7]/15 border border-[#A855F7]/40 text-purple-300 font-bold">2 vs 1 Asimétrico</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">Terror 2D</span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">Modo Prueba 1 Jugador</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              {isDesktop ? (
                <>
                  <span className="text-sm font-bold text-[#A855F7] group-hover:text-purple-300 group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                    Entrar a la instalación <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </span>
                  <div className="w-10 h-10 rounded-full bg-[#A855F7] group-hover:bg-[#9333EA] text-white flex items-center justify-center font-black shadow-md shadow-[#A855F7]/35 group-hover:scale-110 transition-all duration-300">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-amber-300/90 font-medium">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Dark Protocol requiere un PC con teclado y ratón.</span>
                </div>
              )}
            </div>
          </div>

          {/* CARD 12: ¿CUÁNTO TE ATREVES? */}
          <div
            id="card-cuanto-te-atreves"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('cuanto-te-atreves')}
            onKeyDown={(e) => handleKeyDown(e, 'cuanto-te-atreves')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#F97316]/45 hover:border-[#F97316] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(249,115,22,0.36)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.44s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F97316]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.18),rgba(234,179,8,0.12)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#F97316] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#F97316] via-[#EA580C] to-[#C2410C] border border-[#FDBA74]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#F97316]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🔥
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#F97316] transition-colors duration-200">
                ¿CUÁNTO TE ATREVES?
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Retos contrarreloj en directo, apuestas de valor y desafíos al límite. ¿Te atreves a superar la prueba ante el grupo?&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#F97316]/15 border border-[#F97316]/40 text-[#FDBA74] font-bold">3–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">Show Arcade</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">Retos Contrarreloj</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#F97316] group-hover:text-[#FDBA74] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar al show <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#F97316] group-hover:bg-[#EA580C] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#F97316]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 13: UNO SOBRA */}
          <div
            id="card-uno-sobra"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('uno-sobra')}
            onKeyDown={(e) => handleKeyDown(e, 'uno-sobra')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#8B5CF6]/45 hover:border-[#8B5CF6] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(139,92,246,0.36)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.48s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#8B5CF6]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(139,92,246,0.18),rgba(6,182,212,0.12)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#8B5CF6] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#8B5CF6] via-[#6366F1] to-[#06B6D4] border border-[#C4B5FD]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#8B5CF6]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-2 transition-all duration-300">
                  👥
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#A78BFA] transition-colors duration-200">
                UNO SOBRA
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Un escenario crítico con plazas limitadas. Debatid, argumentad quién es imprescindible y votad en secreto quién debe abandonar.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 text-[#C4B5FD] font-bold">3–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">Deducción Social</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">Eliminación Directa</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#A78BFA] group-hover:text-white group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la evacuación <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#8B5CF6] group-hover:bg-[#7C3AED] text-white flex items-center justify-center font-black shadow-md shadow-[#8B5CF6]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 14: EL PRECIO JUSTO */}
          <div
            id="card-el-precio-justo"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('el-precio-justo')}
            onKeyDown={(e) => handleKeyDown(e, 'el-precio-justo')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#10B981]/45 hover:border-[#10B981] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(16,185,129,0.36)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.52s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),rgba(245,158,11,0.12)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#10B981] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#059669] via-[#10B981] to-[#D97706] border border-[#6EE7B7]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#10B981]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  💰
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#34D399] transition-colors duration-200">
                EL PRECIO JUSTO
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Cada jugador guarda un importe secreto en su libreta. Investigad con preguntas sutiles y estimad las fortunas sin revelar la vuestra.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#6EE7B7] font-bold">3–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">Deducción Elegante</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">Fortunas Secretas</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#10B981] group-hover:text-[#6EE7B7] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a la mesa <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#10B981] group-hover:bg-[#059669] text-white flex items-center justify-center font-black shadow-md shadow-[#10B981]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 15: ADIVINA COMO PUEDAS */}
          <div
            id="card-adivina-como-puedas"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('adivina-como-puedas')}
            onKeyDown={(e) => handleKeyDown(e, 'adivina-como-puedas')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#F59E0B]/45 hover:border-[#F59E0B] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(245,158,11,0.36)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.56s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F59E0B]/50 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.18),rgba(139,92,246,0.14)_45%,transparent_70%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#F59E0B] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#F59E0B] via-[#F97316] to-[#E11D48] border border-[#FCD34D]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#F59E0B]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🎭
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  ONLINE
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FBBF24] transition-colors duration-200">
                ADIVINA COMO PUEDAS
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Describe, haz mímica o imita sonidos por equipos antes de que suene la bocina. Juega en un solo móvil o cada uno en el suyo.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FCD34D] font-bold">2–8 Equipos</span>
                <span className="px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/35 text-violet-200">Mímica y Sonidos</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 font-bold">1 o Varios Dispositivos</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#F59E0B] group-hover:text-[#FCD34D] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#F59E0B] group-hover:bg-[#D97706] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#F59E0B]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 16: LA RESPUESTA POPULAR */}
          <div
            id="card-top-5-imposible"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('top-5-imposible')}
            onKeyDown={(e) => handleKeyDown(e, 'top-5-imposible')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#06B6D4]/45 hover:border-[#22D3EE] shadow-xl hover:shadow-[0_16px_45px_-10px_rgba(6,182,212,0.38)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.6s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#22D3EE]/60 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(6,182,212,0.2),rgba(234,179,8,0.12)_48%,transparent_72%)] pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full pointer-events-none opacity-0 group-hover:opacity-20 bg-[#22D3EE] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#0284C7] to-[#EAB308] border border-[#67E8F9]/50 flex items-center justify-center text-3xl shadow-lg shadow-[#06B6D4]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-2 transition-all duration-300">
                  🏆
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-status-breathe" />
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#67E8F9] transition-colors duration-200">
                LA RESPUESTA POPULAR
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Encuentra la respuesta más popular que nadie más elija. Si dos jugadores coinciden, ambos se llevan cero puntos.&rdquo;
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 text-[#67E8F9] font-bold">2–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200">Individual o Equipos</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 font-bold">1 o Varios Dispositivos</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#22D3EE] group-hover:text-[#67E8F9] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#06B6D4] group-hover:bg-[#0891B2] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#06B6D4]/35 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 17: RARÍSIMO */}
          <div
            id="card-rarisimo"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('rarisimo')}
            onKeyDown={(e) => handleKeyDown(e, 'rarisimo')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#A855F7]/50 hover:border-[#C084FC] shadow-xl hover:shadow-[0_16px_48px_-10px_rgba(168,85,247,0.48)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.64s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C084FC]/70 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.26),rgba(232,121,249,0.12)_48%,transparent_74%)] pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full pointer-events-none opacity-0 group-hover:opacity-25 bg-[#A855F7] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#EC4899] border border-[#E9D5FF]/55 flex items-center justify-center text-3xl shadow-lg shadow-[#9333EA]/40 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-3 transition-all duration-300">
                  💎
                </div>
                <span className="px-2.5 py-1 rounded-full bg-violet-950/80 border border-fuchsia-400/45 text-fuchsia-200 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-status-breathe" />
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#D8B4FE] transition-colors duration-200">
                RARÍSIMO
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;Piensa diferente. Gana a todos.&rdquo; Encuentra respuestas válidas cada vez más raras y caza los 100 puntos.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#A855F7]/20 border border-[#C084FC]/45 text-[#E9D5FF] font-bold">1–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200">12 Categorías</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 font-bold">Rareza hasta 100 pts</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#C084FC] group-hover:text-[#E9D5FF] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#A855F7] group-hover:bg-[#9333EA] text-white flex items-center justify-center font-black shadow-md shadow-[#9333EA]/45 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 18: HIT O MISS */}
          <div
            id="card-hit-o-miss"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('hit-o-miss')}
            onKeyDown={(e) => handleKeyDown(e, 'hit-o-miss')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#22D3EE]/50 hover:border-[#A855F7] shadow-xl hover:shadow-[0_16px_48px_-10px_rgba(34,211,238,0.42)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.68s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#22D3EE]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.22),rgba(139,92,246,0.18)_50%,transparent_75%)] pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full pointer-events-none opacity-0 group-hover:opacity-25 bg-[#22D3EE] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#4F46E5] to-[#9333EA] border border-[#67E8F9]/55 flex items-center justify-center text-3xl shadow-lg shadow-[#22D3EE]/35 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-3 transition-all duration-300">
                  🎧
                </div>
                <span className="px-2.5 py-1 rounded-full bg-cyan-950/80 border border-cyan-400/45 text-cyan-200 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-cyan-300 animate-status-breathe" />
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#67E8F9] transition-colors duration-200">
                HIT O MISS
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                &ldquo;¿Reconoces la canción?&rdquo; Escucha 10 segundos y acierta el artista, el título o ambos de 1980 a 2026.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[#A5F3FC] font-bold">1–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/35 text-violet-200">1980–2026</span>
                <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 font-bold">Individual o Equipos</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#22D3EE] group-hover:text-[#A5F3FC] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#22D3EE] group-hover:bg-[#06B6D4] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#22D3EE]/40 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 19: ALTO EL LÁPIZ */}
          <div
            id="card-alto-el-lapiz"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('alto-el-lapiz')}
            onKeyDown={(e) => handleKeyDown(e, 'alto-el-lapiz')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#F59E0B]/55 hover:border-[#FDE68A] shadow-xl hover:shadow-[0_16px_48px_-10px_rgba(245,158,11,0.40)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.72s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FBBF24]/80 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.20),rgba(217,119,6,0.12)_50%,transparent_75%)] pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full pointer-events-none opacity-0 group-hover:opacity-25 bg-[#F59E0B] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#FEF3C7] via-[#F59E0B] to-[#B45309] border border-[#FDE68A]/70 flex items-center justify-center text-3xl shadow-lg shadow-[#F59E0B]/30 group-hover:scale-105 group-hover:-translate-y-1 group-hover:-rotate-3 transition-all duration-300">
                  ✏️
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-950/85 border border-amber-400/50 text-amber-200 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-amber-300 animate-status-breathe" />
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#FDE68A] transition-colors duration-200">
                ALTO EL LÁPIZ
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                El clásico juego de papel y boli en mesa. 10 categorías, una letra y el primero en pulsar ¡Alto el lápiz! frena la ronda.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FDE68A] font-bold">2–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">Sin temporizador</span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">60 Categorías</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#FBBF24] group-hover:text-[#FDE68A] group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-[#F59E0B] group-hover:bg-[#D97706] text-slate-950 flex items-center justify-center font-black shadow-md shadow-[#F59E0B]/40 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 20: TRIVIAL BATTLE */}
          <div
            id="card-trivial-battle"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('trivial-battle')}
            onKeyDown={(e) => handleKeyDown(e, 'trivial-battle')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#A855F7]/55 hover:border-[#67E8F9] shadow-xl hover:shadow-[0_16px_48px_-10px_rgba(168,85,247,0.45)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.76s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#22D3EE]/80 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.24),rgba(34,211,238,0.12)_52%,transparent_76%)] pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full pointer-events-none opacity-0 group-hover:opacity-25 bg-[#EC4899] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#22D3EE] via-[#A855F7] to-[#EC4899] border border-[#C4B5FD]/70 flex items-center justify-center text-3xl shadow-lg shadow-[#A855F7]/35 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-3 transition-all duration-300">
                  ⚡
                </div>
                <span className="px-2.5 py-1 rounded-full bg-violet-950/85 border border-cyan-400/50 text-cyan-200 text-xs font-bold tracking-wide flex items-center gap-1.5 shadow-sm backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-cyan-300 animate-status-breathe" />
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#67E8F9] transition-colors duration-200">
                TRIVIAL BATTLE
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                Cuatro respuestas, un mismo reloj y duelo de rapidez. Más de 1.500 preguntas en 13 categorías con revelación en vivo.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#A855F7]/15 border border-[#A855F7]/40 text-[#E9D5FF] font-bold">1–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">13 Categorías</span>
                <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 font-bold">1.560 Preguntas</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#67E8F9] group-hover:text-white group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] group-hover:brightness-110 text-white flex items-center justify-center font-black shadow-md shadow-[#A855F7]/40 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>

          {/* CARD 21: ¿QUÉ DIRÍAS? */}
          <div
            id="card-que-dirias"
            role="button"
            tabIndex={0}
            onClick={() => handleSelectGame('que-dirias')}
            onKeyDown={(e) => handleKeyDown(e, 'que-dirias')}
            className="group relative flex flex-col justify-between p-6 sm:p-7 rounded-3xl fam-card-surface border border-[#9333EA]/60 hover:border-[#C4B5FD] shadow-xl hover:shadow-[0_16px_48px_-10px_rgba(147,51,234,0.48)] transition-all duration-300 cursor-pointer transform hover:-translate-y-2 hover:scale-[1.012] active:scale-[0.98] overflow-hidden animate-card-reveal"
            style={{ animationDelay: '0.8s' }}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#A855F7]/85 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(147,51,234,0.28),rgba(79,70,229,0.16)_52%,transparent_76%)] pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full pointer-events-none opacity-0 group-hover:opacity-25 bg-[#A855F7] blur-2xl transition-opacity duration-500" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-5">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] border border-[#DDD6FE]/70 flex items-center justify-center text-3xl shadow-lg shadow-[#9333EA]/40 group-hover:scale-105 group-hover:-translate-y-1 group-hover:rotate-3 transition-all duration-300">
                  ⚖️
                </div>
                <span className="px-2.5 py-1 rounded-md bg-violet-950/90 border border-violet-400/50 text-violet-200 text-xs font-bold tracking-wide shadow-sm backdrop-blur-sm">
                  NUEVO
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-wide mb-2 group-hover:text-[#DDD6FE] transition-colors duration-200">
                ¿QUÉ DIRÍAS?
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base font-normal leading-snug">
                SÍ o NO. MAYOR o MENOR. Duelo rápido de dos botones gigantes con explicaciones al instante para jugar solo o en grupo.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-[#9333EA]/18 border border-[#A855F7]/40 text-[#EDE9FE] font-bold">1–10 Jugadores</span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/18 border border-indigo-400/35 text-indigo-200">15 Categorías</span>
                <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/18 border border-fuchsia-400/35 text-fuchsia-200 font-bold tabular-nums">2.044 Preguntas</span>
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-[#C4B5FD] group-hover:text-white group-hover:translate-x-1.5 transition-all duration-200 flex items-center gap-1.5">
                Entrar a jugar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] group-hover:brightness-110 text-white flex items-center justify-center font-black shadow-md shadow-[#9333EA]/45 group-hover:scale-110 transition-all duration-300">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* =========================================================================
          FOOTER BAR
          ========================================================================= */}
      <footer className="relative z-10 text-center text-xs py-4 max-w-6xl mx-auto w-full select-none text-slate-400/80 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
        <span>FAM2PLAY &bull; Diseñado para jugar con amigos y familia en directo &bull; 100% en castellano</span>
        <span className="hidden sm:inline text-slate-600">&bull;</span>
        <span className="inline-flex items-center gap-1 text-slate-400">
          Una creación de{' '}
          <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 drop-shadow-[0_0_10px_rgba(251,146,60,0.4)]">
            Sk4is
          </span>
        </span>
      </footer>

      {/* How to play modal */}
      <HowToPlayModal isOpen={showHowToPlay} onClose={() => setShowHowToPlay(false)} />
    </div>
  );
};
