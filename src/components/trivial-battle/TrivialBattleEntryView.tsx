import React, { useState } from 'react';
import { ArrowRight, Plus, Users, Zap } from 'lucide-react';
import { loadSavedTrivialProfile } from '../../hooks/useTrivialBattleSocket';

const AVATARS = ['⚡', '🧠', '🎯', '🚀', '🔥', '🌟', '🎧', '👑', '🦊', '🎲'];
const COLORS = [
  '#22d3ee',
  '#a855f7',
  '#ec4899',
  '#34d399',
  '#f59e0b',
  '#60a5fa',
  '#fb7185',
  '#2dd4bf',
];

interface TrivialBattleEntryViewProps {
  initialRoomCode?: string | null;
  isConnecting: boolean;
  onCreateRoom: (name: string, color: string, avatar: string) => void;
  onJoinRoom: (code: string, name: string, color: string, avatar: string) => void;
}

export const TrivialBattleEntryView: React.FC<TrivialBattleEntryViewProps> = ({
  initialRoomCode,
  isConnecting,
  onCreateRoom,
  onJoinRoom,
}) => {
  const saved = loadSavedTrivialProfile();
  const [name, setName] = useState(saved.name);
  const [color, setColor] = useState(saved.color || COLORS[0]);
  const [avatar, setAvatar] = useState(saved.avatar || AVATARS[0]);
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [joinCode, setJoinCode] = useState((initialRoomCode || '').toUpperCase());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'create') {
      onCreateRoom(name, color, avatar);
    } else {
      onJoinRoom(joinCode, name, color, avatar);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-7 px-4 py-6 sm:py-10 trivial-pop-in">
      {/* Hero */}
      <div className="text-center max-w-xl">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300/90 mb-3">
          <Zap className="h-3.5 w-3.5" />
          En solitario o multijugador · 1 a 10 jugadores
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.05]">
          Trivial{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-fuchsia-400 to-purple-300 bg-clip-text text-transparent">
            Battle
          </span>
        </h1>
        <p className="mt-3 text-sm sm:text-base text-indigo-100/80 leading-relaxed">
          Cuatro respuestas, un mismo reloj y puro reflejo mental. Juega solo a tu ritmo o compite
          con hasta 10 personas en cada categoría.
        </p>
      </div>

      {/* Main Entry Card */}
      <div className="w-full max-w-md trivial-glass rounded-3xl p-5 sm:p-7">
        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-indigo-950/80 p-1 mb-6 border border-violet-500/20">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-colors ${
              mode === 'create'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-900/50'
                : 'text-indigo-200/75 hover:text-white'
            }`}
          >
            <Plus className="h-4 w-4" />
            Crear sala
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-colors ${
              mode === 'join'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-950/50'
                : 'text-indigo-200/75 hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" />
            Unirse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="trivial-name"
              className="block text-xs font-bold uppercase tracking-wider text-indigo-200/80 mb-2"
            >
              Tu nombre
            </label>
            <input
              id="trivial-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Ej. Marta, Diego, Abuelo..."
              autoComplete="nickname"
              className="w-full rounded-xl bg-indigo-950/90 border border-violet-400/30 px-4 py-3 text-base font-semibold text-white placeholder:text-indigo-300/40 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
              required
            />
          </div>

          {mode === 'join' && (
            <div>
              <label
                htmlFor="trivial-code"
                className="block text-xs font-bold uppercase tracking-wider text-indigo-200/80 mb-2"
              >
                Código de sala
              </label>
              <input
                id="trivial-code"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="ABCDE"
                autoCapitalize="characters"
                className="w-full rounded-xl bg-indigo-950/90 border border-cyan-400/40 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.28em] text-cyan-200 placeholder:text-indigo-300/30 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
                required
              />
            </div>
          )}

          {/* Avatar picker */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-indigo-200/80 mb-2">
              Insignia
            </span>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setAvatar(em)}
                  aria-label={`Elegir insignia ${em}`}
                  className={`flex h-11 items-center justify-center rounded-xl text-xl transition-transform border ${
                    avatar === em
                      ? 'border-cyan-300 bg-violet-600/40 scale-105'
                      : 'border-violet-400/15 bg-indigo-950/60 hover:border-violet-300/40'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-indigo-200/80 mb-2">
              Color de ficha
            </span>
            <div className="flex flex-wrap gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141238] scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isConnecting}
            className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold text-white transition-all active:scale-[0.99] disabled:opacity-60 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 shadow-xl shadow-violet-950/60"
          >
            {isConnecting ? (
              <span>Conectando…</span>
            ) : mode === 'create' ? (
              <>
                Crear sala
                <ArrowRight className="h-5 w-5" />
              </>
            ) : (
              <>
                Entrar a la sala
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>

          {mode === 'create' && (
            <p className="text-center text-xs text-indigo-200/70">
              Puedes empezar al instante en solitario o compartir el código para jugar hasta 10.
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
