import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  MoreHorizontal,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Crosshair,
  Globe2,
  X,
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
import type { VisualViewportState } from './useVisualViewport';
import {
  QUALITY_LABELS,
  type RarisimoQualityMode,
  type RarisimoQualityTier,
} from './rarisimoQuality';

const QUALITY_MODES: RarisimoQualityMode[] = ['auto', 'high', 'balanced', 'performance'];

interface RarisimoQuestionViewProps {
  state: RarisimoRoomState;
  playerId: string;
  clockOffsetMs: number;
  maxMeters: number;
  regionLabel?: string;
  viewport: VisualViewportState;
  onHudReserveChange?: (topPx: number, bottomPx: number) => void;
  onFocusPlayer: (playerId: string) => void;
  muted?: boolean;
  onToggleMute?: () => void;
  qualityMode?: RarisimoQualityMode;
  measuredTier?: RarisimoQualityTier;
  onSelectQuality?: (mode: RarisimoQualityMode) => void;
  isManualCamera?: boolean;
  onRecenterMe?: () => void;
  onFocusPlanet?: () => void;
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
  viewport,
  onHudReserveChange,
  onFocusPlayer,
  muted = false,
  onToggleMute,
  qualityMode = 'auto',
  measuredTier = 'high',
  onSelectQuality,
  isManualCamera = false,
  onRecenterMe,
  onFocusPlanet,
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
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showQualityList, setShowQualityList] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isMobile = viewport.isMobile;
  const isKeyboardOpen = viewport.isKeyboardOpen;
  const isCompactMode = isMobile && (isKeyboardOpen || viewport.isCompactHeight);
  const isUltraCompact = isCompactMode && viewport.height < 360;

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

  // Collapse floating secondary menu when the virtual keyboard opens
  useEffect(() => {
    if (isKeyboardOpen) {
      setShowMobileMenu(false);
      setShowQualityList(false);
    }
  }, [isKeyboardOpen]);

  // Close mobile menu when clicking outside
  useEffect(() => {
    if (!showMobileMenu) return;
    const handleOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMobileMenu(false);
        setShowQualityList(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [showMobileMenu]);

  // Measure real top/bottom HUD heights so the cosmic race corridor frames comets accurately
  useEffect(() => {
    if (!onHudReserveChange) return;
    let rafId = 0;
    const report = () => {
      rafId = 0;
      const topH = Math.round(headerRef.current?.getBoundingClientRect().height ?? 160);
      const bottomH = Math.round(footerRef.current?.getBoundingClientRect().height ?? 100);
      onHudReserveChange(topH, bottomH);
    };
    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(report);
    };

    schedule();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    if (ro) {
      if (headerRef.current) ro.observe(headerRef.current);
      if (footerRef.current) ro.observe(footerRef.current);
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [onHudReserveChange, isCompactMode, state.round, state.pendingFeedback, state.ownSubmission]);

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

  // Avoid double top padding when iOS visualViewport already scrolled past the notch area
  const topSafePaddingClass =
    isCompactMode && viewport.offsetTop > 8
      ? 'pt-1.5'
      : isCompactMode
      ? 'pt-[max(0.35rem,env(safe-area-inset-top))]'
      : 'pt-[max(0.45rem,env(safe-area-inset-top))]';

  // Snug bottom padding when keyboard is open; full bottom safe area when closed
  const bottomSafePaddingClass = isKeyboardOpen
    ? 'pb-1.5'
    : 'pb-[max(0.6rem,env(safe-area-inset-bottom))]';

  return (
    <div className="pointer-events-none relative flex flex-col h-full w-full overflow-hidden z-20">
      {/* ZONE A — TOP: Always-visible round, timer, question, and compact mobile controls */}
      <header
        ref={headerRef}
        className={`pointer-events-none shrink-0 relative z-30 px-2.5 sm:px-5 flex flex-col items-center ${
          isCompactMode ? 'gap-1' : 'gap-1.5'
        } ${topSafePaddingClass}`}
      >
        {/* Hide mini progress track on mobile while keyboard is open / height is compact */}
        {!isCompactMode && (
          <RarisimoTopProgressTrack
            items={trackItems}
            currentPlayerId={playerId}
            maxMeters={maxMeters}
            regionLabel={regionLabel}
            onFocusPlayer={onFocusPlayer}
          />
        )}

        {/* Top Bar: Round + Category + compact info + Timer + Controls */}
        <div className="pointer-events-auto w-full max-w-3xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] sm:text-xs font-black text-white tabular-nums drop-shadow shrink-0">
              R{state.round}/{state.totalRounds}
            </span>
            <span className="text-white/30 shrink-0">·</span>
            <span
              className="text-[11px] sm:text-xs font-extrabold truncate drop-shadow"
              style={{ color: cat.accent }}
            >
              {cat.shortLabel}
            </span>
            {isCompactMode && (
              <>
                <span className="text-white/25 shrink-0 sm:hidden">·</span>
                <span className="text-[11px] font-bold text-amber-200 tabular-nums shrink-0 sm:hidden">
                  {formatMeters(myScore)}
                </span>
                {!isSolo && (
                  <span className="text-[10px] font-bold text-violet-200/80 tabular-nums shrink-0 sm:hidden">
                    ({submittedCount}/{connectedCount})
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Desktop inline actions (preserved exactly) */}
            <button
              type="button"
              onClick={onOpenInfo}
              aria-label="Ver reglas"
              className="hidden sm:flex w-8 h-8 rounded-xl bg-[#07091f]/90 hover:bg-white/15 backdrop-blur-md border border-white/20 text-violet-100 items-center justify-center shadow-lg transition cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {onRequestExit && (
              <button
                type="button"
                onClick={onRequestExit}
                aria-label="Salir de la partida"
                className="hidden sm:flex w-8 h-8 rounded-xl bg-[#07091f]/90 hover:bg-rose-500/25 backdrop-blur-md border border-white/20 hover:border-rose-300/45 text-violet-100 hover:text-rose-100 items-center justify-center shadow-lg transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}

            {/* Mobile quick camera toggle (only when keyboard is closed, never overlaps input) */}
            {!isCompactMode && (onRecenterMe || onFocusPlanet) && (
              <button
                type="button"
                onClick={isManualCamera ? onRecenterMe : onFocusPlanet}
                aria-label={isManualCamera ? 'Volver a mi cometa' : 'Ver planeta destino'}
                className="sm:hidden w-9 h-9 rounded-xl bg-[#07091f]/90 active:bg-white/20 border border-white/20 text-amber-200 flex items-center justify-center shadow-lg transition cursor-pointer"
              >
                {isManualCamera ? (
                  <Crosshair className="w-4 h-4 text-cyan-300" />
                ) : (
                  <Globe2 className="w-4 h-4 text-amber-200" />
                )}
              </button>
            )}

            {/* Mobile compact expandable controls menu (sound, quality, rules, exit, camera) */}
            <div ref={menuRef} className="relative sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu((v) => !v);
                  setShowQualityList(false);
                }}
                aria-label={showMobileMenu ? 'Cerrar opciones' : 'Abrir opciones'}
                aria-expanded={showMobileMenu}
                className={`rounded-xl bg-[#07091f]/90 active:bg-white/20 border border-white/20 text-violet-100 flex items-center justify-center shadow-lg transition cursor-pointer ${
                  isCompactMode ? 'w-8 h-8' : 'w-9 h-9'
                }`}
              >
                {showMobileMenu ? <X className="w-4 h-4" /> : <MoreHorizontal className="w-4 h-4" />}
              </button>

              {showMobileMenu && (
                <div
                  role="menu"
                  aria-label="Opciones de partida"
                  className="absolute right-0 top-10 w-52 rounded-2xl border border-indigo-300/35 bg-[#090b24]/98 p-1.5 shadow-2xl space-y-1 z-50"
                >
                  {onToggleMute && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleMute();
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl text-xs font-bold text-violet-100 hover:bg-white/10 active:bg-white/15 flex items-center gap-2.5 cursor-pointer"
                    >
                      {muted ? (
                        <VolumeX className="w-4 h-4 text-rose-300 shrink-0" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-cyan-300 shrink-0" />
                      )}
                      <span>{muted ? 'Activar sonido' : 'Silenciar sonido'}</span>
                    </button>
                  )}

                  {(onRecenterMe || onFocusPlanet) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        if (isManualCamera) onRecenterMe?.();
                        else onFocusPlanet?.();
                        setShowMobileMenu(false);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl text-xs font-bold text-violet-100 hover:bg-white/10 active:bg-white/15 flex items-center gap-2.5 cursor-pointer"
                    >
                      {isManualCamera ? (
                        <Crosshair className="w-4 h-4 text-cyan-300 shrink-0" />
                      ) : (
                        <Globe2 className="w-4 h-4 text-amber-200 shrink-0" />
                      )}
                      <span>{isManualCamera ? 'Volver a mi cometa' : 'Ver planeta destino'}</span>
                    </button>
                  )}

                  {onSelectQuality && (
                    <div className="space-y-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setShowQualityList((v) => !v)}
                        className="w-full min-h-[40px] px-3 rounded-xl text-xs font-bold text-violet-100 hover:bg-white/10 active:bg-white/15 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <SlidersHorizontal className="w-4 h-4 text-amber-300 shrink-0" />
                          Calidad
                        </span>
                        <span className="text-[10px] font-black text-cyan-200">
                          {QUALITY_LABELS[qualityMode]}
                        </span>
                      </button>

                      {showQualityList && (
                        <div className="pl-2 pr-1 pb-1 space-y-1">
                          {QUALITY_MODES.map((mode) => {
                            const active = qualityMode === mode;
                            const label =
                              mode === 'auto'
                                ? `Auto (${QUALITY_LABELS[measuredTier]})`
                                : QUALITY_LABELS[mode];
                            return (
                              <button
                                key={mode}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => {
                                  onSelectQuality(mode);
                                  setShowQualityList(false);
                                  setShowMobileMenu(false);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                  active
                                    ? 'bg-indigo-500/35 text-cyan-200 border border-cyan-300/40'
                                    : 'text-violet-100/90 hover:bg-white/10 border border-transparent'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMobileMenu(false);
                      onOpenInfo();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-xs font-bold text-violet-100 hover:bg-white/10 active:bg-white/15 flex items-center gap-2.5 cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4 text-indigo-300 shrink-0" />
                    <span>Reglas y rareza</span>
                  </button>

                  {onRequestExit && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowMobileMenu(false);
                        onRequestExit();
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl text-xs font-bold text-rose-200 hover:bg-rose-500/20 active:bg-rose-500/30 flex items-center gap-2.5 cursor-pointer border-t border-white/10 mt-1 pt-1"
                    >
                      <LogOut className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>Salir de la partida</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div
              className={`px-2.5 rounded-xl border sm:backdrop-blur-md font-mono text-sm sm:text-base font-black tabular-nums flex items-center gap-1 shadow-lg ${
                isCompactMode ? 'py-0.5 min-h-[32px]' : 'py-1 min-h-[36px] sm:min-h-0'
              } ${
                isUrgent
                  ? 'bg-rose-600/92 border-rose-200 text-white shadow-[0_0_20px_rgba(244,63,94,0.65)]'
                  : 'bg-[#07091f]/90 border-indigo-300/40 text-white'
              }`}
              aria-live="polite"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {secondsLeft}s
            </div>
          </div>
        </div>

        {/* Question Card — always readable & never clipped */}
        <div
          className={`pointer-events-auto relative w-full max-w-3xl rounded-2xl border border-indigo-300/35 bg-[#070a22]/92 sm:backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(99,102,241,0.18)] ${
            isUltraCompact
              ? 'px-3 py-1.5'
              : isCompactMode
              ? 'px-3.5 py-2'
              : 'px-3.5 sm:px-6 py-2.5 sm:py-3.5'
          }`}
        >
          {question.constraintHint && (
            <div
              className={`flex items-center justify-center gap-1 font-bold text-cyan-200/95 text-center ${
                isUltraCompact
                  ? 'text-[10px] leading-tight mb-0.5'
                  : 'text-[11px] sm:text-[11px] leading-tight mb-1'
              }`}
            >
              {!isUltraCompact && <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />}
              <span className="line-clamp-2 sm:truncate">{question.constraintHint}</span>
            </div>
          )}

          <h2
            className={`text-white text-center break-words text-balance font-game font-bold leading-[1.28] tracking-[0.005em] sm:font-display sm:font-normal sm:text-2xl md:text-[27px] sm:leading-tight sm:tracking-wide ${
              isUltraCompact
                ? 'text-[17px]'
                : isCompactMode
                ? 'text-[18px]'
                : 'text-[clamp(1.125rem,4.7vw,1.35rem)]'
            }`}
          >
            {question.prompt}
          </h2>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] rounded-b-2xl overflow-hidden bg-white/10">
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

      {/* ZONE B — CENTER: Unobstructed Cosmic Race Scene (pointer events pass directly to canvas) */}
      <div className="flex-1 min-h-0 pointer-events-none" aria-hidden="true" />

      {/* ZONE C — BOTTOM: Answer Input + Send + Feedback (always directly above keyboard or bottom safe area) */}
      <footer
        ref={footerRef}
        className={`pointer-events-none shrink-0 relative z-30 px-2.5 sm:px-5 flex justify-center ${bottomSafePaddingClass}`}
      >
        <div className={`pointer-events-auto w-full max-w-2xl ${isCompactMode ? 'space-y-1.5' : 'space-y-2'}`}>
          {/* Feedback banners stay compact & scrollable when keyboard is open so they never hide the question */}
          {(isValidating ||
            (!submitted && feedback) ||
            (state.reportConfirmation && !submitted)) && (
            <div
              className={`space-y-1.5 ${
                isCompactMode ? 'max-h-[120px] overflow-y-auto overscroll-contain' : ''
              }`}
            >
              {isValidating && (
                <div className="rounded-2xl border border-indigo-300/45 bg-[#0b1030]/95 sm:backdrop-blur-md px-3.5 py-2 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-violet-100 shadow-xl">
                  <Loader2 className="w-4 h-4 text-cyan-300 animate-spin shrink-0" />
                  <span>Estamos comprobando tu respuesta.</span>
                </div>
              )}

              {!submitted && feedback?.status === 'NEEDS_CLARIFICATION' && feedback.candidates && (
                <div className="rounded-2xl border border-amber-300/60 bg-[#1b0e04]/95 sm:backdrop-blur-md px-3.5 py-2 shadow-xl space-y-1.5">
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
                        className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm transition cursor-pointer"
                      >
                        {cand.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={onCancelClarification}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                </div>
              )}

              {!submitted && feedback?.status === 'UNVERIFIED' && (
                <div className="rounded-2xl border border-sky-300/55 bg-[#07182c]/95 sm:backdrop-blur-md px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xl">
                  <span className="text-xs font-bold text-sky-100 leading-snug">
                    {feedback.reason || 'Estamos comprobando tu respuesta.'} Puedes probar otra o enviarla para revisión.
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {feedback.provisionalAllowed !== false && onSubmitProvisional && (
                      <button
                        type="button"
                        onClick={() => onSubmitProvisional(feedback.rawText)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-[11px] font-black cursor-pointer"
                      >
                        Enviar para revisión
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={reportedText === feedback.rawText}
                      onClick={handleReport}
                      className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Flag className="w-3 h-3 text-amber-300" />
                      {reportedText === feedback.rawText ? 'Enviada' : 'Avisar'}
                    </button>
                  </div>
                </div>
              )}

              {!submitted && feedback?.status === 'INVALID' && (
                <div className="rounded-2xl border border-rose-400/55 bg-[#260916]/95 sm:backdrop-blur-md px-3.5 py-2 flex items-center justify-between gap-2.5 shadow-xl">
                  <span className="text-xs font-bold text-rose-100 leading-snug flex items-start gap-1.5 min-w-0">
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span className="break-words">{feedback.reason}</span>
                  </span>
                  <button
                    type="button"
                    disabled={reportedText === feedback.rawText}
                    onClick={handleReport}
                    className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-[11px] font-bold text-violet-100 cursor-pointer"
                  >
                    <Flag className="w-3 h-3 text-amber-300" />
                    {reportedText === feedback.rawText ? 'Enviada' : 'Revisar'}
                  </button>
                </div>
              )}

              {state.reportConfirmation && !submitted && (
                <div className="rounded-xl bg-[#0e1036]/95 border border-indigo-300/40 sm:backdrop-blur-md px-3 py-1.5 text-[11px] text-violet-100 font-semibold shadow-lg">
                  Hemos guardado tu solicitud de revisión.
                </div>
              )}
            </div>
          )}

          {submitted ? (
            <div
              className={`rounded-2xl border border-emerald-300/55 bg-[#06241b]/95 sm:backdrop-blur-md px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-[0_12px_36px_rgba(0,0,0,0.5)] flex items-center justify-between gap-3 ${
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
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {submitted.provisional
                        ? 'Guardada para revisión'
                        : submitted.autoCorrected
                        ? `Entendido como: ${submitted.acceptedLabel}`
                        : '¡Correcto! Respuesta registrada.'}
                    </span>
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
            <div className="space-y-1">
              <RarisimoTypingInput
                value={answerText}
                onChange={setAnswerText}
                onSubmit={handleSubmit}
                disabled={secondsLeft <= 0}
                validating={isValidating}
                pulseSuccess={pulseSuccess}
                placeholder="Escribe tu respuesta rara..."
                accentColor={myPlayer?.comet?.color}
                compact={isCompactMode}
              />
              {/* Hide bottom helper row while mobile keyboard is open (score & count live in compact top bar) */}
              {!isCompactMode && (
                <div className="flex items-center justify-between px-1.5 text-[11px] font-bold text-white/85 drop-shadow">
                  <span>
                    {isSolo
                      ? 'Explora el espacio deslizando'
                      : `${submittedCount}/${connectedCount} han respondido`}
                  </span>
                  <span className="tabular-nums text-amber-200">{formatMeters(myScore)}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
