import React, { useState } from 'react';
import { ArrowLeft, Plus, LogIn, HelpCircle, Sparkles, Diamond } from 'lucide-react';
import {
  RARISIMO_AVATARS,
  RARISIMO_GAME_NAME,
  RARISIMO_TAGLINE,
  RARISIMO_TIERS,
  RARISIMO_TIER_ORDER,
} from '../../types/rarisimo';

interface RarisimoEntryViewProps {
  playerName: string;
  playerAvatar: string;
  onChangeName: (name: string) => void;
  onChangeAvatar: (avatar: string) => void;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (code: string, name: string, avatar: string) => void;
  onBackToMenu: () => void;
  onOpenInfo: () => void;
  busy: boolean;
  error: string | null;
  initialCode?: string;
}

export const RarisimoEntryView: React.FC<RarisimoEntryViewProps> = ({
  playerName,
  playerAvatar,
  onChangeName,
  onChangeAvatar,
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
    onCreateRoom(playerName.trim() || 'Anfitrión', playerAvatar);
  };

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(joinCode, playerName.trim() || 'Jugador', playerAvatar);
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Top navigation */}
      <header className="flex items-center justify-between px-4 sm:px-8 pt-5 pb-3 max-w-5xl mx-auto w-full">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-violet-100 text-sm font-semibold transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Menú
        </button>

        <button
          type="button"
          onClick={onOpenInfo}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-100 text-sm font-semibold transition cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-fuchsia-300" /> Reglas y rareza
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-10 pt-2 max-w-4xl mx-auto w-full">
        {/* Hero brand */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-violet-200 text-xs font-bold tracking-wider uppercase mb-4">
            <Diamond className="w-3.5 h-3.5 text-fuchsia-300" /> 1–10 jugadores · Solitario o grupo
          </div>
          <h1 className="font-display text-5xl sm:text-7xl tracking-wider bg-gradient-to-r from-white via-violet-200 to-fuchsia-300 bg-clip-text text-transparent drop-shadow-[0_0_32px_rgba(168,85,247,0.55)]">
            {RARISIMO_GAME_NAME}
          </h1>
          <p className="mt-2.5 text-base sm:text-xl text-violet-200/90 font-medium">
            {RARISIMO_TAGLINE}
          </p>
        </div>

        {/* Rarity strip */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-7 max-w-2xl">
          {RARISIMO_TIER_ORDER.map((id) => {
            const t = RARISIMO_TIERS[id];
            return (
              <span
                key={id}
                className="px-2.5 py-1 rounded-lg border border-white/10 text-[10px] sm:text-xs font-black tracking-wide tabular-nums"
                style={{ background: t.badgeBg, color: t.color }}
              >
                {t.label} · {t.points}
              </span>
            );
          })}
        </div>

        {/* Entry Card */}
        <div className="w-full max-w-md rounded-3xl border border-violet-400/35 bg-[#120826]/85 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.65),0_0_45px_rgba(139,92,246,0.2)] p-5 sm:p-7 space-y-5">
          {/* Player identity */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-violet-300">
              Tu nombre
            </label>
            <input
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Escribe tu apodo..."
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#090314] border border-violet-400/30 focus:border-fuchsia-400 focus:outline-none text-white placeholder:text-violet-300/40 font-semibold text-base"
            />

            <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1">
              {RARISIMO_AVATARS.map((av) => {
                const selected = playerAvatar === av;
                return (
                  <button
                    key={av}
                    type="button"
                    onClick={() => onChangeAvatar(av)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 scale-110 shadow-[0_0_16px_rgba(192,132,252,0.7)] ring-2 ring-white/80'
                        : 'bg-white/[0.05] hover:bg-white/[0.12] border border-white/10'
                    }`}
                  >
                    {av}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/10">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'create'
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/35'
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
                  ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/35'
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
                Crea una sala privada para jugar en solitario o comparte el código de 5 letras con hasta 9 amigos.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 text-white font-extrabold text-base tracking-wide shadow-[0_10px_30px_rgba(168,85,247,0.45)] flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                {busy ? 'Creando sala...' : 'Crear sala ahora'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmitJoin} className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-violet-300 mb-1.5">
                  Código de sala
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="EJ: K7M2P"
                  className="w-full min-h-[52px] px-4 rounded-2xl bg-[#090314] border border-fuchsia-400/35 focus:border-fuchsia-300 focus:outline-none text-white placeholder:text-violet-300/35 font-mono text-2xl font-black tracking-[0.28em] text-center uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={busy || joinCode.length < 4}
                className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 disabled:opacity-50 text-white font-extrabold text-base tracking-wide shadow-[0_10px_30px_rgba(236,72,153,0.4)] flex items-center justify-center gap-2 transition cursor-pointer"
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
