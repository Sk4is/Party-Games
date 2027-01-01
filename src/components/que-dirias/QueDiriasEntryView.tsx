import React, { useState } from 'react';
import { ArrowLeft, Loader2, LogIn, PlusCircle, Sparkles } from 'lucide-react';
import { loadSavedQdProfile } from '../../hooks/useQueDiriasSocket';
import { QD_TOTAL_QUESTIONS } from '../../data/queDirias/index';

const AVATARS = ['⚡', '🔥', '🦊', '🚀', '🎯', '🦁', '🐙', '🌟', '👾', '🧠'];
const COLORS = ['#a855f7', '#22d3ee', '#ec4899', '#34d399', '#f59e0b', '#818cf8', '#fb7185', '#2dd4bf'];

interface QueDiriasEntryViewProps {
  onBack: () => void;
  onCreate: (profile: { name: string; color: string; avatar: string }) => Promise<boolean>;
  onJoin: (code: string, profile: { name: string; color: string; avatar: string }) => Promise<boolean>;
  isConnecting: boolean;
  errorMsg: string | null;
}

export const QueDiriasEntryView: React.FC<QueDiriasEntryViewProps> = ({
  onBack,
  onCreate,
  onJoin,
  isConnecting,
  errorMsg,
}) => {
  const saved = loadSavedQdProfile();
  const [name, setName] = useState(saved.name);
  const [avatar, setAvatar] = useState(saved.avatar || AVATARS[0]);
  const [color, setColor] = useState(saved.color || COLORS[0]);
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnecting) return;
    const cleanName = name.trim() || 'Jugador';
    if (mode === 'create') {
      await onCreate({ name: cleanName, color, avatar });
    } else {
      await onJoin(roomCode, { name: cleanName, color, avatar });
    }
  };

  return (
    <div className="qd-shell qd-arena-bg text-white flex flex-col px-4 qd-safe-top qd-safe-bottom">
      <header className="w-full max-w-2xl mx-auto flex items-center justify-between py-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Menú
        </button>
        <span className="text-xs font-bold tracking-wider uppercase text-violet-200/80 tabular-nums">
          {QD_TOTAL_QUESTIONS.toLocaleString('es-ES')} preguntas
        </span>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 border border-violet-300/40 shadow-xl shadow-purple-900/50 text-3xl">
              ⚖️
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-white">
              ¿QUÉ DIRÍAS?
            </h1>
            <p className="text-sm sm:text-base text-violet-100/80 max-w-xs mx-auto leading-snug">
              SÍ o NO. MAYOR o MENOR. Dos botones enormes y el reloj corriendo para 1–10 jugadores.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="qd-glass rounded-3xl p-5 sm:p-6 space-y-5">
            {/* Mode switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/35 border border-white/10">
              <button
                type="button"
                onClick={() => setMode('create')}
                className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'create'
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                Crear sala
              </button>
              <button
                type="button"
                onClick={() => setMode('join')}
                className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'join'
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Unirme
              </button>
            </div>

            {/* Name */}
            <div className="space-y-1.5">
              <label htmlFor="qd-name" className="block text-xs font-bold uppercase tracking-wider text-violet-200/80">
                Tu nombre
              </label>
              <input
                id="qd-name"
                type="text"
                maxLength={22}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Alex, María..."
                autoComplete="nickname"
                className="w-full min-h-[48px] px-4 rounded-xl bg-black/40 border border-violet-400/30 focus:border-violet-400 focus:outline-none text-white placeholder:text-slate-500 text-base font-semibold"
              />
            </div>

            {mode === 'join' && (
              <div className="space-y-1.5">
                <label htmlFor="qd-code" className="block text-xs font-bold uppercase tracking-wider text-violet-200/80">
                  Código de sala
                </label>
                <input
                  id="qd-code"
                  type="text"
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="ABC12"
                  autoComplete="off"
                  className="w-full min-h-[50px] px-4 rounded-xl bg-black/40 border border-violet-400/30 focus:border-violet-400 focus:outline-none text-white placeholder:text-slate-500 text-xl font-black tracking-[0.25em] text-center uppercase"
                />
              </div>
            )}

            {/* Avatar selector */}
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-violet-200/80">
                Avatar
              </span>
              <div className="grid grid-cols-5 gap-2">
                {AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatar(av)}
                    className={`min-h-[44px] rounded-xl text-xl flex items-center justify-center transition-transform cursor-pointer ${
                      avatar === av
                        ? 'bg-violet-500/35 border-2 border-violet-300 scale-105'
                        : 'bg-white/[0.05] border border-white/10 hover:bg-white/[0.1]'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            {/* Color selector */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-200/80">
                Color
              </span>
              <div className="flex items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                      color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#131138] scale-110' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-sm font-semibold text-rose-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isConnecting || (mode === 'join' && roomCode.trim().length < 4)}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-black text-lg tracking-wide shadow-xl shadow-purple-900/50 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Conectando...
                </>
              ) : mode === 'create' ? (
                <>
                  <Sparkles className="w-5 h-5" />
                  CREAR SALA
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  ENTRAR A LA SALA
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
