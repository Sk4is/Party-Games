import React, { useState } from 'react';
import { ArrowLeft, Plus, LogIn, HelpCircle, Sparkles, Orbit } from 'lucide-react';
import {
  RARISIMO_GAME_NAME,
  RARISIMO_TAGLINE,
  RARISIMO_TIERS,
  RARISIMO_TIER_ORDER,
} from '../../types/rarisimo';

interface RarisimoEntryViewProps {
  playerName: string;
  onChangeName: (name: string) => void;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onBackToMenu: () => void;
  onOpenInfo: () => void;
  busy: boolean;
  error: string | null;
  initialCode?: string;
}

export const RarisimoEntryView: React.FC<RarisimoEntryViewProps> = ({
  playerName,
  onChangeName,
  onCreateRoom,
  onJoinRoom,
  onBackToMenu,
  onOpenInfo,
  busy,
  error,
  initialCode = '',
}) => {
  const [joinCode, setJoinCode] = useState(initialCode.toUpperCase());
  const [mode, setMode] = useState<'create' | 'join'>(initialCode ? 'join' : 'create');

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom(playerName.trim() || 'Anfitrión');
  };

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(joinCode, playerName.trim() || 'Jugador');
  };

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col">
      {/* Top navigation */}
      <header className="flex items-center justify-between gap-2 px-3.5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-3 max-w-5xl mx-auto w-full">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-violet-100 text-sm font-semibold transition cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" /> Menú
        </button>

        <button
          type="button"
          onClick={onOpenInfo}
          className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-indigo-500/18 hover:bg-indigo-500/28 border border-violet-300/30 text-violet-100 text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0"
        >
          <HelpCircle className="w-4 h-4 text-cyan-300 shrink-0" />
          <span>Reglas y rareza</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-3.5 sm:px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-2 max-w-4xl mx-auto w-full">
        {/* Hero brand */}
        <div className="text-center mb-5 sm:mb-6 w-full">
          <p className="inline-flex items-center gap-2 text-cyan-200/85 text-[11px] sm:text-xs font-bold tracking-[0.16em] sm:tracking-[0.2em] uppercase mb-2.5 sm:mb-3">
            <Orbit className="w-3.5 h-3.5 text-amber-300 shrink-0" /> Carrera cósmica · 1–10 jugadores
          </p>
          <h1 className="font-display text-[clamp(2.35rem,12.5vw,3.5rem)] sm:text-7xl leading-none tracking-wider bg-gradient-to-r from-white via-cyan-100 to-violet-300 bg-clip-text text-transparent drop-shadow-[0_0_32px_rgba(129,140,248,0.55)]">
            {RARISIMO_GAME_NAME}
          </h1>
          <p className="mt-2 text-sm sm:text-xl text-violet-100/85 font-medium text-balance">
            {RARISIMO_TAGLINE}
          </p>
        </div>

        {/* Clean rarity legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mb-6 max-w-2xl text-[10px] sm:text-xs font-black tracking-wide tabular-nums">
          {RARISIMO_TIER_ORDER.map((id) => {
            const t = RARISIMO_TIERS[id];
            return (
              <span key={id} style={{ color: t.color }} className="opacity-95">
                {t.label} +{t.points}m
              </span>
            );
          })}
        </div>

        {/* Entry Card */}
        <div className="w-full max-w-lg rounded-3xl border border-violet-300/25 bg-[#090b24]/82 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.68),0_0_45px_rgba(99,102,241,0.2)] p-4 sm:p-7 space-y-4 sm:space-y-5">
          {/* Player identity */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-violet-200/80">
              Tu nombre
            </label>
            <input
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Escribe tu apodo..."
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#050718] border border-violet-300/25 focus:border-cyan-300 focus:outline-none text-white placeholder:text-violet-300/40 font-semibold text-base"
            />
            <p className="text-[11px] text-violet-200/65">
              Se te asignará un cometa automáticamente. Podrás personalizarlo después dentro del lobby.
            </p>
          </div>

          {/* Mode tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/10">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'create'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/35'
                  : 'text-violet-200/75 hover:text-white'
              }`}
            >
              <Plus className="w-4 h-4" /> Crear sala
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'join'
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/35'
                  : 'text-violet-200/75 hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" /> Unirse
            </button>
          </div>

          {error && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-sm text-rose-200 font-medium">
              {error}
            </div>
          )}

          {mode === 'create' ? (
            <form onSubmit={handleSubmitCreate} className="space-y-3">
              <p className="text-xs text-violet-200/75 leading-relaxed">
                Lanza una carrera en solitario o comparte el código con hasta 9 pilotos más hacia el planeta destino.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 hover:brightness-110 disabled:opacity-50 text-white font-extrabold text-base tracking-wide shadow-[0_10px_30px_rgba(99,102,241,0.45)] flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                {busy ? 'Creando sala...' : 'Crear sala ahora'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmitJoin} className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-violet-200/80 mb-1.5">
                  Código de sala
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="EJ: K7M2P"
                  className="w-full min-h-[52px] px-4 rounded-2xl bg-[#050718] border border-cyan-300/30 focus:border-cyan-300 focus:outline-none text-white placeholder:text-violet-300/35 font-mono text-2xl font-black tracking-[0.28em] text-center uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={busy || joinCode.length < 4}
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white font-extrabold text-base tracking-wide shadow-[0_10px_30px_rgba(168,85,247,0.4)] flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <LogIn className="w-5 h-5" />
                {busy ? 'Entrando...' : 'Entrar a la sala'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
