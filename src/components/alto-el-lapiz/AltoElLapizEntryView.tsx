import React, { useState } from 'react';
import { ArrowLeft, BookOpen, PenLine, Users } from 'lucide-react';
import { ALTO_DEFAULT_CONFIG, type AltoConfig } from '../../types/altoElLapiz';
import { loadSavedAltoName } from '../../hooks/useAltoElLapizSocket';
import { AltoBinderRings, AltoPencilDoodle } from './AltoNotebookDecor';

const AVATARS = ['✏️', '📓', '🖊️', '📎', '📏', '🎨', '🦊', '🦉', '🐻', '⭐'];

interface AltoElLapizEntryViewProps {
  isSubmitting: boolean;
  errorMsg: string | null;
  onClearError: () => void;
  onBackToMenu: () => void;
  onCreateRoom: (playerName: string, config: AltoConfig, avatar: string) => void;
  onJoinRoom: (roomCode: string, playerName: string, avatar: string) => void;
}

export const AltoElLapizEntryView: React.FC<AltoElLapizEntryViewProps> = ({
  isSubmitting,
  errorMsg,
  onClearError,
  onBackToMenu,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [name, setName] = useState<string>(() => loadSavedAltoName());
  const [avatar, setAvatar] = useState<string>('✏️');
  const [mode, setMode] = useState<'CREATE' | 'JOIN'>('CREATE');
  const [roomCode, setRoomCode] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const cleanName = name.trim();
    if (!cleanName) return;
    if (mode === 'CREATE') {
      onCreateRoom(cleanName, ALTO_DEFAULT_CONFIG, avatar);
    } else {
      onJoinRoom(roomCode.trim().toUpperCase(), cleanName, avatar);
    }
  };

  return (
    <div className="min-h-screen alto-desk-bg text-[#231f1a] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-3xl">
        <button
          type="button"
          onClick={onBackToMenu}
          className="mb-4 min-h-[40px] inline-flex items-center gap-2 px-4 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f6eedc] text-[#231f1a] font-bold text-sm cursor-pointer shadow-[2px_2px_0_#3b3328] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a FAM2PLAY
        </button>

        <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[8px_8px_0_rgba(45,38,30,0.85)] flex overflow-hidden">
          <AltoBinderRings count={8} />

          <div className="flex-1 p-6 sm:p-8 sm:border-l-2 sm:border-[#e57373]/70 relative">
            {/* Title */}
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#7a6b58] tracking-wide mb-1">
                  Juego clásico de papel y lápiz · 2–10 jugadores · Sin temporizador
                </p>
                <h1 className="font-['Caveat',cursive] text-5xl sm:text-6xl font-bold leading-none text-[#1e1a15]">
                  Alto el Lápiz
                </h1>
              </div>
              <AltoPencilDoodle className="w-14 h-14 shrink-0 rotate-6 hidden sm:block" />
            </div>

            {/* Brief friendly rules note */}
            <div className="alto-sticky-note rounded-sm px-4 py-3 mb-6 border border-[#e3c74d] text-sm text-[#3b3322] -rotate-[0.6deg]">
              <div className="flex items-center gap-2 font-bold mb-1">
                <BookOpen className="w-4 h-4 shrink-0" />
                Cómo se juega
              </div>
              <p className="leading-snug">
                Cada partida elige <strong>10 categorías</strong> distintas y una letra al azar. Escribe en tu cuaderno y pulsa <strong>¡ALTO EL LÁPIZ!</strong> cuando tengas al menos una respuesta. Después corregimos todos juntos: <strong>10 pts</strong> única, <strong>5 pts</strong> repetida, <strong>0 pts</strong> inválida o en blanco.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-5 rounded-lg border-2 border-[#b91c1c] bg-[#fee2e2] px-4 py-3 text-sm font-semibold text-[#7f1d1d]">
                {errorMsg}
              </div>
            )}

            {/* Segmented Mode Tabs */}
            <div className="flex gap-2 p-1 rounded-lg bg-[#ece3d1] border border-[#cbbda2] mb-5">
              <button
                type="button"
                onClick={() => { setMode('CREATE'); onClearError(); }}
                className={`flex-1 min-h-[42px] rounded-md text-sm font-bold cursor-pointer transition-colors ${
                  mode === 'CREATE'
                    ? 'bg-[#fffdf7] text-[#1e1a15] shadow-sm border border-[#2d261e]/25'
                    : 'text-[#5b5043] hover:text-[#1e1a15]'
                }`}
              >
                Crear sala
              </button>
              <button
                type="button"
                onClick={() => { setMode('JOIN'); onClearError(); }}
                className={`flex-1 min-h-[42px] rounded-md text-sm font-bold cursor-pointer transition-colors ${
                  mode === 'JOIN'
                    ? 'bg-[#fffdf7] text-[#1e1a15] shadow-sm border border-[#2d261e]/25'
                    : 'text-[#5b5043] hover:text-[#1e1a15]'
                }`}
              >
                Unirse con código
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="alto-player-name" className="block text-sm font-bold text-[#2d261e] mb-1.5">
                  Tu nombre en el cuaderno
                </label>
                <input
                  id="alto-player-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={22}
                  required
                  placeholder="Ej: Marta, Lucía, Carlos..."
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#fffdf7] border-2 border-[#3b3328] text-[#1e1a15] placeholder:text-[#9c8e7a] font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                />
              </div>

              <div>
                <span className="block text-sm font-bold text-[#2d261e] mb-2">
                  Elige tu sello
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATARS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setAvatar(em)}
                      aria-label={`Sello ${em}`}
                      className={`w-11 h-11 rounded-lg text-xl flex items-center justify-center cursor-pointer transition-transform ${
                        avatar === em
                          ? 'bg-[#fef08a] border-2 border-[#2d261e] shadow-[2px_2px_0_#2d261e] scale-105'
                          : 'bg-[#f4ede0] border border-[#cbbda2] hover:bg-[#efe4ce]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'JOIN' && (
                <div>
                  <label htmlFor="alto-room-code" className="block text-sm font-bold text-[#2d261e] mb-1.5">
                    Código de sala
                  </label>
                  <input
                    id="alto-room-code"
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    required
                    placeholder="Ej: ABC12"
                    className="w-full min-h-[48px] px-4 rounded-lg bg-[#fffdf7] border-2 border-[#3b3328] text-[#1e1a15] font-mono tabular-nums tracking-[0.25em] text-lg font-bold uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-[#9c8e7a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !name.trim() || (mode === 'JOIN' && !roomCode.trim())}
                className="w-full min-h-[50px] rounded-lg border-2 border-[#231f1a] bg-[#2563eb] hover:bg-[#1d4ed8] disabled:bg-[#94a3b8] disabled:cursor-not-allowed text-white font-bold text-base flex items-center justify-center gap-2 shadow-[3px_3px_0_#231f1a] active:translate-y-0.5 cursor-pointer transition-all"
              >
                {mode === 'CREATE' ? <PenLine className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                {isSubmitting
                  ? 'Abriendo cuaderno...'
                  : mode === 'CREATE'
                  ? 'Crear sala nueva'
                  : 'Entrar a la sala'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
