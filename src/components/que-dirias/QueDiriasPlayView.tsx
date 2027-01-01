import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  HelpCircle,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { QdRoomState } from '../../types/queDirias';
import { qdAudio } from './queDiriasAudio';

interface QueDiriasPlayViewProps {
  roomState: QdRoomState;
  playerId: string;
  isHost: boolean;
  pendingChoice: number | null;
  serverOffsetMs: number;
  onSubmitAnswer: (optionIndex: 0 | 1) => void;
  onNextQuestion: () => void;
  onLeave: () => void;
}

export const QueDiriasPlayView: React.FC<QueDiriasPlayViewProps> = ({
  roomState,
  playerId,
  isHost,
  pendingChoice,
  serverOffsetMs,
  onSubmitAnswer,
  onNextQuestion,
  onLeave,
}) => {
  const [remainingMs, setRemainingMs] = useState(roomState.questionDurationMs);
  const [muted, setMuted] = useState(qdAudio.isMuted());
  const lastRevealSoundRef = useRef<number>(0);

  const isQuestion = roomState.phase === 'QUESTION' && roomState.currentQuestion !== null;
  const isReveal = roomState.phase === 'REVEAL' && roomState.reveal !== null;
  const isSolo = roomState.players.length === 1;

  // Authoritative countdown synced to server deadline
  useEffect(() => {
    if (!isQuestion || !roomState.questionDeadlineAt) return;
    const deadline = roomState.questionDeadlineAt;
    const tick = () => {
      const serverNow = Date.now() + serverOffsetMs;
      setRemainingMs(Math.max(0, deadline - serverNow));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isQuestion, roomState.questionDeadlineAt, serverOffsetMs]);

  // Audio cue when reveal lands
  useEffect(() => {
    if (!isReveal || !roomState.reveal) return;
    if (lastRevealSoundRef.current === roomState.reveal.roundNumber) return;
    lastRevealSoundRef.current = roomState.reveal.roundNumber;
    const mine = roomState.reveal.playerResults[playerId];
    if (mine?.isCorrect) qdAudio.correct();
    else qdAudio.wrong();
  }, [isReveal, roomState.reveal, playerId]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    qdAudio.setMuted(next);
  };

  const progressPct = useMemo(() => {
    if (!isQuestion || roomState.questionDurationMs <= 0) return 0;
    return Math.max(0, Math.min(100, (remainingMs / roomState.questionDurationMs) * 100));
  }, [isQuestion, remainingMs, roomState.questionDurationMs]);

  const remainingSec = Math.ceil(remainingMs / 1000);
  const playerMap = useMemo(
    () => new Map(roomState.players.map((p) => [p.id, p])),
    [roomState.players]
  );

  const activeChoice = pendingChoice ?? roomState.mySubmittedChoice;
  const hasLocked = activeChoice !== null;

  const q = isQuestion ? roomState.currentQuestion! : roomState.reveal!;
  const isHigherLower = q.type === 'higher_lower';

  const handlePick = (idx: 0 | 1) => {
    if (!isQuestion || hasLocked) return;
    qdAudio.tap();
    onSubmitAnswer(idx);
  };

  const ranking = useMemo(
    () =>
      [...roomState.players].sort((a, b) => {
        if (a.currentRank !== b.currentRank) return a.currentRank - b.currentRank;
        return b.score - a.score;
      }),
    [roomState.players]
  );

  const myReveal = isReveal ? roomState.reveal!.playerResults[playerId] : undefined;

  return (
    <div className="qd-shell qd-arena-bg text-white flex flex-col px-3 sm:px-6 qd-safe-top qd-safe-bottom">
      {/* Top minimal bar */}
      <header className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3 py-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display font-black text-base sm:text-lg text-white tabular-nums whitespace-nowrap">
            {roomState.currentRound} / {roomState.totalRounds}
          </span>
          <span className="text-xs font-semibold text-violet-200/80 truncate">
            {q.categoryLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isQuestion && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-display font-black text-base tabular-nums ${
                remainingSec <= 5
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  : 'bg-white/[0.08] border-white/15 text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              {remainingSec}s
            </div>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-violet-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Countdown bar */}
      {isQuestion && (
        <div className="w-full max-w-4xl mx-auto h-2 rounded-full bg-white/10 overflow-hidden mb-3 shrink-0">
          <div
            className={`h-full rounded-full transition-[width] duration-100 linear ${
              remainingSec <= 5
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-indigo-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Main vertical stage */}
      <main className="flex-1 w-full max-w-4xl mx-auto flex flex-col gap-3 sm:gap-4 min-h-0">
        {/* Question card */}
        <section className="qd-stage rounded-3xl px-5 py-6 sm:px-8 sm:py-8 flex flex-col items-center justify-center text-center gap-3 shrink-0">
          <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-violet-200/85">
            {isHigherLower ? '¿MAYOR O MENOR?' : '¿SÍ O NO?'}
          </span>
          <h1
            className="font-display font-black text-white leading-tight text-balance"
            style={{ fontSize: 'clamp(1.35rem, 4.2vw, 2.35rem)' }}
          >
            {q.question}
          </h1>
          {isQuestion && !isSolo && (
            <span className="text-xs font-semibold text-violet-200/75 tabular-nums">
              {hasLocked
                ? `Respuesta bloqueada · ${roomState.submittedCount}/${roomState.players.length} respondieron`
                : `${roomState.submittedCount}/${roomState.players.length} respondieron`}
            </span>
          )}
          {isQuestion && isSolo && hasLocked && (
            <span className="text-xs font-semibold text-violet-200/80">
              Comprobando respuesta...
            </span>
          )}
        </section>

        {/* Two HUGE tactile choice buttons */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 flex-1 min-h-[260px] sm:min-h-[300px]">
          {([0, 1] as const).map((idx) => {
            const label = q.options[idx];
            const isSelectedByMe = isQuestion
              ? activeChoice === idx
              : roomState.reveal!.playerResults[playerId]?.selectedIndex === idx;
            const isCorrect = isReveal && roomState.reveal!.correctAnswer === idx;
            const isWrongSelected = isReveal && !isCorrect && isSelectedByMe;

            const baseGradient =
              idx === 0
                ? 'bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700'
                : 'bg-gradient-to-br from-fuchsia-600 via-pink-600 to-rose-700';

            const stateClass = isReveal
              ? isCorrect
                ? 'bg-gradient-to-br from-emerald-500 to-emerald-700 qd-choice-correct'
                : isWrongSelected
                ? 'bg-gradient-to-br from-rose-600 to-red-800 qd-choice-wrong opacity-95'
                : 'bg-gradient-to-br from-slate-800 to-slate-900 opacity-55'
              : `${baseGradient} ${isSelectedByMe ? 'qd-choice-selected' : hasLocked ? 'opacity-45' : 'hover:brightness-110'}`;

            const chosenPlayers = isReveal
              ? roomState.reveal!.optionSelections[idx]
                  .map((id) => playerMap.get(id))
                  .filter(Boolean)
              : [];

            return (
              <button
                key={idx}
                type="button"
                disabled={!isQuestion || hasLocked}
                onClick={() => handlePick(idx)}
                className={`qd-choice-btn relative rounded-3xl p-5 sm:p-6 flex flex-col items-center justify-center gap-3 text-white border border-white/20 cursor-pointer disabled:cursor-default ${stateClass}`}
              >
                <div className="flex items-center gap-3">
                  {isReveal ? (
                    isCorrect ? (
                      <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-emerald-100 shrink-0" />
                    ) : isWrongSelected ? (
                      <XCircle className="w-8 h-8 sm:w-10 sm:h-10 text-rose-100 shrink-0" />
                    ) : null
                  ) : isHigherLower ? (
                    idx === 0 ? (
                      <ArrowUp className="w-8 h-8 sm:w-10 sm:h-10 text-white/90 shrink-0" />
                    ) : (
                      <ArrowDown className="w-8 h-8 sm:w-10 sm:h-10 text-white/90 shrink-0" />
                    )
                  ) : null}
                  <span
                    className="font-display font-black tracking-wide leading-none"
                    style={{ fontSize: 'clamp(2.1rem, 7vw, 3.8rem)' }}
                  >
                    {label}
                  </span>
                </div>

                {isQuestion && isSelectedByMe && (
                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white/95">
                    Tu elección
                  </span>
                )}

                {isReveal && (
                  <div className="w-full pt-2 flex flex-wrap items-center justify-center gap-1.5">
                    {chosenPlayers.length > 0 ? (
                      chosenPlayers.map((p) => (
                        <span
                          key={p!.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/35 border border-white/20 text-xs font-bold text-white"
                        >
                          <span>{p!.avatar}</span>
                          <span className="max-w-[110px] truncate">{p!.name}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-semibold text-white/70">Nadie eligió esta opción</span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </section>

        {/* Reveal explanation + unanswered + ranking + host next button */}
        {isReveal && roomState.reveal && (
          <section className="qd-glass rounded-3xl p-4 sm:p-5 space-y-4 shrink-0">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="space-y-1 flex-1 min-w-[200px]">
                <div className="flex items-center gap-2 text-sm font-extrabold">
                  {myReveal?.isCorrect ? (
                    <span className="text-emerald-300 flex items-center gap-1.5 tabular-nums">
                      <CheckCircle2 className="w-4 h-4" />
                      ¡Acierto! +{myReveal.pointsAwarded} pts
                      {myReveal.speedBonus > 0 ? ` (+${myReveal.speedBonus} rapidez)` : ''}
                    </span>
                  ) : myReveal?.selectedIndex === null ? (
                    <span className="text-amber-300 flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4" />
                      Sin respuesta · 0 pts
                    </span>
                  ) : (
                    <span className="text-rose-300 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4" />
                      No era esa · 0 pts
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-violet-50 leading-snug">
                  {roomState.reveal.explanation}
                </p>
              </div>

              {isHost ? (
                <button
                  type="button"
                  onClick={onNextQuestion}
                  className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 hover:brightness-110 text-white font-display font-black text-base tracking-wide flex items-center gap-2 cursor-pointer shadow-lg shrink-0"
                >
                  {roomState.reveal.isLastQuestion ? 'VER RESULTADOS' : 'SIGUIENTE'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <span className="text-xs font-semibold text-violet-200/80 self-center">
                  Esperando al anfitrión...
                </span>
              )}
            </div>

            {roomState.reveal.unansweredPlayerIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/90 pt-1 border-t border-white/10">
                <span className="font-bold uppercase tracking-wider">Sin respuesta:</span>
                {roomState.reveal.unansweredPlayerIds.map((id) => {
                  const p = playerMap.get(id);
                  if (!p) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/30 font-semibold"
                    >
                      <span>{p.avatar}</span>
                      {p.name}
                    </span>
                  );
                })}
              </div>
            )}

            {!isSolo && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-200/80 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                  Clasificación
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ranking.map((p) => {
                    const pr = roomState.reveal!.playerResults[p.id];
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-sm ${
                          p.id === playerId
                            ? 'bg-violet-500/20 border-violet-400/50'
                            : 'bg-white/[0.04] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-display font-black text-violet-200 w-6 text-center tabular-nums">
                            {p.currentRank}º
                          </span>
                          <span>{p.avatar}</span>
                          <span className="font-bold text-white truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          {pr && pr.pointsAwarded > 0 && (
                            <span className="text-xs font-bold text-emerald-300">+{pr.pointsAwarded}</span>
                          )}
                          <span className="font-display font-black text-white">{p.score}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
