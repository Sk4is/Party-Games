import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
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

interface OptionTheme {
  gradient: string;
  text: string;
  badge: string;
  shapeColor: string;
  border: string;
}

/**
 * Distinct high-contrast color themes for the 4 permanent 2×2 answer squares:
 * A = Vibrant Red, B = Bright Blue, C = Golden Yellow (dark ink for WCAG AA), D = Rich Green
 */
const OPTION_THEMES: OptionTheme[] = [
  {
    gradient: 'bg-gradient-to-br from-[#ef4444] via-[#dc2626] to-[#b91c1c]',
    text: 'text-white',
    badge: 'bg-black/25 text-white border border-white/25',
    shapeColor: 'text-white',
    border: 'border-red-300/45',
  },
  {
    gradient: 'bg-gradient-to-br from-[#3b82f6] via-[#2563eb] to-[#1d4ed8]',
    text: 'text-white',
    badge: 'bg-black/25 text-white border border-white/25',
    shapeColor: 'text-white',
    border: 'border-sky-300/45',
  },
  {
    gradient: 'bg-gradient-to-br from-[#fde047] via-[#facc15] to-[#eab308]',
    text: 'text-slate-950',
    badge: 'bg-slate-950/15 text-slate-950 border border-slate-950/25',
    shapeColor: 'text-slate-950',
    border: 'border-amber-200/80',
  },
  {
    gradient: 'bg-gradient-to-br from-[#22c55e] via-[#16a34a] to-[#047857]',
    text: 'text-white',
    badge: 'bg-black/25 text-white border border-white/25',
    shapeColor: 'text-white',
    border: 'border-emerald-300/45',
  },
];

const OptionShape: React.FC<{ index: number; className?: string }> = ({ index, className = 'h-5 w-5' }) => {
  switch (index) {
    case 0:
      // Triangle (A)
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 3.2L21.2 19.6H2.8L12 3.2Z" />
        </svg>
      );
    case 1:
      // Diamond (B)
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
        </svg>
      );
    case 2:
      // Circle (C)
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="8.6" />
        </svg>
      );
    default:
      // Square (D)
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="2.6" />
        </svg>
      );
  }
};

function getQuestionTextClass(text: string): string {
  const len = text.length;
  if (len <= 50) return 'text-[clamp(1.6rem,5.8vw,2.85rem)] leading-[1.12]';
  if (len <= 90) return 'text-[clamp(1.38rem,4.9vw,2.45rem)] leading-[1.18]';
  if (len <= 135) return 'text-[clamp(1.18rem,4vw,2rem)] leading-[1.22]';
  return 'text-[clamp(1.02rem,3.3vw,1.6rem)] leading-snug';
}

function getActiveOptionTextClass(text: string): string {
  const len = text.length;
  if (len <= 16) return 'text-[clamp(1.22rem,4.6vw,1.85rem)] leading-[1.14]';
  if (len <= 32) return 'text-[clamp(1.05rem,3.9vw,1.5rem)] leading-[1.2]';
  if (len <= 54) return 'text-[clamp(0.95rem,3.3vw,1.28rem)] leading-snug';
  return 'text-[clamp(0.84rem,2.9vw,1.1rem)] leading-snug';
}

