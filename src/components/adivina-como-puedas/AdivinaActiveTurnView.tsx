import React, { useEffect, useState } from 'react';
import {
  AlarmClockOff,
  Check,
  OctagonX,
  RefreshCw,
  SkipForward,
  AlertTriangle,
  EyeOff,
} from 'lucide-react';
import { ACP_CLUE_MODE_META, AcpRoomState } from '../../types/adivinaComoPuedas';

interface AdivinaActiveTurnViewProps {
  room: AcpRoomState;
  isHost: boolean;
  remainingMs: number;
  timeUpFlashActive: boolean;
  onMarkCorrect: (turnId: string, wordId: string) => void;
  onSkipWord: (turnId: string, wordId: string) => void;
  onForceEndTurn: (turnId: string) => void;
  onReplaceClueGiver: (turnId: string) => void;
}

export const AdivinaActiveTurnView: React.FC<AdivinaActiveTurnViewProps> = ({
  room,
  isHost,
  remainingMs,
  timeUpFlashActive,
  onMarkCorrect,
  onSkipWord,
  onForceEndTurn,
  onReplaceClueGiver,
}) => {
  const turn = room.currentTurn;
  const [lockedWordId, setLockedWordId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ outcome: 'CORRECT' | 'SKIPPED'; points: number; key: string } | null>(null);

  const secretWord = turn?.secretWord ?? null;
  const currentWordId = secretWord?.id ?? null;

  // Release button lock cleanly as soon as server serves the next word
  useEffect(() => {
    if (lockedWordId && currentWordId && currentWordId !== lockedWordId) {
      setLockedWordId(null);
    }
  }, [currentWordId, lockedWordId]);

  // Brief feedback pulse when server confirms correct/skipped
  const fb = turn?.lastActionFeedback;
  useEffect(() => {
    if (!fb) return;
    setFlash({ outcome: fb.outcome, points: fb.pointsDelta, key: fb.id });
    const t = setTimeout(() => {
      setFlash((prev) => (prev?.key === fb.id ? null : prev));
    }, 650);
    return () => clearTimeout(t);
  }, [fb]);

  if (!turn) return null;

  const team = room.teams.find((t) => t.id === turn.teamId);
  const teamColor = team?.color ?? '#3b82f6';
  const teamName = team?.name ?? 'Equipo';

  const durationMs = Math.max(1000, turn.durationSeconds * 1000);
  const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isExpiredLocally = remainingMs <= 0 || timeUpFlashActive;
  const isCritical = secondsLeft <= 5 && secondsLeft > 0;
  const isWarning = secondsLeft <= 10 && secondsLeft > 5;

  const isAuthorized = Boolean(turn.isAuthorizedClueGiver);
  const isShared = room.config.deviceMode === 'SHARED';
  const buttonsDisabled =
    !isAuthorized || isExpiredLocally || !secretWord || lockedWordId === secretWord?.id;

  const activeModeMeta = turn.activeClueMode
    ? ACP_CLUE_MODE_META[turn.activeClueMode]
    : secretWord
      ? ACP_CLUE_MODE_META[secretWord.clueMode]
      : null;

  const handleAction = (kind: 'CORRECT' | 'SKIPPED') => {
    if (buttonsDisabled || !secretWord) return;
    setLockedWordId(secretWord.id);
    if (kind === 'CORRECT') {
      onMarkCorrect(turn.turnId, secretWord.id);
    } else {
      onSkipWord(turn.turnId, secretWord.id);
    }
  };

  return (
    <div className="flex-1 flex flex-col px-4 py-3 sm:py-5 max-w-2xl mx-auto w-full gap-4 relative">
      {/* Top Timer & Score Strip */}
      <div className="rounded-3xl bg-slate-900/85 border border-white/10 p-4 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: teamColor }} />
              <span className="font-bold text-sm sm:text-base text-white truncate">{teamName}</span>
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {turn.clueGiverName} · Ronda {turn.roundNumber}/{room.config.totalRounds}
            </p>
          </div>

          <div
            className={`px-4 py-1.5 rounded-2xl border font-display text-3xl sm:text-4xl tabular-nums leading-none transition-transform ${
              isExpiredLocally || isCritical
                ? 'bg-rose-500/20 border-rose-400 text-rose-300 scale-105'
                : isWarning
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-slate-950/80 border-white/15 text-white'
            }`}
          >
            {isExpiredLocally ? '0' : secondsLeft}
          </div>
        </div>

        {/* Synchronized progress bar */}
        <div className="mt-3 h-2.5 w-full rounded-full bg-slate-950 overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-100 ease-linear"
            style={{
              width: `${progress * 100}%`,
              backgroundColor:
                isExpiredLocally || isCritical
                  ? '#f43f5e'
                  : isWarning
                    ? '#f59e0b'
                    : teamColor,
            }}
          />
        </div>

        {/* Compact live counters */}
        <div className="mt-2.5 flex items-center justify-between text-xs font-bold tabular-nums text-slate-300">
          <span className="text-emerald-300">{turn.correctCount} aciertos</span>
          <span className="text-amber-300">{turn.turnScore >= 0 ? `+${turn.turnScore}` : turn.turnScore} pts</span>
          <span className="text-slate-400">{turn.skippedCount} pasadas</span>
        </div>
      </div>

      {/* Disconnected clue giver alert in MULTI */}
      {!isShared && turn.clueGiverDisconnected && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-amber-100 text-sm flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            {turn.clueGiverName} se ha desconectado.
          </span>
          {isHost && (
            <button
              type="button"
              onClick={() => onReplaceClueGiver(turn.turnId)}
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reasignar narrador
            </button>
          )}
        </div>
      )}

      {/* CENTER STAGE: Authorized Clue Giver View vs Spectator View */}
      {isAuthorized ? (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div
            className={`relative rounded-3xl border p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[250px] sm:min-h-[290px] transition-colors duration-200 overflow-hidden shadow-2xl ${
              flash?.outcome === 'CORRECT'
                ? 'bg-emerald-950/75 border-emerald-400/70'
                : flash?.outcome === 'SKIPPED'
                  ? 'bg-amber-950/60 border-amber-400/50'
                  : 'bg-slate-900/90 border-white/15'
            }`}
          >
            {/* Flash badge */}
            {flash && (
              <div
                className={`absolute top-4 right-4 px-3 py-1 rounded-xl text-xs font-black tabular-nums ${
                  flash.outcome === 'CORRECT'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-amber-200'
                }`}
              >
                {flash.outcome === 'CORRECT'
                  ? `¡ACIERTO! +${flash.points}`
                  : flash.points < 0
                    ? `PASADA ${flash.points}`
                    : 'PASADA'}
              </div>
            )}

            {/* Clue Mode Header */}
            {activeModeMeta && !isExpiredLocally && (
              <div
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl border text-sm font-extrabold uppercase tracking-wider mb-4 ${activeModeMeta.bgClass} ${activeModeMeta.borderClass}`}
                style={{ color: activeModeMeta.color }}
              >
                <span className="text-lg">{activeModeMeta.icon}</span>
                <span>{activeModeMeta.label}</span>
              </div>
            )}

            {/* Secret Word (hidden immediately at 0s) */}
            {isExpiredLocally ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <AlarmClockOff className="w-14 h-14 text-rose-400" />
                <p className="font-display text-3xl sm:text-4xl text-rose-300 tracking-wide">
                  ¡TIEMPO AGOTADO!
                </p>
                <p className="text-sm text-slate-300">Calculando resumen del turno...</p>
              </div>
            ) : secretWord ? (
              <>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">
                  {secretWord.categoryLabel}
                </p>
                <h2 className="font-display text-4xl sm:text-5xl text-white leading-tight break-words max-w-full drop-shadow-md">
                  {secretWord.text}
                </h2>
                {activeModeMeta && (
                  <p className="mt-4 text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed">
                    {activeModeMeta.shortRule}
                  </p>
                )}
              </>
            ) : room.poolExhausted ? (
              <div className="flex flex-col items-center gap-2 py-4">
                <AlertTriangle className="w-10 h-10 text-amber-300" />
                <p className="text-base sm:text-lg font-extrabold text-amber-100">
                  No quedan palabras nuevas compatibles
                </p>
              </div>
            ) : (
              <p className="text-slate-400 font-semibold">Cargando palabra...</p>
            )}
          </div>

          {/* Giant Accessible Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
            <button
              type="button"
              disabled={buttonsDisabled}
              onClick={() => handleAction('CORRECT')}
              className="min-h-[68px] sm:min-h-[76px] rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-black text-xl tracking-wide inline-flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
            >
              <Check className="w-7 h-7 stroke-[3]" />
              ¡Acertada!
            </button>

            <button
              type="button"
              disabled={buttonsDisabled}
              onClick={() => handleAction('SKIPPED')}
              className="min-h-[62px] sm:min-h-[76px] rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <SkipForward className="w-6 h-6" />
              Pasar
              {room.config.skipPenalty > 0 && (
                <span className="text-xs font-bold text-rose-300 tabular-nums">
                  (-{room.config.skipPenalty})
                </span>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* Spectator / Teammate View in MULTI mode (ZERO secret word data) */
        <div className="flex-1 flex flex-col gap-4">
          <div className="rounded-3xl bg-slate-900/80 border border-white/10 p-6 sm:p-8 text-center flex flex-col items-center justify-center min-h-[220px]">
            {isExpiredLocally ? (
              <>
                <AlarmClockOff className="w-14 h-14 text-rose-400 mb-3" />
                <p className="font-display text-3xl sm:text-4xl text-rose-300">
                  ¡TIEMPO AGOTADO!
                </p>
              </>
            ) : (
              <>
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-3 border border-white/15"
                  style={{ backgroundColor: `${teamColor}25` }}
                >
                  {turn.clueGiverAvatar}
                </div>
                <p className="text-lg sm:text-xl font-extrabold text-white">
                  {turn.clueGiverName} está dando pistas
                </p>
                {activeModeMeta && (
                  <p className="mt-2 text-sm font-bold" style={{ color: activeModeMeta.color }}>
                    {activeModeMeta.icon} Modo: {activeModeMeta.label}
                  </p>
                )}
                {turn.activeCategoryLabel && (
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Categoría: {turn.activeCategoryLabel}
                  </p>
                )}
                <div className="mt-4 inline-flex items-center gap-2 text-xs text-slate-400">
                  <EyeOff className="w-4 h-4" />
                  <span>La palabra secreta solo se muestra en la pantalla de {turn.clueGiverName}.</span>
                </div>
              </>
            )}
          </div>

          {/* Live Team Scoreboard */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {room.teams.map((t) => {
              const active = t.id === turn.teamId;
              return (
                <div
                  key={t.id}
                  className={`rounded-2xl p-3 border ${
                    active ? 'bg-slate-900 border-white/30' : 'bg-slate-900/55 border-white/5'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                    <span className="text-xs font-bold text-slate-200 truncate">{t.name}</span>
                  </div>
                  <p className="text-xl font-black text-white tabular-nums mt-1">{t.score}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Host Emergency Control */}
      {isHost && !isExpiredLocally && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onForceEndTurn(turn.turnId)}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/40 text-slate-400 hover:text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <OctagonX className="w-3.5 h-3.5" />
            Terminar turno ahora
          </button>
        </div>
      )}

      {/* Dramatic Time Up Overlay */}
      {timeUpFlashActive && (
        <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-rose-950/55 backdrop-blur-xs">
          <div className="px-8 py-6 rounded-3xl bg-slate-950/95 border-2 border-rose-400 shadow-2xl text-center animate-bounce">
            <AlarmClockOff className="w-14 h-14 text-rose-400 mx-auto mb-2" />
            <p className="font-display text-4xl sm:text-5xl text-white tracking-wide">
              ¡TIEMPO AGOTADO!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
