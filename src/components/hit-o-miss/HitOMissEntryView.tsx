import React, { useState } from 'react';
import { ArrowLeft, Database, Disc3, Headphones, Smartphone, Users, Info } from 'lucide-react';
import {
  HOM_GAME_NAME,
  HOM_SUBTITLE,
  HomAudioCatalogStatus,
  HomDeviceMode,
} from '../../types/hitOMiss';
import { HitOMissItunesAdminModal } from './HitOMissItunesAdminModal';

const AVATAR_OPTIONS = ['🎧', '🎤', '🎸', '🎹', '🥁', '🎷', '💿', '⚡'];
const COLOR_OPTIONS = ['#22d3ee', '#a855f7', '#ec4899', '#38bdf8', '#c084fc', '#10b981'];

interface HitOMissEntryViewProps {
  onBackToMenu: () => void;
  onCreateRoom: (profile: {
    name: string;
    avatar: string;
    color: string;
    deviceMode: HomDeviceMode;
  }) => void;
  onJoinRoom: (
    roomCode: string,
    profile: { name: string; avatar: string; color: string }
  ) => void;
  isSubmitting: boolean;
  errorMsg: string | null;
  clearError: () => void;
  catalogStatus: HomAudioCatalogStatus | null;
}

export const HitOMissEntryView: React.FC<HitOMissEntryViewProps> = ({
  onBackToMenu,
  onCreateRoom,
  onJoinRoom,
  isSubmitting,
  errorMsg,
  clearError,
  catalogStatus,
}) => {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🎧');
  const [color, setColor] = useState('#22d3ee');
  const [deviceMode, setDeviceMode] = useState<HomDeviceMode>('MULTI');
  const [joinCode, setJoinCode] = useState('');
  const [showCatalogInfo, setShowCatalogInfo] = useState(false);
  const [showItunesAdmin, setShowItunesAdmin] = useState(false);

  const safeName = name.trim() || 'Jugador';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    onCreateRoom({ name: safeName, avatar, color, deviceMode });
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    onJoinRoom(joinCode, { name: safeName, avatar, color });
  };

  return (
    <div className="relative z-10 min-h-screen w-full flex flex-col justify-between px-4 sm:px-8 py-5 sm:py-8 max-w-6xl mx-auto">
      {/* Top minimal header */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToMenu}
          className="min-h-[44px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menú</span>
        </button>

        <button
          type="button"
          onClick={() => setShowCatalogInfo((prev) => !prev)}
          className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-cyan-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Info className="w-4 h-4 shrink-0" />
          <span>Catálogo y audio</span>
        </button>
      </header>

      {/* Main split hero + room panels */}
      <main className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Hero brand */}
        <section className="lg:col-span-5 text-center lg:text-left space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-600 text-slate-950 shadow-[0_0_32px_rgba(34,211,238,0.35)] mx-auto lg:mx-0">
            <Disc3 className="w-9 h-9" />
          </div>

          <h1 className="font-display text-5xl sm:text-6xl font-black tracking-tight text-white leading-[1.02]">
            {HOM_GAME_NAME}
          </h1>
          <p className="text-lg sm:text-xl text-cyan-200/90 font-medium">
            {HOM_SUBTITLE}
          </p>
          <p className="text-sm sm:text-base text-slate-300/85 max-w-md mx-auto lg:mx-0 leading-relaxed">
            Escucha un fragmento de 10 segundos y acierta el artista (+1), el título (+5) o ambos (+6) antes de que termine el reloj.
          </p>

          <div className="pt-2 flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-300/80 font-medium tabular-nums">
            <span>1–10 jugadores</span>
            <span>·</span>
            <span>1980–2026</span>
            <span>·</span>
            <span>{catalogStatus ? `${catalogStatus.commercialMetadataSongsCount} canciones` : '600 canciones'}</span>
          </div>

          {catalogStatus && showCatalogInfo && (
            <div className="mt-4 p-4 rounded-2xl bg-slate-950/75 border border-cyan-400/25 text-left text-xs sm:text-sm text-slate-200 space-y-2">
              <p className="font-bold text-cyan-200">
                Estado del audio: {catalogStatus.providerName}
              </p>
              <p className="text-slate-300 tabular-nums">
                Catálogo comercial: <strong>{catalogStatus.commercialMetadataSongsCount}</strong> · Con audio autorizado: <strong>{catalogStatus.commercialPlayableCount}</strong> · No disponibles: <strong>{catalogStatus.unavailableSongsCount}</strong>
              </p>
              {catalogStatus.freePlayableCatalogCount > 0 && (
                <p className="text-cyan-200/90 tabular-nums">
                  Catálogo libre autorizado (Creative Commons): <strong>{catalogStatus.freePlayableCatalogCount}</strong> pistas reproducibles verificadas
                </p>
              )}
              <p className="text-slate-400 leading-relaxed">
                {catalogStatus.licensingNote}
              </p>
              <button
                type="button"
                onClick={() => setShowItunesAdmin(true)}
                className="mt-1 min-h-[38px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Diagnósticos iTunes (Dev)</span>
              </button>
            </div>
          )}
        </section>

        {/* Entry card */}
        <section className="lg:col-span-7">
          <div className="rounded-3xl bg-slate-950/65 backdrop-blur-md border border-white/10 p-5 sm:p-8 shadow-2xl space-y-6">
            {errorMsg && (
              <div
                role="alert"
                className="px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-sm font-medium"
              >
                {errorMsg}
              </div>
            )}

            {/* Player profile */}
            <div className="space-y-3">
              <label htmlFor="hom-name-input" className="block text-sm font-bold text-slate-200">
                Tu nombre
              </label>
              <input
                id="hom-name-input"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Escribe tu apodo..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setAvatar(emoji)}
                      aria-label={`Elegir avatar ${emoji}`}
                      className={`w-11 h-11 rounded-xl text-xl flex items-center justify-center border transition-all cursor-pointer ${
                        avatar === emoji
                          ? 'bg-violet-500/30 border-cyan-300 scale-105'
                          : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Elegir color ${hex}`}
                      className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                        color === hex ? 'border-white scale-110' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeviceMode('MULTI')}
                  className={`min-h-[52px] px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    deviceMode === 'MULTI'
                      ? 'bg-cyan-400/20 border-cyan-300 text-cyan-100'
                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Varios dispositivos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceMode('SHARED')}
                  className={`min-h-[52px] px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    deviceMode === 'SHARED'
                      ? 'bg-violet-500/25 border-violet-300 text-violet-100'
                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Un dispositivo</span>
                </button>
              </div>

              <form onSubmit={handleCreate}>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black text-base shadow-[0_10px_30px_rgba(34,211,238,0.28)] flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <Headphones className="w-5 h-5" />
                  <span>{isSubmitting ? 'Creando sala...' : 'Crear sala'}</span>
                </button>
              </form>
            </div>

            <div className="border-t border-white/10 pt-5">
              <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código de sala"
                  aria-label="Código de sala"
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-slate-400 uppercase tracking-widest font-mono font-bold focus:outline-none focus:border-violet-400"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || joinCode.trim().length < 4}
                  className="min-h-[48px] px-6 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Unirse
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="text-center text-xs text-slate-400/80 py-2">
        Artista +1 · Título +5 · Ambos +6 · Fragmentos máx. 10 segundos
      </footer>

      <HitOMissItunesAdminModal
        isOpen={showItunesAdmin}
        onClose={() => setShowItunesAdmin(false)}
      />
    </div>
  );
};
