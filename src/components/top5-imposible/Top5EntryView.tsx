import React, { useState } from 'react';
import { ArrowLeft, Plus, LogIn, Smartphone, Users, Database, ShieldAlert } from 'lucide-react';
import { T5iDeviceMode } from '../../types/top5Imposible';

const AVATAR_OPTIONS = ['🧠', '🎯', '⚡', '🦊', '🐼', '🦉', '🔥', '🎲', '🦁', '🐙', '🌟', '🐧'];
const COLOR_OPTIONS = ['#06b6d4', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa'];

interface Top5EntryViewProps {
  defaultDeviceMode: T5iDeviceMode;
  isSubmitting: boolean;
  errorMsg: string | null;
  onClearError: () => void;
  onBackToMenu: () => void;
  onOpenAttribution: () => void;
  onCreateRoom: (profile: { name: string; avatar: string; color: string; deviceMode: T5iDeviceMode }) => void;
  onJoinRoom: (code: string, profile: { name: string; avatar: string; color: string }) => void;
}

export const Top5EntryView: React.FC<Top5EntryViewProps> = ({
  defaultDeviceMode,
  isSubmitting,
  errorMsg,
  onClearError,
  onBackToMenu,
  onOpenAttribution,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('fam2play_t5i_name') || '';
    } catch {
      return '';
    }
  });
  const [avatar, setAvatar] = useState(() => {
    try {
      return localStorage.getItem('fam2play_t5i_avatar') || '🧠';
    } catch {
      return '🧠';
    }
  });
  const [color, setColor] = useState('#06b6d4');
  const [deviceMode, setDeviceMode] = useState<T5iDeviceMode>(defaultDeviceMode);
  const [joinCode, setJoinCode] = useState('');
  const [tab, setTab] = useState<'CREATE' | 'JOIN'>('CREATE');

  const persistProfile = (cleanName: string, chosenAvatar: string) => {
    try {
      localStorage.setItem('fam2play_t5i_name', cleanName);
      localStorage.setItem('fam2play_t5i_avatar', chosenAvatar);
    } catch {
      // Ignore
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Anfitrión';
    persistProfile(cleanName, avatar);
    onCreateRoom({ name: cleanName, avatar, color, deviceMode });
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Jugador';
    persistProfile(cleanName, avatar);
    onJoinRoom(joinCode, { name: cleanName, avatar, color });
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col">
      <header className="px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between max-w-2xl mx-auto w-full">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Menú
        </button>

        <button
          type="button"
          onClick={onOpenAttribution}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-cyan-300 hover:text-cyan-200 hover:bg-cyan-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Database className="w-3.5 h-3.5" />
          Fuentes de datos
        </button>
      </header>

      <main className="flex-1 px-4 sm:px-6 pb-10 flex flex-col items-center justify-center max-w-xl mx-auto w-full">
        {/* Title & core hook */}
        <div className="text-center mb-7 space-y-2.5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-amber-400 flex items-center justify-center text-3xl shadow-lg shadow-cyan-500/25">
            🏆
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-display tracking-tight text-white leading-tight">
            LA RESPUESTA <span className="text-cyan-400">POPULAR</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto leading-snug">
            Elige la respuesta más popular que <strong className="text-white">nadie más</strong> escoja. Si dos coinciden, ambos suman <strong className="text-rose-300">cero puntos</strong>.
          </p>
        </div>

        {/* Main entry card */}
        <div className="w-full rounded-3xl bg-slate-900/90 border border-white/10 shadow-2xl p-5 sm:p-7 space-y-5">
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950/90 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setTab('CREATE');
                onClearError();
              }}
              className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'CREATE'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              Crear sala
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('JOIN');
                onClearError();
              }}
              className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'JOIN'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Unirse
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 text-sm text-rose-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Profile fields */}
          <div className="space-y-4">
            <div>
              <label htmlFor="t5i-name-input" className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Tu nombre
              </label>
              <input
                id="t5i-name-input"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Carlos, Lucía..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-950 border border-white/10 focus:border-cyan-400 focus:outline-none text-white placeholder-slate-500 text-base font-medium"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Avatar</span>
                <div className="flex items-center gap-1.5">
                  {COLOR_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                        color === hex ? 'scale-125 ring-2 ring-white/80' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setAvatar(em)}
                    className={`min-h-[44px] rounded-xl text-xl flex items-center justify-center transition-all cursor-pointer border ${
                      avatar === em
                        ? 'bg-cyan-500/20 border-cyan-400 scale-105'
                        : 'bg-slate-950/70 border-white/5 hover:border-white/20'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {tab === 'CREATE' ? (
            <form onSubmit={handleCreate} className="space-y-4 pt-1">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  ¿Cómo vais a jugar?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeviceMode('MULTI')}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      deviceMode === 'MULTI'
                        ? 'bg-cyan-500/15 border-cyan-400 text-white'
                        : 'bg-slate-950/60 border-white/10 text-slate-400 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm text-white mb-0.5">
                      <Users className="w-4 h-4 text-cyan-400" />
                      Varios dispositivos
                    </div>
                    <p className="text-xs text-slate-400 leading-snug">
                      Cada jugador responde en secreto desde su móvil.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceMode('SHARED')}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      deviceMode === 'SHARED'
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-950/60 border-white/10 text-slate-400 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm text-white mb-0.5">
                      <Smartphone className="w-4 h-4 text-amber-400" />
                      Un solo dispositivo
                    </div>
                    <p className="text-xs text-slate-400 leading-snug">
                      Pasad el móvil por turnos sin ver lo anterior.
                    </p>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-black text-base transition-colors flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 cursor-pointer"
              >
                {isSubmitting ? 'Creando sala...' : 'Crear sala'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4 pt-1">
              <div>
                <label htmlFor="t5i-code-input" className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Código de sala
                </label>
                <input
                  id="t5i-code-input"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="ABC12"
                  className="w-full min-h-[52px] px-4 rounded-xl bg-slate-950 border border-white/10 focus:border-cyan-400 focus:outline-none text-white placeholder-slate-600 text-2xl font-black tracking-[0.25em] text-center uppercase tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || joinCode.trim().length < 4}
                className="w-full min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-base transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? 'Entrando...' : 'Entrar a la sala'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
