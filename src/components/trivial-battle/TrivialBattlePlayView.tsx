import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Lock,
  Minus,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  TRIVIAL_CATEGORY_MAP,
  TRIVIAL_DIFFICULTY_LABELS,
  TRIVIAL_OPTION_LETTERS,
  type TrivialPlayer,
  type TrivialRoomState,
} from '../../types/trivialBattle';
import { trivialAudio } from './trivialAudio';

const OPTION_STYLES = [
  'bg-indigo-900/80 border-cyan-400/50 hover:bg-cyan-950/70 hover:border-cyan-300',
  'bg-indigo-900/80 border-fuchsia-400/50 hover:bg-fuchsia-950/70 hover:border-fuchsia-300',
  'bg-indigo-900/80 border-amber-400/50 hover:bg-amber-950/70 hover:border-amber-300',
  'bg-indigo-900/80 border-violet-400/50 hover:bg-violet-950/70 hover:border-violet-300',
];

const OPTION_LETTER_BADGES = [
  'bg-cyan-500 text-slate-950',
  'bg-fuchsia-500 text-white',
  'bg-amber-400 text-slate-950',
  'bg-violet-500 text-white',
];

interface TrivialBattlePlayViewProps {
  roomState: TrivialRoomState;
  playerId: string;
  isHost: boolean;
  effectiveSubmittedChoice: number | null;
  serverOffsetMs: number;
  onSubmitAnswer: (optionIndex: number) => void;
  onNextQuestion: () => void;
}