function getOptionTextClass(text: string): string {
  const len = text.length;
  if (len <= 18) return 'text-[1.05rem] sm:text-xl leading-tight';
  if (len <= 38) return 'text-[0.95rem] sm:text-lg leading-snug';
  return 'text-[0.82rem] sm:text-base leading-snug';
}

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
      <div className="mx-auto flex w-full max-w-4xl flex-1 min-h-0 flex-col gap-2.5 sm:gap-3.5 px-2.5 sm:px-5 pt-2 sm:pt-3.5 pb-1 sm:pb-2 trivial-pop-in">
        {/* 1. Compact Top Meta Strip + Countdown Bar */}
        <div className="shrink-0 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-indigo-100">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <span className="shrink-0 font-mono tabular-nums text-white text-sm sm:text-base font-extrabold">
                {roomState.currentRound} / {roomState.totalRounds}
              </span>
              <span
                className="inline-flex min-w-0 items-center gap-1.5 font-semibold truncate"
                style={{ color: catMeta?.accentColor ?? '#22d3ee' }}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: catMeta?.accentColor ?? '#22d3ee' }}
                />
                <span className="truncate">{q.categoryLabel}</span>
              </span>
              <span className="hidden sm:inline shrink-0 text-indigo-300/75 text-xs">
                · {TRIVIAL_DIFFICULTY_LABELS[q.difficulty]}
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0 tabular-nums">
              {isSolo ? (
                <span className="text-indigo-200/85 text-xs sm:text-sm">
                  <strong className="font-mono text-cyan-300">{mePlayer?.score ?? 0}</strong> pts
                </span>
              ) : (
                <span className="text-indigo-200/85 text-xs sm:text-sm">
                  <strong className="text-cyan-300">{roomState.submittedCount}</strong>/{roomState.players.length}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 font-mono text-lg sm:text-2xl font-black leading-none ${
                  isUrgent ? 'text-rose-400' : 'text-cyan-300'
                }`}
                aria-live="off"
              >
                <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
                {displaySec}s
              </span>
            </div>
          </div>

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
        </div>

        {/* 2. Large Prominent Question Card (~22% of real viewport height, grows naturally for long copy) */}
        <div className="trivial-question-stage trivial-question-box shrink-0 flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl px-4 py-4 sm:px-8 sm:py-6 text-center">
          <h2
            className={`font-extrabold text-white tracking-tight text-balance break-words [overflow-wrap:anywhere] ${getQuestionTextClass(
              q.question
            )}`}
          >
            {q.question}
          </h2>
        </div>

        {/* Compact locked-answer status (strictly NO premature correctness hint) */}
        {hasLocked && (
          <div
            role="status"
            className="shrink-0 flex items-center justify-center gap-2 rounded-2xl border border-cyan-300/45 bg-cyan-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-cyan-50"
          >
            <Lock className="h-4 w-4 shrink-0 text-cyan-300" />
            <span>
              Respuesta enviada ({TRIVIAL_OPTION_LETTERS[effectiveSubmittedChoice]})
              {isSolo ? ' · Comprobando…' : ' · Esperando al resto…'}
            </span>
          </div>
        )}

        {/* 3. Expanding 2×2 Colorful Answer Grid filling ALL remaining available height */}
        <div
          className="trivial-answers-grid grid flex-1 min-h-0 grid-cols-2 gap-2.5 sm:gap-4"
          role="group"
          aria-label="Opciones de respuesta"
        >
          {q.options.map((opt, idx) => {
            const theme = OPTION_THEMES[idx] ?? OPTION_THEMES[0];
            const isSelected = effectiveSubmittedChoice === idx;
            const disabled = hasLocked || remainingMs <= 0;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => {
                  trivialAudio.playLockIn();
                  onSubmitAnswer(idx);
                }}
                className={`trivial-tile relative flex h-full min-h-0 w-full flex-col items-center justify-between rounded-2xl sm:rounded-3xl border-2 px-3 py-3 sm:px-5 sm:py-4 text-center overflow-hidden ${
                  theme.gradient
                } ${theme.border} ${theme.text} ${
                  isSelected
                    ? 'trivial-tile-selected scale-[1.01]'
                    : hasLocked
                    ? 'opacity-40 cursor-not-allowed'
                    : 'hover:brightness-105 cursor-pointer'
                }`}
              >
                {/* Top row: Letter label + distinctive geometric symbol */}
                <div className="flex w-full shrink-0 items-center justify-between gap-2">
                  <span
                    className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm sm:text-base font-black ${theme.badge}`}
                  >
                    {TRIVIAL_OPTION_LETTERS[idx]}
                  </span>

                  {isSelected ? (
                    <span
                      className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl ${theme.badge}`}
                      aria-label="Respuesta bloqueada"
                    >
                      <Lock className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>
                  ) : (
                    <OptionShape
                      index={idx}
                      className={`h-6 w-6 sm:h-7 sm:w-7 shrink-0 opacity-95 ${theme.shapeColor}`}
                    />
                  )}
                </div>

                {/* Centered readable option text */}
                <div className="flex flex-1 min-h-0 w-full items-center justify-center px-0.5 py-1.5">
                  <span
                    className={`font-extrabold tracking-tight text-balance break-words [overflow-wrap:anywhere] ${getActiveOptionTextClass(
                      opt
                    )}`}
                  >
                    {opt}
                  </span>
                </div>

                {/* Bottom balance spacer keeps copy centered visually in tall tiles */}
                <div className="h-2 sm:h-3 w-full shrink-0" aria-hidden="true" />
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
      <MotionConfig reducedMotion="user">
        <div className="mx-auto w-full max-w-3xl lg:max-w-4xl px-3 sm:px-5 pt-2.5 sm:pt-5 pb-6 space-y-3 sm:space-y-4 overflow-x-hidden trivial-pop-in">
          {/* 1. Compact Round & Result Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-sm sm:text-base font-extrabold text-white tabular-nums">
                {rev.roundNumber} / {roomState.totalRounds}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Resultado
              </span>
            </div>

            {myRes && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-extrabold tabular-nums ${
                  myRes.selectedIndex === null
                    ? 'border-slate-500/50 bg-slate-800/80 text-slate-200'
                    : myRes.isCorrect
                    ? 'border-emerald-300/70 bg-emerald-600/30 text-emerald-100'
                    : 'border-rose-300/70 bg-rose-600/30 text-rose-100'
                }`}
              >
                {myRes.selectedIndex === null ? (
                  <>Sin responder · +0 pts</>
                ) : myRes.isCorrect ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" />
                    <span>¡Correcta! +{myRes.pointsAwarded} pts</span>
                    {myRes.speedBonus > 0 && (
                      <span className="hidden sm:inline text-xs font-semibold text-emerald-200">
                        (+{myRes.speedBonus} rapidez)
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4 shrink-0" />
                    <span>Incorrecta · +0 pts</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 2. Large Question Card */}
          <div className="trivial-question-stage rounded-3xl px-4 py-4 sm:px-7 sm:py-6 text-center">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-200/75 mb-1.5">
              {rev.categoryLabel}
            </p>
            <h2
              className={`font-extrabold text-white tracking-tight text-balance break-words [overflow-wrap:anywhere] ${getQuestionTextClass(
                rev.question
              )}`}
            >
              {rev.question}
            </h2>
          </div>

          {/* 3. SAME Permanent 2×2 Answer Grid: Correct = GREEN ✓, Incorrect = RED ✕ */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5" role="group" aria-label="Resultados por opción">
            {rev.options.map((opt, idx) => {
              const isCorrect = idx === rev.correctIndex;
              const selectorIds = rev.optionSelections[idx] ?? [];
              return (
                <div
                  key={idx}
                  className={`trivial-reveal-pop flex min-h-[136px] sm:min-h-[158px] flex-col justify-between gap-2 rounded-2xl sm:rounded-3xl border-2 p-2.5 sm:p-4 text-white overflow-hidden ${
                    isCorrect
                      ? 'trivial-tile-correct border-emerald-200 bg-gradient-to-br from-emerald-600 via-emerald-600 to-green-700'
                      : 'trivial-tile-wrong border-rose-300/80 bg-gradient-to-br from-rose-600 via-red-600 to-red-700'
                  }`}
                >
                  {/* Top row: Letter + shape + check/cross + count */}
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs sm:text-sm font-black ${
                          isCorrect
                            ? 'bg-white text-emerald-900'
                            : 'bg-black/25 text-white border border-white/25'
                        }`}
                      >
                        {TRIVIAL_OPTION_LETTERS[idx]}
                      </span>
                      <OptionShape index={idx} className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 opacity-90" />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isSolo && (
                        <span className="rounded-md bg-black/25 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums">
                          {selectorIds.length}
                        </span>
                      )}
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          isCorrect ? 'bg-white text-emerald-700' : 'bg-black/30 text-white'
                        }`}
                        aria-label={isCorrect ? 'Correcta' : 'Incorrecta'}
                      >
                        {isCorrect ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <X className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </div>
                  </div>

                  {/* Option text */}
                  <div className="flex flex-1 items-center justify-center text-center py-0.5">
                    <span
                      className={`font-extrabold text-white text-balance break-words [overflow-wrap:anywhere] ${getOptionTextClass(
                        opt
                      )}`}
                    >
                      {opt}
                    </span>
                  </div>

                  {/* Player chips who chose this tile */}
                  <div className="flex flex-wrap items-center justify-center gap-1 border-t border-white/25 pt-1.5 min-h-[28px]">
                    {selectorIds.length === 0 ? (
                      <span className="text-[11px] italic text-white/80 text-center leading-tight">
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
                            className={`inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                              pid === playerId
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'bg-black/30 text-white border border-white/20'
                            }`}
                          >
                            {p?.avatar && <span className="text-[11px] leading-none shrink-0">{p.avatar}</span>}
                            <span className="max-w-[84px] sm:max-w-[118px] truncate">{label}</span>
                            {isCorrect && res && res.pointsAwarded > 0 && (
                              <span className="font-mono text-[10px] opacity-85 tabular-nums shrink-0">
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

          {/* Unanswered Players — clearly separated, NEVER placed inside an incorrect tile */}
          {rev.unansweredPlayerIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-500/45 bg-slate-900/80 px-3.5 py-2.5 text-xs sm:text-sm">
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
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 border border-slate-500/40 px-2 py-0.5 text-xs font-bold text-slate-100"
                      >
                        {p?.avatar && <span>{p.avatar}</span>}
                        <span className="max-w-[110px] truncate">{p?.name ?? pid}</span>
                      </span>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* 4. Short Explanation Card */}
          <div className="trivial-glass rounded-2xl p-4 space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              Explicación
            </h3>
            <p className="text-sm sm:text-[15px] text-indigo-50/95 leading-relaxed">{rev.explanation}</p>
            {rev.source && (
              <p className="text-xs text-indigo-300/75 pt-0.5">Fuente: {rev.source}</p>
            )}
          </div>

          {/* 5. Updated Leaderboard (or Solo Progress) Directly Below */}
          <div className="trivial-glass rounded-2xl p-4">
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
                      <span className="text-xs font-semibold text-indigo-200/80 tabular-nums">
                        {rev.roundNumber} / {roomState.totalRounds} completadas
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/40 bg-cyan-500/12 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                          style={{
                            backgroundColor: `${mePlayer.color}33`,
                            border: `1.5px solid ${mePlayer.color}`,
                          }}
                        >
                          {mePlayer.avatar}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-sm sm:text-base font-extrabold text-white">
                            {mePlayer.name}
                          </span>
                          <span className="block text-xs text-cyan-100/85 tabular-nums">
                            Ronda:{' '}
                            <strong
                              className={
                                (myRes?.pointsAwarded ?? 0) > 0 ? 'text-emerald-300' : 'text-slate-300'
                              }
                            >
                              +{myRes?.pointsAwarded ?? 0}
                            </strong>
                            {myRes?.responseTimeMs !== null && myRes?.responseTimeMs !== undefined && (
                              <span className="text-indigo-200/80"> · {roundSec}</span>
                            )}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-2xl font-black text-cyan-300 tabular-nums shrink-0">
                        {mePlayer.score} <span className="text-xs font-bold text-indigo-200/80">pts</span>
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-950/90 border border-violet-500/20">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-400 transition-[width] duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                      <div className="rounded-xl bg-indigo-950/70 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-emerald-300">
                          {mePlayer.correctCount}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Aciertos
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/70 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-rose-300">
                          {mePlayer.wrongCount}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Fallos
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/70 border border-violet-400/15 py-2 px-1">
                        <span className="block font-mono text-base font-extrabold text-white">
                          {accuracyPct}%
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-200/75">
                          Precisión
                        </span>
                      </div>
                      <div className="rounded-xl bg-indigo-950/70 border border-violet-400/15 py-2 px-1">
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
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-fuchsia-300">
                    Clasificación actualizada
                  </h3>
                  <span className="text-[11px] font-semibold text-indigo-200/75">
                    Ronda · Total
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {sortedPlayers.map((p) => {
                    const res = rev.playerResults[p.id];
                    const isMe = p.id === playerId;
                    const isTopRound = rev.topScorerIds.includes(p.id);
                    const delta = res?.rankDelta ?? 0;
                    const roundPts = res?.pointsAwarded ?? 0;

                    return (
                      <motion.li
                        key={p.id}
                        layout="position"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                          isMe
                            ? 'border-cyan-300/70 bg-cyan-500/18'
                            : isTopRound
                            ? 'border-amber-300/55 bg-amber-500/12'
                            : 'border-violet-400/15 bg-indigo-950/65'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 shrink-0 font-mono text-xs sm:text-sm font-black tabular-nums ${
                              p.currentRank === 1
                                ? 'text-amber-300'
                                : isMe
                                ? 'text-cyan-200'
                                : 'text-indigo-200'
                            }`}
                          >
                            #{p.currentRank}
                          </span>
                          <span className="text-base shrink-0 leading-none">{p.avatar}</span>
                          <span className="truncate font-bold text-white">{p.name}</span>
                          {isTopRound && (
                            <Trophy
                              className="h-3.5 w-3.5 shrink-0 text-amber-300"
                              aria-label="Mejor de la ronda"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3 shrink-0 tabular-nums">
                          <span
                            className={`text-xs font-extrabold ${
                              roundPts > 0 ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                          >
                            +{roundPts}
                          </span>
                          <span className="w-8 inline-flex items-center justify-end gap-0.5 text-[11px] font-bold">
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
                              <Minus className="h-3 w-3 text-slate-500" />
                            )}
                          </span>
                          <span className="min-w-[4.4rem] text-right font-mono text-sm font-black text-white">
                            {p.score} <span className="text-[10px] font-bold text-indigo-200/75">pts</span>
                          </span>
                        </div>
                      </motion.li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          {/* 6. Next Question / Final Summary Action */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
            <div className="text-center sm:text-left text-xs sm:text-sm text-indigo-200/85 tabular-nums">
              {autoAdvanceLeftSec !== null ? (
                <span>
                  Avance automático en <strong className="text-cyan-300">{autoAdvanceLeftSec}s</strong>
                </span>
              ) : !isHost ? (
                <span>Esperando a que quien dirige la sala pase a la siguiente pregunta…</span>
              ) : null}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onNextQuestion}
                className="inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl px-6 py-3 text-base font-extrabold text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 active:scale-[0.98] transition-transform shadow-lg shadow-violet-950/60"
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
      </MotionConfig>
    );
  }

  return null;
};
