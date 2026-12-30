import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { RarisimoSpaceCanvas } from './RarisimoSpaceCanvas';
import { RarisimoEntryView } from './RarisimoEntryView';
import { RarisimoLobbyView } from './RarisimoLobbyView';
import { RarisimoCountdownView } from './RarisimoCountdownView';
import { RarisimoQuestionView } from './RarisimoQuestionView';
import { RarisimoRevealView } from './RarisimoRevealView';
import { RarisimoFinalResultsView } from './RarisimoFinalResultsView';
import { RarisimoInfoModal } from './RarisimoInfoModal';
import { RarisimoExitConfirmModal } from './RarisimoExitConfirmModal';
import { RarisimoCosmicWorld } from './RarisimoCosmicWorld';
import { useVisualViewport } from './useVisualViewport';
import { useRarisimoSocket } from '../../hooks/useRarisimoSocket';
import { getRarisimoCatalogStats } from '../../data/rarisimo/generator';
import {
  QUALITY_LABELS,
  detectInitialAutoQualityTier,
  loadQualityMode,
  resolveQualityTier,
  saveQualityMode,
  type RarisimoQualityMode,
  type RarisimoQualityTier,
} from './rarisimoQuality';

const QUALITY_MODES: RarisimoQualityMode[] = ['auto', 'high', 'balanced', 'performance'];

interface RarisimoGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string;
}