export const TrivialBattlePlayView: React.FC<TrivialBattlePlayViewProps> = ({
  roomState,
  playerId,
  isHost,
  effectiveSubmittedChoice,
  serverOffsetMs,
  onSubmitAnswer,
  onNextQuestion,
}) => {
  const [remainingMs, setRemainingMs] = useState(roomState.questionDurationMs);
  const [autoAdvanceLeftSec, setAutoAdvanceLeftSec] = useState<number | null>(null);
  const lastTickSecRef = useRef<number | null>(null);
  const lastRevealRoundRef = useRef<number>(0);

  const playerMap = useMemo(() => {
    const map = new Map<string, TrivialPlayer>();
    for (const p of roomState.players) map.set(p.id, p);
    return map;
  }, [roomState.players]);

  const isSolo = roomState.players.length === 1;
  const mePlayer = playerMap.get(playerId) ?? roomState.players[0] ?? null;

  // Synchronized QUESTION countdown timer
  useEffect(() => {
    if (roomState.phase !== 'QUESTION' || !roomState.questionDeadlineAt) {
      lastTickSecRef.current = null;
      return;
    }
    const deadline = roomState.questionDeadlineAt;
    const update = () => {
      const serverNow = Date.now() + serverOffsetMs;
      const left = Math.max(0, deadline - serverNow);
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (sec > 0 && sec <= 5 && lastTickSecRef.current !== sec) {
        lastTickSecRef.current = sec;
        trivialAudio.playTick(sec <= 2);
      }
    };
    update();
    const timer = window.setInterval(update, 80);
    return () => window.clearInterval(timer);
  }, [roomState.phase, roomState.questionDeadlineAt, roomState.currentRound, serverOffsetMs]);

  // Optional auto-advance countdown during REVEAL
  useEffect(() => {
    if (roomState.phase !== 'REVEAL' || !roomState.reveal?.autoAdvanceDeadlineAt) {
      setAutoAdvanceLeftSec(null);
      return;
    }
    const deadline = roomState.reveal.autoAdvanceDeadlineAt;
    const update = () => {
      const left = Math.max(0, deadline - (Date.now() + serverOffsetMs));
      setAutoAdvanceLeftSec(Math.ceil(left / 1000));
    };
    update();
    const timer = window.setInterval(update, 150);
    return () => window.clearInterval(timer);
  }, [roomState.phase, roomState.reveal?.autoAdvanceDeadlineAt, serverOffsetMs]);

  // Play reveal sound once per round
  useEffect(() => {
    if (roomState.phase !== 'REVEAL' || !roomState.reveal) return;
    if (lastRevealRoundRef.current === roomState.reveal.roundNumber) return;
    lastRevealRoundRef.current = roomState.reveal.roundNumber;
    const myResult = roomState.reveal.playerResults[playerId];
    if (!myResult || myResult.selectedIndex === null) {
      trivialAudio.playRevealNeutral();
    } else if (myResult.isCorrect) {
      trivialAudio.playCorrect();
    } else {
      trivialAudio.playWrong();
    }
  }, [playerId, roomState.phase, roomState.reveal]);

  // ==================== QUESTION PHASE ====================
  if (roomState.phase === 'QUESTION' && roomState.currentQuestion) {
    const q = roomState.currentQuestion;
    const catMeta = TRIVIAL_CATEGORY_MAP.get(q.category);
    const totalMs = Math.max(1, roomState.questionDurationMs);
    const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
    const displaySec = Math.ceil(remainingMs / 1000);
    const isUrgent = displaySec <= 5;
    const hasLocked = effectiveSubmittedChoice !== null;

    return (
      <div className="mx-auto w-full max-w-4xl px-3 sm:px-5 py-3 sm:py-6 space-y-4 sm:space-y-5 trivial-pop-in">
        {/* Top Meta Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-indigo-100">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-white text-sm sm:text-base">
              Pregunta {roomState.currentRound} / {roomState.totalRounds}
            </span>
            <span
              className="inline-flex items-center gap-1.5 font-semibold"
              style={{ color: catMeta?.accentColor ?? '#22d3ee' }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: catMeta?.accentColor ?? '#22d3ee' }}
              />
              {q.categoryLabel}
            </span>
            <span className="hidden sm:inline text-indigo-300/75 text-xs">
              {TRIVIAL_DIFFICULTY_LABELS[q.difficulty]}
            </span>
          </div>

          <div className="flex items-center gap-4 tabular-nums">
            {isSolo ? (
              <span className="text-indigo-200/85 text-xs sm:text-sm">
                Puntuación: <strong className="font-mono text-cyan-300">{mePlayer?.score ?? 0} pts</strong>
              </span>
            ) : (
              <span className="text-indigo-200/85 text-xs sm:text-sm">
                Respondidas: <strong className="text-cyan-300">{roomState.submittedCount}</strong> / {roomState.players.length}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-lg sm:text-xl font-extrabold ${
                isUrgent ? 'text-rose-400' : 'text-cyan-300'
              }`}
              aria-live="off"
            >
              <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
              {displaySec}s
            </span>
          </div>
        </div>

        {/* Countdown Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-950/90 border border-violet-500/20">
          <div
            className={`h-full transition-[width] duration-100 ease-linear ${
              isUrgent
                ? 'bg-gradient-to-r from-rose-500 to-orange-400'
                : 'bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-400'
            }`}
            style={{ width: `${ratio * 100}%` }}
          />
        </div>

        {/* Question Card */}
        <div className="trivial-question-stage rounded-3xl px-5 py-6 sm:px-8 sm:py-9 text-center">
          <h2 className="text-xl sm:text-3xl font-extrabold leading-snug text-white tracking-tight">
            {q.question}
          </h2>
        </div>

        {/* Locked feedback (strictly NO correctness hint) */}
        {hasLocked && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-sm font-bold text-cyan-100"
          >
            <Lock className="h-4 w-4 text-cyan-300" />
            {isSolo
              ? `Respuesta enviada (${TRIVIAL_OPTION_LETTERS[effectiveSubmittedChoice]}). Comprobando resultado…`
              : `Respuesta enviada (${TRIVIAL_OPTION_LETTERS[effectiveSubmittedChoice]}). Esperando al resto de jugadores…`}
          </div>
        )}

        {/* 2x2 Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {q.options.map((opt, idx) => {
            const isSelected = effectiveSubmittedChoice === idx;
            const disabled = hasLocked || remainingMs <= 0;
            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => {
                  trivialAudio.playLockIn();
                  onSubmitAnswer(idx);
                }}
                className={`group flex min-h-[68px] sm:min-h-[84px] w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left transition-all active:scale-[0.99] ${
                  isSelected
                    ? 'border-cyan-300 bg-cyan-500/25 shadow-lg shadow-cyan-950/60 ring-2 ring-cyan-300/40'
                    : hasLocked
                    ? 'border-violet-400/15 bg-indigo-950/50 opacity-55 cursor-not-allowed'
                    : OPTION_STYLES[idx]
                }`}
              >
                <span
                  className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl font-mono text-base sm:text-lg font-extrabold ${
                    isSelected ? 'bg-cyan-300 text-slate-950' : OPTION_LETTER_BADGES[idx]
                  }`}
                >
                  {TRIVIAL_OPTION_LETTERS[idx]}
                </span>
                <span className="flex-1 text-base sm:text-lg font-bold text-white leading-snug">
                  {opt}
                </span>
                {isSelected && (
                  <Lock className="h-5 w-5 shrink-0 text-cyan-200" aria-label="Bloqueada" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== REVEAL PHASE ====================
  if (roomState.phase === 'REVEAL' && roomState.reveal) {
    const rev = roomState.reveal;
    const myRes = rev.playerResults[playerId];
    const sortedPlayers = [...roomState.players].sort((a, b) => {
      if (a.currentRank !== b.currentRank) return a.currentRank - b.currentRank;
      return b.score - a.score;
    });

    return (
      <div className="mx-auto w-full max-w-5xl px-3 sm:px-5 py-3 sm:py-5 space-y-4 trivial-pop-in">
        {/* Reveal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-indigo-200 tabular-nums">
              Pregunta {rev.roundNumber} / {roomState.totalRounds}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Resultado
            </span>
          </div>

          {myRes && (
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-extrabold tabular-nums ${
                myRes.selectedIndex === null
                  ? 'border-slate-500/40 bg-slate-800/70 text-slate-200'
                  : myRes.isCorrect
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-rose-400/60 bg-rose-500/20 text-rose-200'
              }`}
            >
              {myRes.selectedIndex === null ? (
                <>Sin responder · +0 pts</>
              ) : myRes.isCorrect ? (
                <>
                  <Check className="h-4 w-4" />
                  ¡Correcta! +{myRes.pointsAwarded} pts
                  {myRes.speedBonus > 0 && (
                    <span className="text-xs font-semibold text-emerald-300">
                      (+{myRes.speedBonus} rapidez)
                    </span>
                  )}
                </>
              ) : (
                <>
                  <X className="h-4 w-4" />
                  Incorrecta · +0 pts
                </>
              )}
            </div>
          )}
        </div>

        {/* Question reminder */}
        <div className="trivial-question-stage rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4">
          <p className="text-xs font-semibold text-indigo-200/75 mb-1">{rev.categoryLabel}</p>
          <h2 className="text-base sm:text-xl font-extrabold text-white leading-snug">
            {rev.question}
          </h2>
        </div>

        {/* ALL 4 SQUARES VISIBLE: Correct = GREEN with ✓, Other 3 = RED with ✕ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rev.options.map((opt, idx) => {
            const isCorrect = idx === rev.correctIndex;
            const selectorIds = rev.optionSelections[idx] ?? [];
            return (
              <div
                key={idx}
                className={`flex flex-col justify-between gap-2.5 rounded-2xl border-2 p-3.5 sm:p-4 min-h-[112px] ${
                  isCorrect
                    ? 'border-emerald-400 bg-emerald-600/25 shadow-lg shadow-emerald-950/50'
                    : 'border-rose-400/80 bg-rose-600/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-extrabold ${
                        isCorrect
                          ? 'bg-emerald-400 text-emerald-950'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {TRIVIAL_OPTION_LETTERS[idx]}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm sm:text-base font-extrabold text-white leading-snug">
                        {opt}
                      </span>
                      <span
                        className={`mt-0.5 inline-flex items-center gap-1 text-xs font-bold ${
                          isCorrect ? 'text-emerald-200' : 'text-rose-200'
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Correcta
                          </>
                        ) : (
                          <>
                            <X className="h-3.5 w-3.5" />
                            Incorrecta
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {!isSolo && (
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold tabular-nums ${
                        isCorrect
                          ? 'bg-emerald-950/70 text-emerald-200'
                          : 'bg-rose-950/70 text-rose-200'
                      }`}
                    >
                      {selectorIds.length}
                    </span>
                  )}
                </div>

                {/* Exact player chips inside the square they chose */}
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/15">
                  {selectorIds.length === 0 ? (
                    <span className="text-xs italic text-white/60">
                      Nadie eligió esta opción
                    </span>
                  ) : (
                    selectorIds.map((pid) => {
                      const p = playerMap.get(pid);
                      const label = p?.name ?? rev.playerResults[pid]?.name ?? pid;
                      const res = rev.playerResults[pid];
                      return (
                        <span
                          key={pid}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold border ${
                            pid === playerId
                              ? 'bg-white text-slate-950 border-white'
                              : isCorrect
                              ? 'bg-emerald-950/80 text-emerald-100 border-emerald-300/40'
                              : 'bg-rose-950/80 text-rose-100 border-rose-300/35'
                          }`}
                        >
                          {p?.avatar && <span className="text-[11px]">{p.avatar}</span>}
                          <span className="max-w-[120px] truncate">{label}</span>
                          {isCorrect && res && res.pointsAwarded > 0 && (
                            <span className="font-mono text-[10px] opacity-85 tabular-nums">
                              +{res.pointsAwarded}
                            </span>
                          )}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Unanswered Players — clearly separated, NEVER placed in an incorrect square */}
        {rev.unansweredPlayerIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-500/40 bg-slate-900/75 px-4 py-2.5 text-xs sm:text-sm">
            {isSolo ? (
              <span className="font-bold text-slate-200">
                Tiempo agotado · No respondiste a esta pregunta
              </span>
            ) : (
              <>
                <span className="font-bold text-slate-200">Sin responder:</span>
                {rev.unansweredPlayerIds.map((pid) => {
                  const p = playerMap.get(pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 border border-slate-500/40 px-2.5 py-0.5 text-xs font-bold text-slate-200"
                    >
                      {p?.avatar && <span>{p.avatar}</span>}
                      {p?.name ?? pid}
                    </span>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Explanation + Compact Leaderboard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 trivial-glass rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              Explicación
            </h3>
            <p className="text-sm text-indigo-50/90 leading-relaxed">{rev.explanation}</p>
            {rev.source && (
              <p className="text-xs text-indigo-300/70">Fuente: {rev.source}</p>
            )}
          </div>

          <div className="lg:col-span-7 trivial-glass rounded-2xl p-4">
            {isSolo && mePlayer ? (
              (() => {
                const answeredTotal = mePlayer.correctCount + mePlayer.wrongCount + mePlayer.unansweredCount;
                const accuracyPct =
                  answeredTotal > 0 ? Math.round((mePlayer.correctCount / answeredTotal) * 100) : 0;
                const avgSec =
                  mePlayer.answeredCount > 0
                    ? `${(mePlayer.totalResponseTimeMs / mePlayer.answeredCount / 1000).toFixed(1)} s`
                    : '—';
                const roundSec =
                  myRes && myRes.responseTimeMs !== null
                    ? `${(myRes.responseTimeMs / 1000).toFixed(1)} s`
                    : '—';
                const progressPct = Math.min(
                  100,
                  Math.max(0, Math.round((rev.roundNumber / Math.max(1, roomState.totalRounds)) * 100))
                );

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
                        Tu progreso
                      </h3>
                      <span className="text-[11px] font-semibold text-indigo-200/75 tabular-nums">
                        {rev.roundNumber} / {roomState.totalRounds} completadas
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                          style={{
                            backgroundColor: `${mePlayer.color}33`,
                            border: `1.5px solid ${mePlayer.color}`,
                          }}
                        >
                          {mePlayer.avatar}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-extrabold text-white">
                            {mePlayer.name}
                          </span>
                          <span className="block text-[11px] text-cyan-200/80 tabular-nums">
                            Esta ronda:{' '}
                            <strong
                              className={
                                (myRes?.pointsAwarded ?? 0) > 0 ? 'text-emerald-300' : 'text-slate-300'
                              }
                            >
                              +{myRes?.pointsAwarded ?? 0} pts
                            </strong>
                            {myRes?.responseTimeMs !== null && myRes?.responseTimeMs !== undefined && (
                              <span className="text-indigo-200/75"> · {roundSec}</span>
                            )}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-2xl font-black text-cyan-300 tabular-nums shrink-0">
                        {mePlayer.score}
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-950/90 border border-violet-500/20">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-400 transition-[width] duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                      <div className="rounded-xl bg-indigo-950/65 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-emerald-300">
                          {mePlayer.correctCount}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Aciertos
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/65 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-rose-300">
                          {mePlayer.wrongCount}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Fallos
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/65 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-white">
                          {accuracyPct}%
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Precisión
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/65 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-cyan-200">
                          {avgSec}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Media
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
                    Clasificación actualizada
                  </h3>
                  <span className="text-[11px] font-semibold text-indigo-200/70">
                    Puntos de ronda y posición
                  </span>
                </div>
                <ul className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {sortedPlayers.map((p) => {
                    const res = rev.playerResults[p.id];
                    const isTopRound = rev.topScorerIds.includes(p.id);
                    const delta = res?.rankDelta ?? 0;
                    return (
                      <li
                        key={p.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-sm ${
                          p.id === playerId
                            ? 'border-cyan-400/60 bg-cyan-500/15'
                            : isTopRound
                            ? 'border-amber-400/45 bg-amber-500/10'
                            : 'border-violet-400/15 bg-indigo-950/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 font-mono text-xs font-extrabold text-indigo-200 tabular-nums">
                            #{p.currentRank}
                          </span>
                          <span className="text-base">{p.avatar}</span>
                          <span className="truncate font-bold text-white">{p.name}</span>
                          {isTopRound && (
                            <Trophy
                              className="h-3.5 w-3.5 shrink-0 text-amber-300"
                              aria-label="Mejor de la ronda"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                          <span
                            className={`text-xs font-bold ${
                              (res?.pointsAwarded ?? 0) > 0 ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                          >
                            +{res?.pointsAwarded ?? 0}
                          </span>
                          <span className="w-9 inline-flex items-center justify-end gap-0.5 text-[11px] font-bold">
                            {delta > 0 ? (
                              <span className="text-emerald-400 inline-flex items-center">
                                <TrendingUp className="h-3 w-3" />
                                {delta}
                              </span>
                            ) : delta < 0 ? (
                              <span className="text-rose-400 inline-flex items-center">
                                <TrendingDown className="h-3 w-3" />
                                {Math.abs(delta)}
                              </span>
                            ) : (
                              <Minus className="h-3 w-3 text-slate-400" />
                            )}
                          </span>
                          <span className="w-14 text-right font-mono font-extrabold text-white">
                            {p.score}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>

        {/* Host Next Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs sm:text-sm text-indigo-200/85 tabular-nums">
            {autoAdvanceLeftSec !== null ? (
              <span>Avance automático en <strong className="text-cyan-300">{autoAdvanceLeftSec}s</strong></span>
            ) : !isHost ? (
              <span>Esperando a que quien dirige la sala pase a la siguiente pregunta…</span>
            ) : null}
          </div>

          {isHost && (
            <button
              type="button"
              onClick={onNextQuestion}
              className="inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm sm:text-base font-extrabold text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 transition-all shadow-lg shadow-violet-950/60"
            >
              {rev.isLastQuestion
                ? isSolo
                  ? 'Ver resumen final'
                  : 'Ver podio final'
                : 'Siguiente pregunta'}
              <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
};
