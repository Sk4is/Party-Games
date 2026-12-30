import React, { useEffect, useState } from 'react';
import { Clock, Lock, CheckCircle2, EyeOff, Send, Smartphone } from 'lucide-react';
import { T5iRoomState } from '../../types/top5Imposible';

interface Top5QuestionViewProps {
  roomState: T5iRoomState;
  playerId: string;
  isHost: boolean;
  remainingMs: number;
  isAnswerPending: boolean;
  actions: {
    beginSharedTurn: (roundId: string, targetPlayerId: string) => void;
    submitAnswer: (roundId: string, text: string, forPlayerId?: string) => void;
  };
}

export const Top5QuestionView: React.FC<Top5QuestionViewProps> = ({
  roomState,
  playerId,
  isHost,
  remainingMs,
  isAnswerPending,
  actions,
}) => {
  const [answerText, setAnswerText] = useState('');
  const round = roomState.activeRound;

  // Reset input whenever roundId or active shared player changes
  useEffect(() => {
    setAnswerText('');
  }, [round?.roundId, round?.sharedActivePlayerId]);

  if (!round) return null;

  const isShared = roomState.config.deviceMode === 'SHARED';
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct =
    round.answerTimerSeconds > 0
      ? Math.max(0, Math.min(100, (remainingMs / (round.answerTimerSeconds * 1000)) * 100))
      : 0;
  const isUrgent = roomState.phase === 'QUESTION_ACTIVE' && secondsLeft <= 5 && secondsLeft > 0;

  // SHARED DEVICE: Privacy Handoff Screen (hides previous submissions AND hides prompt until ready)
  if (isShared && roomState.phase === 'SHARED_HANDOFF') {
    const activePlayer = roomState.players.find((p) => p.id === round.sharedActivePlayerId);
    const doneCount = round.sharedCompletedPlayerIds.length;
    const totalPlayers = round.sharedTurnOrder.length;

    return (
      <div className="max-w-lg mx-auto w-full px-4 pb-10 flex flex-col items-center justify-center min-h-[70vh]">
        <div className="w-full rounded-3xl bg-slate-900 border border-white/10 p-6 sm:p-8 text-center space-y-6 shadow-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Smartphone className="w-4 h-4" />
            Ronda {round.roundNumber} de {round.totalRounds} · Turno {doneCount + 1}/{totalPlayers}
          </div>

          <div className="w-20 h-20 mx-auto rounded-3xl bg-slate-950 border border-white/10 flex items-center justify-center text-4xl shadow-inner">
            {activePlayer?.avatar || '🎯'}
          </div>

          <div className="space-y-1.5">
            <p className="text-sm text-slate-400 font-semibold">Pásale el móvil a</p>
            <h2 className="text-3xl font-black text-white font-display">
              {activePlayer?.name || 'Siguiente jugador'}
            </h2>
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-white/5 px-4 py-3 text-xs text-slate-400 flex items-center justify-center gap-2">
            <EyeOff className="w-4 h-4 text-slate-500 shrink-0" />
            Las respuestas anteriores están ocultas para que nadie espíe.
          </div>

          {isHost && activePlayer ? (
            <button
              type="button"
              onClick={() => actions.beginSharedTurn(round.roundId, activePlayer.id)}
              className="w-full min-h-[54px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-base transition-colors shadow-lg shadow-cyan-500/20 cursor-pointer"
            >
              Soy {activePlayer.name}, mostrar pregunta
            </button>
          ) : (
            <p className="text-sm text-slate-400">
              Esperando a que el anfitrión inicie el turno...
            </p>
          )}
        </div>
      </div>
    );
  }

  const activeSharedPlayer = isShared
    ? roomState.players.find((p) => p.id === round.sharedActivePlayerId)
    : null;

  const isMyLocked = !isShared && round.mySubmissionLocked;
  const submittedCount = round.submittedPlayerIds.length;
  const totalCount = roomState.players.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnswerPending || isMyLocked) return;
    const clean = answerText.trim();
    if (!clean) return;
    if (isShared) {
      if (!activeSharedPlayer) return;
      actions.submitAnswer(round.roundId, clean, activeSharedPlayer.id);
    } else {
      actions.submitAnswer(round.roundId, clean, playerId);
    }
  };

  return (
    <div className="max-w-2xl mx-auto w-full px-4 pb-10 space-y-5">
      {/* Top round & timer bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300 min-w-0">
            <span className="text-cyan-300 whitespace-nowrap shrink-0">
              Ronda {round.roundNumber}/{round.totalRounds}
            </span>
            <span className="text-slate-600">·</span>
            <span className="truncate">
              {round.categoryEmoji} {round.categoryLabel}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 text-lg font-black tabular-nums whitespace-nowrap shrink-0 ${
              isUrgent ? 'text-rose-400' : 'text-white'
            }`}
          >
            <Clock className={`w-4 h-4 ${isUrgent ? 'text-rose-400' : 'text-cyan-400'}`} />
            {secondsLeft}s
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              isUrgent ? 'bg-rose-500' : 'bg-cyan-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Card — always compact so it stays visible above mobile keyboards */}
      <section className="rounded-3xl bg-slate-900 border border-white/10 p-5 sm:p-7 shadow-xl space-y-3">
        {isShared && activeSharedPlayer && (
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <span className="text-base">{activeSharedPlayer.avatar}</span>
            <span>Turno de {activeSharedPlayer.name}</span>
          </div>
        )}
        <h2 className="font-sans text-[19px] sm:text-2xl font-semibold sm:font-bold text-white leading-[1.35] tracking-[-0.01em]">
          {round.prompt}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          Piensa en una respuesta popular que nadie más vaya a escribir. Si alguien repite tu respuesta, ambos sumáis 0.
        </p>
      </section>

      {/* Answer Form or Locked State */}
      {isMyLocked ? (
        <section className="rounded-3xl bg-emerald-500/10 border border-emerald-400/30 p-6 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-black text-white">Respuesta bloqueada</h3>
            <p className="text-sm text-emerald-200 font-semibold">
              &ldquo;{round.mySubmittedText}&rdquo;
            </p>
            <p className="text-xs text-slate-400 flex items-center justify-center gap-1 pt-1">
              <Lock className="w-3.5 h-3.5" />
              Ya no se puede cambiar. Esperando al resto ({submittedCount}/{totalCount})...
            </p>
          </div>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              autoFocus
              maxLength={80}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Escribe tu respuesta..."
              disabled={isShared && !isHost}
              className="flex-1 min-h-[54px] px-4 rounded-2xl bg-slate-950 border border-white/15 focus:border-cyan-400 focus:outline-none text-white placeholder-slate-500 text-base font-semibold"
              autoComplete="off"
              enterKeyHint="send"
            />
            <button
              type="submit"
              disabled={!answerText.trim() || isAnswerPending || (isShared && !isHost)}
              className="min-h-[54px] px-6 rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 font-black text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              <Send className="w-4 h-4" />
              {isAnswerPending ? 'Enviando...' : 'Bloquear'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Una vez enviada, tu respuesta queda bloqueada para esta ronda.
          </p>
        </form>
      )}

      {/* Multi-device Waiting Roster (shows ONLY who locked in, never their answer!) */}
      {!isShared && (
        <section className="rounded-3xl bg-slate-900/70 border border-white/5 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>Estado de respuestas</span>
            <span className="tabular-nums text-cyan-300">
              {submittedCount}/{totalCount} listos
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {roomState.players.map((p) => {
              const locked = round.submittedPlayerIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                    locked
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                      : 'bg-slate-950/70 border-white/10 text-slate-400'
                  }`}
                >
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                  {locked ? (
                    <Lock className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <span className="text-[10px] text-slate-500">...</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
