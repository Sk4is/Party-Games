import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Flag,
  Lock,
  HelpCircle,
  Loader2,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_CATEGORY_MAP,
  formatMeters,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import type { RarisimoTrackItem } from './RarisimoCosmicWorld';
import { RarisimoTopProgressTrack } from './RarisimoTopProgressTrack';
import { RarisimoTypingInput } from './RarisimoTypingInput';

interface RarisimoQuestionViewProps {
  state: RarisimoRoomState;
  playerId: string;
  clockOffsetMs: number;
  maxMeters: number;
  regionLabel?: string;
  onFocusPlayer: (playerId: string) => void;
  onKeyboardOffsetChange?: (offsetPx: number) => void;
  onSubmitAnswer: (text: string) => void;
  onSubmitProvisional?: (text: string) => void;
  onConfirmClarification: (answerId: string) => void;
  onCancelClarification: () => void;
  onReportMissingAnswer: (text: string) => void;
  onOpenInfo: () => void;
  onRequestExit?: () => void;
}

export const RarisimoQuestionView: React.FC<RarisimoQuestionViewProps> = ({
  state,
  playerId,
  clockOffsetMs,
  maxMeters,
  regionLabel,
  onFocusPlayer,
  onKeyboardOffsetChange,
  onSubmitAnswer,
  onSubmitProvisional,
  onConfirmClarification,
  onCancelClarification,
  onReportMissingAnswer,
  onOpenInfo,
  onRequestExit,
}) => {
  const [answerText, setAnswerText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(state.config.timerSeconds);
  const [progressPct, setProgressPct] = useState(100);
  const [reportedText, setReportedText] = useState<string | null>(null);
  const [pulseSuccess, setPulseSuccess] = useState(false);
  const [keyboardOffsetPx, setKeyboardOffsetPx] = useState(0);

  useEffect(() => {
    setAnswerText('');
    setReportedText(null);
    setPulseSuccess(false);
  }, [state.round]);

  useEffect(() => {
    if (state.ownSubmission) {
      setPulseSuccess(true);
      const t = setTimeout(() => setPulseSuccess(false), 600);
      return () => clearTimeout(t);
    }
  }, [state.ownSubmission]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handleViewport = () => {
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      const next = offset > 80 ? offset : 0;
      setKeyboardOffsetPx(next);
      onKeyboardOffsetChange?.(next);
    };
    vv.addEventListener('resize', handleViewport);
    vv.addEventListener('scroll', handleViewport);
    return () => {
      vv.removeEventListener('resize', handleViewport);
      vv.removeEventListener('scroll', handleViewport);
    };
  }, [onKeyboardOffsetChange]);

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

  const trackItems = useMemo<RarisimoTrackItem[]>(() => {
    const topScore = state.players.reduce((m, p) => Math.max(m, p.score), 0);
    return state.players.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      comet: p.comet ?? DEFAULT_COMET_STYLE,
      laneIndex: p.laneIndex,
      score: p.score,
      previousScore: p.score,
      roundPoints: 0,
      tier: null,
      isLeader: topScore > 0 && p.score === topScore,
      isNewLeader: false,
      overtookCount: 0,
      hasSubmitted: p.hasSubmitted,
      connected: p.connected,
    }));
  }, [state.players]);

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
  const myPlayer = state.players.find((p) => p.id === playerId);
  const myScore = myPlayer?.score ?? 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerText.trim() || submitted || isValidating || secondsLeft <= 0) return;
    onSubmitAnswer(answerText.trim());
  };

  const handleReport = () => {
    const candidate = feedback?.rawText || answerText.trim();
    if (!candidate) return;
    onReportMissingAnswer(candidate);
    setReportedText(candidate);
  };

  return (
    <div className="pointer-events-none fixed inset-0 h-[100dvh] w-full overflow-hidden z-20">
      {/* Floating Top HUD: Mini Comet Progress Track + Round/Category/Timer + Question Card */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 px-2.5 sm:px-5 pt-[max(0.45rem,env(safe-area-inset-top))] flex flex-col items-center gap-1.5">
        <RarisimoTopProgressTrack
          items={trackItems}
          currentPlayerId={playerId}
          maxMeters={maxMeters}
          regionLabel={regionLabel}
          onFocusPlayer={onFocusPlayer}
        />

        <div className="pointer-events-auto w-full max-w-3xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-black text-white tabular-nums drop-shadow">
              R{state.round}/{state.totalRounds}
            </span>
            <span className="text-white/30">·</span>
            <span
              className="text-[11px] sm:text-xs font-extrabold truncate drop-shadow"
              style={{ color: cat.accent }}
            >
              {cat.shortLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenInfo}
              aria-label="Ver reglas"
              className="w-8 h-8 rounded-xl bg-[#07091f]/90 hover:bg-white/15 sm:backdrop-blur-md border border-white/20 text-violet-100 flex items-center justify-center shadow-lg transition cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {onRequestExit && (
              <button
                type="button"
                onClick={onRequestExit}
                aria-label="Salir de la partida"
                className="w-8 h-8 rounded-xl bg-[#07091f]/90 hover:bg-rose-500/25 sm:backdrop-blur-md border border-white/20 hover:border-rose-300/45 text-violet-100 hover:text-rose-100 flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
            <div
              className={`px-2.5 py-1 rounded-xl border sm:backdrop-blur-md font-mono text-sm sm:text-base font-black tabular-nums flex items-center gap-1 shadow-lg ${
                isUrgent
                  ? 'bg-rose-600/92 border-rose-200 text-white shadow-[0_0_20px_rgba(244,63,94,0.65)]'
                  : 'bg-[#07091f]/90 border-indigo-300/40 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {secondsLeft}s
            </div>
          </div>
        </div>

        <div className="pointer-events-auto relative w-full max-w-3xl rounded-2xl border border-indigo-300/35 bg-[#070a22]/90 sm:backdrop-blur-md px-3.5 sm:px-6 py-2.5 sm:py-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(99,102,241,0.18)] overflow-hidden">
          <div className="flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-cyan-200/95 mb-0.5 truncate">
            <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="truncate">{question.constraintHint}</span>
          </div>
          <h2 className="font-display text-lg sm:text-2xl md:text-[27px] text-white text-center leading-tight tracking-wide">
            {question.prompt}
          </h2>
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
            <div
              className={`h-full transition-[width] duration-100 ease-linear ${
                isUrgent
                  ? 'bg-gradient-to-r from-rose-400 to-amber-300'
                  : 'bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-300'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {/* Floating Bottom HUD */}
      <footer
        className="pointer-events-none fixed inset-x-0 z-20 px-2.5 sm:px-5 pb-[max(0.6rem,env(safe-area-inset-bottom))] flex justify-center transition-[bottom] duration-150"
        style={{ bottom: `${keyboardOffsetPx}px` }}
      >
        <div className="pointer-events-auto w-full max-w-2xl space-y-2">
          {isValidating && (
            <div className="rounded-2xl border border-indigo-300/45 bg-[#0b1030]/94 sm:backdrop-blur-md px-4 py-2 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-violet-100 shadow-xl">
              <Loader2 className="w-4 h-4 text-cyan-300 animate-spin shrink-0" />
              <span>Estamos comprobando tu respuesta.</span>
            </div>
          )}

          {!submitted && feedback?.status === 'NEEDS_CLARIFICATION' && feedback.candidates && (
            <div className="rounded-2xl border border-amber-300/60 bg-[#1b0e04]/94 sm:backdrop-blur-md px-3.5 py-2.5 shadow-xl space-y-2">
              <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{feedback.reason || '¿Querías decir...?'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {feedback.candidates.slice(0, 3).map((cand) => (
                  <button
                    key={cand.answerId}
                    type="button"
                    onClick={() => onConfirmClarification(cand.answerId)}
                    className="min-h-[36px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm transition cursor-pointer"
                  >
                    {cand.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onCancelClarification}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition cursor-pointer"
                >
                  Cambiar
                </button>
              </div>
            </div>
          )}

          {!submitted && feedback?.status === 'UNVERIFIED' && (
            <div className="rounded-2xl border border-sky-300/55 bg-[#07182c]/94 sm:backdrop-blur-md px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xl">
              <span className="text-xs font-bold text-sky-100 leading-snug">
                {feedback.reason || 'Estamos comprobando tu respuesta.'} Puedes probar otra o enviarla para revisión.
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {feedback.provisionalAllowed !== false && onSubmitProvisional && (
                  <button
                    type="button"
                    onClick={() => onSubmitProvisional(feedback.rawText)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-[11px] font-black cursor-pointer"
                  >
                    Enviar para revisión
                  </button>
                )}
                <button
                  type="button"
                  disabled={reportedText === feedback.rawText}
                  onClick={handleReport}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-[11px] font-bold text-white cursor-pointer"
                >
                  <Flag className="w-3 h-3 text-amber-300" />
                  {reportedText === feedback.rawText ? 'Enviada' : 'Avisar'}
                </button>
              </div>
            </div>
          )}

          {!submitted && feedback?.status === 'INVALID' && (
            <div className="rounded-2xl border border-rose-400/55 bg-[#260916]/94 sm:backdrop-blur-md px-3.5 py-2 flex items-center justify-between gap-2.5 shadow-xl">
              <span className="text-xs font-bold text-rose-100 leading-snug flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span>{feedback.reason}</span>
              </span>
              <button
                type="button"
                disabled={reportedText === feedback.rawText}
                onClick={handleReport}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-[11px] font-bold text-violet-100 cursor-pointer"
              >
                <Flag className="w-3 h-3 text-amber-300" />
                {reportedText === feedback.rawText ? 'Enviada' : 'Revisar'}
              </button>
            </div>
          )}

          {state.reportConfirmation && !submitted && (
            <div className="rounded-xl bg-[#0e1036]/94 border border-indigo-300/40 sm:backdrop-blur-md px-3 py-1.5 text-[11px] text-violet-100 font-semibold shadow-lg">
              Hemos guardado tu solicitud de revisión.
            </div>
          )}

          {submitted ? (
            <div
              className={`rounded-2xl border border-emerald-300/55 bg-[#06241b]/94 sm:backdrop-blur-md px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.5)] flex items-center justify-between gap-3 ${
                pulseSuccess ? 'rarisimo-submit-pulse' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    submitted.provisional
                      ? 'bg-sky-500/25 border-sky-300/50'
                      : 'bg-emerald-500/25 border-emerald-300/50'
                  }`}
                >
                  <Lock className={`w-4 h-4 ${submitted.provisional ? 'text-sky-300' : 'text-emerald-300'}`} />
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1 ${
                      submitted.provisional ? 'text-sky-300' : 'text-emerald-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {submitted.provisional
                      ? 'Guardada para revisión'
                      : submitted.autoCorrected
                      ? `Entendido como: ${submitted.acceptedLabel}`
                      : '¡Correcto! Respuesta registrada.'}
                  </div>
                  <div className="text-sm sm:text-base font-black text-white truncate">
                    {submitted.acceptedLabel}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0 text-[11px] font-bold text-emerald-100/90 tabular-nums">
                {isSolo ? 'Calculando…' : `${submittedCount}/${connectedCount} listos`}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <RarisimoTypingInput
                value={answerText}
                onChange={setAnswerText}
                onSubmit={handleSubmit}
                disabled={secondsLeft <= 0}
                validating={isValidating}
                pulseSuccess={pulseSuccess}
                placeholder="Escribe tu respuesta rara..."
                accentColor={myPlayer?.comet?.color}
              />
              <div className="flex items-center justify-between px-1.5 text-[11px] font-bold text-white/85 drop-shadow">
                <span>
                  {isSolo
                    ? 'Explora el espacio deslizando'
                    : `${submittedCount}/${connectedCount} han respondido`}
                </span>
                <span className="tabular-nums text-amber-200">{formatMeters(myScore)}</span>
              </div>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