export const RarisimoGame: React.FC<RarisimoGameProps> = ({
  onBackToMenu,
  initialRoomCode = '',
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [peekSpace, setPeekSpace] = useState(false);
  const [raceMaxMeters, setRaceMaxMeters] = useState(650);
  const [regionLabel, setRegionLabel] = useState('Vacío Profundo');
  const [questionHudReserves, setQuestionHudReserves] = useState({ top: 168, bottom: 108 });
  const [isManualCamera, setIsManualCamera] = useState(false);
  const [muted, setMuted] = useState(false);
  const [qualityMode, setQualityMode] = useState<RarisimoQualityMode>(() => loadQualityMode());
  const [measuredTier, setMeasuredTier] = useState<RarisimoQualityTier>(() =>
    detectInitialAutoQualityTier(),
  );
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [replayImpactNonce, setReplayImpactNonce] = useState(0);
  const [focusPlayerRequest, setFocusPlayerRequest] = useState<{
    playerId: string;
    nonce: number;
  } | null>(null);
  const cameraActionRef = useRef<{ recenterMe: () => void; focusPlanet: () => void } | null>(null);
  const viewport = useVisualViewport();
  const localStats = useMemo(() => getRarisimoCatalogStats(), []);
  const effectiveQualityTier = resolveQualityTier(qualityMode, measuredTier);

  const handleSelectQuality = useCallback((mode: RarisimoQualityMode) => {
    setQualityMode(mode);
    saveQualityMode(mode);
    setShowQualityMenu(false);
  }, []);

  const {
    playerId,
    playerName,
    setPlayerName,
    roomState,
    entryBusy,
    error,
    clockOffsetMs,
    createRoom,
    joinRoom,
    leaveRoom,
    updateComet,
    updateConfig,
    startGame,
    submitAnswer,
    submitProvisional,
    hostReviewAnswer,
    confirmClarification,
    cancelClarification,
    reportMissingAnswer,
    nextRound,
    skipReveal,
    skipImpact,
    playAgain,
    returnToLobby,
  } = useRarisimoSocket({ initialRoomCode });

  useEffect(() => {
    setPeekSpace(false);
  }, [roomState?.phase, roomState?.round]);

  const handleToggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const handleQuestionHudReserveChange = useCallback((topPx: number, bottomPx: number) => {
    setQuestionHudReserves((prev) =>
      Math.abs(prev.top - topPx) < 2 && Math.abs(prev.bottom - bottomPx) < 2
        ? prev
        : { top: topPx, bottom: bottomPx },
    );
  }, []);

  const handleRecenterMe = useCallback(() => {
    cameraActionRef.current?.recenterMe();
  }, []);

  const handleFocusPlanet = useCallback(() => {
    cameraActionRef.current?.focusPlanet();
  }, []);

  const handleLeaveToMenu = () => {
    setShowExitConfirm(false);
    setPeekSpace(false);
    leaveRoom();
    onBackToMenu();
  };

  const handleRequestExit = useCallback(() => {
    setShowExitConfirm(true);
  }, []);

  const handleFocusPlayer = useCallback((targetPlayerId: string) => {
    setFocusPlayerRequest((prev) => ({
      playerId: targetPlayerId,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const handleTogglePeekSpace = useCallback(() => {
    setPeekSpace((v) => !v);
  }, []);

  const handleReplayImpact = useCallback(() => {
    setPeekSpace(true);
    setReplayImpactNonce((n) => n + 1);
  }, []);

  const activeStats = roomState?.catalogStats ?? localStats;
  const phase = roomState?.phase;
  const isHost = roomState?.hostId === playerId;

  const isFullscreenSpacePhase =
    phase === 'QUESTION_ACTIVE' ||
    phase === 'ROUND_ASCENT' ||
    phase === 'ROUND_REVEAL' ||
    phase === 'PLANET_IMPACT' ||
    phase === 'FINAL_RESULTS';

  const topHudReservePx =
    phase === 'QUESTION_ACTIVE'
      ? questionHudReserves.top
      : phase === 'ROUND_ASCENT' || phase === 'PLANET_IMPACT'
      ? 72
      : 88;

  const bottomHudReservePx =
    phase === 'QUESTION_ACTIVE'
      ? questionHudReserves.bottom
      : phase === 'ROUND_ASCENT' || phase === 'PLANET_IMPACT'
      ? 72
      : 92;

  const showSpaceControls =
    phase === 'QUESTION_ACTIVE' ||
    ((phase === 'ROUND_REVEAL' || phase === 'FINAL_RESULTS') && peekSpace);

  const useVisualViewportFrame = viewport.isMobile || viewport.offsetTop > 0;
  const compactScene =
    phase === 'QUESTION_ACTIVE' &&
    viewport.isMobile &&
    (viewport.isKeyboardOpen || viewport.isCompactHeight);

  const impactWinners = useMemo(() => {
    const lb = roomState?.finalLeaderboard ?? [];
    return lb.filter((r) => r.rank === 1 && r.score > 0);
  }, [roomState?.finalLeaderboard]);

  return (
    <div className="relative min-h-[100dvh] w-full text-slate-100 overflow-x-hidden bg-[#040716]">
      {!isFullscreenSpacePhase && (
        <RarisimoSpaceCanvas
          progress01={phase === 'COUNTDOWN' ? 0.28 : 0.16}
          driftSpeed={phase === 'COUNTDOWN' ? 1.8 : 0.85}
          warpIntensity={phase === 'COUNTDOWN' ? 0.55 : 0}
          qualityTier={effectiveQualityTier}
        />
      )}

      {/* Desktop global audio & graphics quality toggles (mobile accesses these via compact header menu with zero input overlap) */}
      {isFullscreenSpacePhase && (
        <div className="hidden sm:flex fixed left-4 bottom-4 z-40 items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="w-9 h-9 rounded-full bg-[#090b24]/90 hover:bg-[#151844] border border-white/20 text-violet-100 flex items-center justify-center backdrop-blur-md shadow-lg transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowQualityMenu((v) => !v)}
              aria-label="Calidad gráfica"
              title={`Calidad: ${QUALITY_LABELS[qualityMode]}`}
              className="w-9 h-9 rounded-full bg-[#090b24]/90 hover:bg-[#151844] border border-white/20 text-violet-100 flex items-center justify-center sm:backdrop-blur-md shadow-lg transition cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-300" />
            </button>

            {showQualityMenu && (
              <div
                role="menu"
                aria-label="Seleccionar calidad gráfica"
                className="absolute bottom-11 left-0 w-44 rounded-2xl border border-indigo-300/35 bg-[#090b24]/96 p-1.5 shadow-2xl space-y-1"
              >
                <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-black uppercase tracking-wider text-violet-200/70">
                  Calidad gráfica
                </div>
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
                      onClick={() => handleSelectQuality(mode)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-indigo-500/35 text-cyan-200 border border-cyan-300/40'
                          : 'text-violet-100 hover:bg-white/10 border border-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {!roomState ? (
        <RarisimoEntryView
          playerName={playerName}
          onChangeName={setPlayerName}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onBackToMenu={handleLeaveToMenu}
          onOpenInfo={() => setShowInfo(true)}
          busy={entryBusy}
          error={error}
          initialCode={initialRoomCode}
        />
      ) : roomState.phase === 'LOBBY' ? (
        <RarisimoLobbyView
          state={roomState}
          playerId={playerId}
          onUpdateComet={updateComet}
          onUpdateConfig={updateConfig}
          onStartGame={startGame}
          onLeave={handleRequestExit}
          onOpenInfo={() => setShowInfo(true)}
          error={error}
        />
      ) : roomState.phase === 'COUNTDOWN' ? (
        <RarisimoCountdownView state={roomState} clockOffsetMs={clockOffsetMs} />
      ) : (
        <div
          className={`fixed overflow-hidden ${useVisualViewportFrame ? '' : 'inset-0 h-[100dvh] w-full'}`}
          style={
            useVisualViewportFrame
              ? {
                  top: `${viewport.offsetTop}px`,
                  left: `${viewport.offsetLeft}px`,
                  width: `${viewport.width}px`,
                  height: `${viewport.height}px`,
                }
              : undefined
          }
        >
          {/* SINGLE PERSISTENT 2D COSMIC RACE CANVAS across all active, flight, reveal, impact & final phases */}
          {roomState.players.length > 0 && (
            <RarisimoCosmicWorld
              phase={roomState.phase}
              players={roomState.players}
              totalRounds={roomState.totalRounds}
              reveal={roomState.lastReveal}
              finalLeaderboard={roomState.finalLeaderboard}
              currentPlayerId={playerId}
              phaseStartedAt={roomState.phaseStartedAt}
              phaseEndsAt={roomState.phaseEndsAt}
              clockOffsetMs={clockOffsetMs}
              muted={muted}
              showControls={showSpaceControls}
              hideMobileControls={phase === 'QUESTION_ACTIVE'}
              controlsAboveFooter={phase === 'ROUND_REVEAL' || phase === 'FINAL_RESULTS'}
              compactScene={compactScene}
              focusPlayerRequest={focusPlayerRequest}
              replayImpactNonce={replayImpactNonce}
              topHudReservePx={topHudReservePx}
              bottomHudReservePx={bottomHudReservePx}
              onMaxMetersChange={setRaceMaxMeters}
              onRegionLabelChange={setRegionLabel}
              onManualCameraChange={setIsManualCamera}
              cameraActionRef={cameraActionRef}
              qualityTier={effectiveQualityTier}
              autoQuality={qualityMode === 'auto'}
              onAutoQualityDowngrade={setMeasuredTier}
            />
          )}

          {/* Mobile mute pill for cinematic flight / impact phases (never overlaps input) */}
          {(phase === 'ROUND_ASCENT' || phase === 'PLANET_IMPACT') && (
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="sm:hidden absolute left-3 top-[max(0.6rem,env(safe-area-inset-top))] z-40 w-9 h-9 rounded-full bg-[#090b24]/90 border border-white/20 text-violet-100 flex items-center justify-center shadow-lg cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>
          )}

          {phase === 'QUESTION_ACTIVE' && (
            <RarisimoQuestionView
              state={roomState}
              playerId={playerId}
              clockOffsetMs={clockOffsetMs}
              maxMeters={raceMaxMeters}
              regionLabel={regionLabel}
              viewport={viewport}
              onHudReserveChange={handleQuestionHudReserveChange}
              onFocusPlayer={handleFocusPlayer}
              muted={muted}
              onToggleMute={handleToggleMute}
              qualityMode={qualityMode}
              measuredTier={measuredTier}
              onSelectQuality={handleSelectQuality}
              isManualCamera={isManualCamera}
              onRecenterMe={handleRecenterMe}
              onFocusPlanet={handleFocusPlanet}
              onSubmitAnswer={submitAnswer}
              onSubmitProvisional={submitProvisional}
              onConfirmClarification={confirmClarification}
              onCancelClarification={cancelClarification}
              onReportMissingAnswer={reportMissingAnswer}
              onOpenInfo={() => setShowInfo(true)}
              onRequestExit={handleRequestExit}
            />
          )}

          {phase === 'ROUND_REVEAL' && (
            <RarisimoRevealView
              state={roomState}
              playerId={playerId}
              peekSpace={peekSpace}
              onTogglePeekSpace={handleTogglePeekSpace}
              muted={muted}
              onToggleMute={handleToggleMute}
              onHostReviewAnswer={hostReviewAnswer}
              onNextRound={nextRound}
              onSkipReveal={skipReveal}
            />
          )}

          {phase === 'PLANET_IMPACT' && (
            <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-between pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] px-4">
              <div className="text-center space-y-1">
                <p className="text-xs font-black uppercase tracking-[0.26em] text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.7)]">
                  Impacto planetario
                </p>
                {impactWinners.length > 0 && (
                  <h2 className="font-display text-2xl sm:text-4xl text-white drop-shadow-[0_0_24px_rgba(0,0,0,0.8)]">
                    {impactWinners.map((w) => w.playerName).join(' · ')}
                  </h2>
                )}
              </div>

              {isHost && (
                <button
                  type="button"
                  onClick={skipImpact}
                  className="pointer-events-auto min-h-[44px] px-4 rounded-full bg-[#090b24]/90 hover:bg-[#171a46] border border-white/25 text-xs font-bold text-white inline-flex items-center gap-1.5 sm:backdrop-blur-md shadow-lg transition cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5 text-amber-300" /> Saltar cinemática
                </button>
              )}
            </div>
          )}

          {phase === 'FINAL_RESULTS' && (
            <RarisimoFinalResultsView
              state={roomState}
              playerId={playerId}
              exploreSpace={peekSpace}
              onToggleExploreSpace={handleTogglePeekSpace}
              muted={muted}
              onToggleMute={handleToggleMute}
              onReplayImpact={handleReplayImpact}
              onPlayAgain={playAgain}
              onReturnToLobby={returnToLobby}
              onLeave={handleRequestExit}
            />
          )}
        </div>
      )}

      <RarisimoInfoModal
        isOpen={showInfo}
        onClose={() => setShowInfo(false)}
        stats={activeStats}
      />

      <RarisimoExitConfirmModal
        isOpen={showExitConfirm}
        inActiveMatch={Boolean(isFullscreenSpacePhase || phase === 'COUNTDOWN')}
        onCancel={() => setShowExitConfirm(false)}
        onConfirm={handleLeaveToMenu}
      />
    </div>
  );
};
