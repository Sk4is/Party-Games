import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Play, Plus, Smartphone, Sparkles, Users, Wifi } from 'lucide-react';
import { ACP_GAME_NAME, AcpDeviceMode } from '../../types/adivinaComoPuedas';

const AVATAR_OPTIONS = ['🎭', '🦊', '🐼', '🦁', '🐸', '🐙', '🦄', '🐧', '🐯', '🐨', '🦉', '🚀'];
const COLOR_OPTIONS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

interface AdivinaEntryViewProps {
  onBack: () => void;
  initialDeviceMode?: AcpDeviceMode;
  onCreateRoom: (profile: { name: string; avatar: string; color: string; deviceMode?: AcpDeviceMode }) => Promise<void>;
  onJoinRoom: (roomCode: string, profile: { name: string; avatar: string; color: string }) => Promise<void>;
  isSubmitting: boolean;
  errorMsg: string | null;
  onClearError: () => void;
}

const PROFILE_STORAGE_KEY = 'fam2play_acp_profile';

function loadSavedProfile(): { name: string; avatar: string; color: string } {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: typeof parsed.name === 'string' ? parsed.name : '',
        avatar: typeof parsed.avatar === 'string' ? parsed.avatar : '🎭',
        color: typeof parsed.color === 'string' ? parsed.color : '#3b82f6',
      };
    }
  } catch {
    // Ignore
  }
  return { name: '', avatar: '🎭', color: '#3b82f6' };
}

export const AdivinaEntryView: React.FC<AdivinaEntryViewProps> = ({
  onBack,
  initialDeviceMode = 'SHARED',
  onCreateRoom,
  onJoinRoom,
  isSubmitting,
  errorMsg,
  onClearError,
}) => {
  const initial = loadSavedProfile();
  const [name, setName] = useState(initial.name);
  const [avatar, setAvatar] = useState(initial.avatar);
  const [color, setColor] = useState(initial.color);
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [deviceMode, setDeviceMode] = useState<AcpDeviceMode>(initialDeviceMode);

  const saveProfile = (next: { name: string; avatar: string; color: string }) => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanName = name.trim() || 'Jugador';
    const profile = { name: cleanName, avatar, color };
    saveProfile(profile);
    if (mode === 'create') {
      await onCreateRoom({ ...profile, deviceMode });
    } else {
      await onJoinRoom(roomCode, profile);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#070b14] text-white relative overflow-x-hidden">
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(245, 158, 11, 0.16), transparent 42%), radial-gradient(circle at 80% 85%, rgba(139, 92, 246, 0.18), transparent 45%)',
        }}
      />

      <header className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-5 pb-3 max-w-4xl mx-auto w-full">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-sm transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al menú
        </button>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-lg mx-auto w-full">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-lg shadow-orange-500/25 mb-4">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl tracking-wide text-white leading-tight">
            {ACP_GAME_NAME}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300">
            Describe, haz mímica u onomatopeyas por equipos antes de que suene la bocina.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-xl p-5 sm:p-6 shadow-2xl space-y-5"
        >
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950/70 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                onClearError();
              }}
              className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              Crear sala
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                onClearError();
              }}
              className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap ${
                mode === 'join'
                  ? 'bg-violet-500 text-white shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              Unirse con código
            </button>
          </div>

          {/* Player Name */}
          <div>
            <label htmlFor="acp-player-name" className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Tu nombre
            </label>
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border border-white/15"
                style={{ backgroundColor: `${color}30` }}
              >
                {avatar}
              </div>
              <input
                id="acp-player-name"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Escribe tu apodo..."
                className="flex-1 min-h-[48px] px-4 rounded-2xl bg-slate-950/80 border border-white/10 focus:border-amber-400 focus:outline-none text-white placeholder-slate-500 font-semibold text-base"
              />
            </div>
          </div>

          {/* Avatar Picker */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Avatar
            </span>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  className={`min-h-[44px] rounded-xl text-xl flex items-center justify-center transition cursor-pointer border ${
                    avatar === emoji
                      ? 'bg-white/15 border-amber-400 scale-105'
                      : 'bg-slate-950/50 border-white/5 hover:border-white/20'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Accent Color */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Color
            </span>
            <div className="flex items-center gap-2">
              {COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Color ${hex}`}
                  className={`w-8 h-8 rounded-full transition cursor-pointer ${
                    color === hex ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* Device Mode Selector (Create Mode) */}
          {mode === 'create' && (
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Modo de dispositivo
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeviceMode('SHARED')}
                  className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    deviceMode === 'SHARED'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  Mismo dispositivo
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceMode('MULTI')}
                  className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    deviceMode === 'MULTI'
                      ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                      : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Wifi className="w-4 h-4 shrink-0" />
                  Varios dispositivos
                </button>
              </div>
            </div>
          )}

          {/* Room Code Input (Join Mode) */}
          {mode === 'join' && (
            <div>
              <label htmlFor="acp-room-code" className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Código de sala
              </label>
              <input
                id="acp-room-code"
                type="text"
                maxLength={8}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="Ej. ABC12"
                className="w-full min-h-[52px] px-4 rounded-2xl bg-slate-950/80 border border-white/15 focus:border-violet-400 focus:outline-none text-white placeholder-slate-500 font-display tracking-[0.22em] text-center text-2xl uppercase"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-sm text-rose-200 font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || (mode === 'join' && roomCode.trim().length < 3)}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-black text-base tracking-wide inline-flex items-center justify-center gap-2.5 shadow-lg shadow-orange-500/25 transition cursor-pointer"
          >
            {isSubmitting ? (
              <span>{mode === 'create' ? 'Creando sala...' : 'Uniéndose a la sala...'}</span>
            ) : mode === 'create' ? (
              <>
                <Play className="w-5 h-5 fill-current" />
                Crear nueva sala
              </>
            ) : (
              <>
                <Users className="w-5 h-5" />
                Entrar a la sala
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400 flex-wrap">
          <span>2 a 8 equipos</span>
          <span>·</span>
          <span>Mismo dispositivo u online</span>
          <span>·</span>
          <span>9 categorías</span>
        </div>
      </main>
    </div>
  );
};
