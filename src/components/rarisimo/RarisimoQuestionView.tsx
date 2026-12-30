import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Flag,
  Lock,
  HelpCircle,
  Info,
  Loader2,
  Globe,
} from 'lucide-react';
import { RARISIMO_CATEGORY_MAP, type RarisimoRoomState } from '../../types/rarisimo';
import {
  RarisimoImpossibleTower,
  buildTrackItemsFromPlayers,
} from './RarisimoImpossibleTower';

interface RarisimoQuestionViewProps {
  state: RarisimoRoomState;
  playerId: string;
  clockOffsetMs: number;
  onSubmitAnswer: (text: string) => void;
  onConfirmClarification: (answerId: string) => void;
  onCancelClarification: () => void;
  onReportMissingAnswer: (text: string) => void;
  onOpenInfo: () => void;
}

export const RarisimoQuestionView: React.FC<RarisimoQuestionViewProps> = ({
  state,
  playerId,
  clockOffsetMs,
  onSubmitAnswer,
  onConfirmClarification,
  onCancelClarification,
  onReportMissingAnswer,
  onOpenInfo,
}) => {
  const [answerText, setAnswerText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(state.config.timerSeconds);
  const [progressPct, setProgressPct] = useState(100);
  const [reportedText, setReportedText] = useState<string | null>(null);

  useEffect(() => {
    setAnswerText('');
    setReportedText(null);
  }, [state.round]);

  useEffect(() => {
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const total = Math.max(1000, state.phaseEndsAt - state.phaseStartedAt);
      const leftMs = Math.max(0, state.phaseEndsAt - serverNow);
      setSecondsLeft(Math.ceil(leftMs / 1000));
      setProgressPct(Math.max(0, Math.min(100, (leftMs / total) * 100)));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [clockOffsetMs, state.phaseEndsAt, state.phaseStartedAt]);

  const trackItems = useMemo(
    () => buildTrackItemsFromPlayers(state.players),
    [state.players],
  );

  const question = state.currentQuestion;
  if (!question) return null;

  const cat = RARISIMO_CATEGORY_MAP[question.category];
  const submitted = state.ownSubmission;
  const feedback = state.pendingFeedback;
  const isValidating = !!state.ownValidating;
  const isUrgent = secondsLeft <= 7;
  const connectedCount = state.players.filter((p) => p.connected).length;
  const submittedCount = state.submittedPlayerIds.length;
  const isSolo = state.players.length === 1;
  const myScore = state.players.find((p) => p.id === playerId)?.score ?? 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerText.trim() || submitted || isValidating) return;
    onSubmitAnswer(answerText.trim());
  };

  const handleReport = () => {
    const candidate = feedback?.rawText || answerText.trim();
    if (!candidate) return;
    onReportMissingAnswer(candidate);
    setReportedText(candidate);
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col px-3 sm:px-6 lg:px-8 py-3 sm:py-5 max-w-6xl mx-auto w-full">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="px-2.5 sm:px-3 py-1 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-extrabold text-violet-100 tabular-nums">
            Ronda {state.round}/{state.totalRounds}
          </span>
          <span
            className="px-2.5 sm:px-3 py-1 rounded-xl border text-xs font-bold truncate"
            style={{
              borderColor: `${cat.accent}66`,
              backgroundColor: `${cat.accent}1a`,
              color: cat.accent,
            }}
          >
            {cat.label}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="Ver reglas"
            className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-violet-200 transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <div
            className={`px-3 sm:px-3.5 py-1.5 rounded-xl border font-mono text-lg sm:text-xl font-black tabular-nums flex items-center gap-1.5 transition ${
              isUrgent
                ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                : 'bg-violet-500/20 border-violet-300/40 text-white'
            }`}
          >
            <Clock className="w-4 h-4" />
            {secondsLeft}s
          </div>
        </div>
      </header>

      {/* Countdown Timer Bar */}
      <div className="h-1.5 sm:h-2 w-full rounded-full bg-white/[0.08] overflow-hidden mb-3 sm:mb-4">
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
            isUrgent
              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
              : 'bg-gradient-to-r from-violet-500 via-fuchsia-400 to-sky-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Split Layout: Desktop Left Tower / Right Question | Mobile Compact Tower Above Question */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-start pb-5">
        {/* Desktop Prominent Vertical Tower */}
        <aside className="hidden lg:block lg:col-span-5">
          <RarisimoImpossibleTower
            items={trackItems}
            currentPlayerId={playerId}
            round={state.round}
            totalRounds={state.totalRounds}
            variant="tower-desktop"
            showSubmissionStatus={!isSolo}
          />
        </aside>

        {/* Mobile Compact Vertical Tower (all 1–10 players visible immediately without scrolling) */}
        <div className="lg:hidden">
          <RarisimoImpossibleTower
            items={trackItems}
            currentPlayerId={playerId}
            round={state.round}
            totalRounds={state.totalRounds}
            variant="tower-mobile"
            showSubmissionStatus={!isSolo}
          />
        </div>

        {/* Question + Input Column */}
        <main className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-5 lg:pt-4">
          <section className="rounded-3xl border border-violet-400/40 bg-gradient-to-br from-[#190a36]/92 via-[#120725]/94 to-[#0d051a]/96 backdrop-blur-xl p-5 sm:p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.6),0_0_50px_rgba(139,92,246,0.22)]">
            <div className="flex flex-wrap items-center justify-center gap-2 mb-3 sm:mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 text-[11px] sm:text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" /> {question.constraintHint}
              </span>
              <span
                title={question.coverageNote}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-bold ${
                  question.isCompleteUniverse
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                }`}
              >
                {!question.isCompleteUniverse && <Globe className="w-3 h-3" />}
                {question.isCompleteUniverse ? 'Universo completo' : 'Catálogo abierto + Wikidata'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-4xl lg:text-[42px] text-white leading-tight tracking-wide">
              {question.prompt}
            </h2>
            <p className="mt-2.5 text-[11px] sm:text-sm text-violet-200/72">
              Cuanto más rara sea tu respuesta válida, más alto subes en la torre · ¡Las coincidencias NO se anulan!
            </p>
          </section>

          {/* Locked / Waiting State */}
          {submitted ? (
            <section className="rounded-3xl border border-emerald-400/45 bg-emerald-950/32 backdrop-blur-xl p-5 sm:p-7 text-center space-y-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-300/50 flex items-center justify-center">
                <Lock className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-300" />
              </div>
              <div>
                <div className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300 mb-1">
                  Respuesta bloqueada
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {submitted.acceptedLabel}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  {submitted.autoCorrected && submitted.correctedFrom && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-200 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Corregida desde «{submitted.correctedFrom}»
                    </span>
                  )}
                  {submitted.validationSource === 'WIKIDATA' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-violet-500/25 border border-violet-300/40 text-violet-100 text-xs font-bold">
                      <Globe className="w-3.5 h-3.5 text-sky-300" />
                      Verificada vía Wikidata
                    </span>
                  )}
                </div>
              </div>
              {!isSolo && (
                <>
                  <p className="text-sm text-violet-200/80">
                    Esperando a los demás escaladores ({submittedCount}/{connectedCount})…
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {state.players.map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold ${
                          p.hasSubmitted
                            ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-100'
                            : 'bg-white/[0.04] border-white/10 text-violet-300/70'
                        }`}
                      >
                        <span>{p.avatar}</span>
                        <span>{p.name}</span>
                        {p.hasSubmitted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="space-y-3 sm:space-y-4">
              {/* Clarification Box */}
              {feedback?.status === 'NEEDS_CLARIFICATION' && feedback.candidates && (
                <div className="rounded-3xl border border-amber-300/50 bg-amber-950/35 backdrop-blur-xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-extrabold text-amber-200">
                        {feedback.reason}
                      </div>
                      <div className="text-[11px] text-amber-100/75 mt-0.5">
                        Al confirmar conservarás tu marca de tiempo original.
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {feedback.candidates.map((cand) => (
                      <button
                        key={cand.answerId}
                        type="button"
                        onClick={() => onConfirmClarification(cand.answerId)}
                        className="min-h-[44px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm transition cursor-pointer"
                      >
                        Sí, «{cand.label}»
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onCancelClarification}
                      className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition cursor-pointer"
                    >
                      Escribir otra
                    </button>
                  </div>
                </div>
              )}

              {/* Unverified feedback */}
              {feedback?.status === 'UNVERIFIED' && (
                <div className="rounded-2xl border border-sky-400/45 bg-sky-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-sky-100">
                    <Info className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sky-200">No pudimos confirmarla automáticamente</div>
                      <div className="text-sky-100/80 text-xs mt-0.5">{feedback.reason}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={reportedText === feedback.rawText}
                    onClick={handleReport}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/35 disabled:opacity-50 text-xs font-bold text-sky-100 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-amber-300" />
                    {reportedText === feedback.rawText ? 'Reportada' : 'Reportar válida'}
                  </button>
                </div>
              )}

              {/* Invalid feedback */}
              {feedback?.status === 'INVALID' && (
                <div className="rounded-2xl border border-rose-400/45 bg-rose-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-rose-100">
                    <AlertCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
                    <span>{feedback.reason}</span>
                  </div>
                  <button
                    type="button"
                    disabled={reportedText === feedback.rawText}
                    onClick={handleReport}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-xs font-bold text-violet-100 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-amber-300" />
                    {reportedText === feedback.rawText ? 'Reportada' : 'Reportar válida'}
                  </button>
                </div>
              )}

              {state.reportConfirmation && (
                <div className="rounded-xl bg-violet-500/15 border border-violet-300/35 px-4 py-2 text-xs text-violet-100 font-medium">
                  {state.reportConfirmation.text}
                </div>
              )}

              {/* Async Wikidata Verification Banner */}
              {isValidating && (
                <div className="rounded-2xl border border-violet-300/50 bg-violet-950/60 px-4 py-3 flex items-center gap-3 text-sm font-bold text-violet-100">
                  <Loader2 className="w-5 h-5 text-fuchsia-300 animate-spin shrink-0" />
                  <span>Verificando respuesta en Wikidata…</span>
                </div>
              )}

              {/* Answer Form */}
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
                <input
                  type="text"
                  autoFocus
                  maxLength={80}
                  disabled={isValidating}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Escribe tu respuesta rara..."
                  className="flex-1 min-h-[54px] sm:min-h-[58px] px-4 sm:px-5 rounded-2xl bg-[#0b0416] border-2 border-violet-400/45 focus:border-fuchsia-400 focus:outline-none disabled:opacity-60 text-white placeholder:text-violet-300/40 text-base sm:text-lg font-bold shadow-[0_0_25px_rgba(139,92,246,0.18)]"
                />
                <button
                  type="submit"
                  disabled={!answerText.trim() || secondsLeft <= 0 || isValidating}
                  className="min-h-[52px] sm:min-h-[58px] px-7 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-45 text-white font-black text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(168,85,247,0.4)] transition cursor-pointer shrink-0"
                >
                  {isValidating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" /> Verificando…
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" /> Enviar
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs text-violet-200/72 px-1">
                <span>
                  {isSolo
                    ? 'Responde antes de que acabe el tiempo'
                    : `Respuestas enviadas: ${submittedCount}/${connectedCount}`}
                </span>
                <span className="tabular-nums font-semibold">
                  Tu puntuación: <strong className="text-amber-300">{myScore} pts</strong>
                </span>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
