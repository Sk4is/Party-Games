import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RarisimoBackdrop } from './RarisimoBackdrop';
import { RarisimoEntryView } from './RarisimoEntryView';
import { RarisimoLobbyView } from './RarisimoLobbyView';
import { RarisimoCountdownView } from './RarisimoCountdownView';
import { RarisimoQuestionView } from './RarisimoQuestionView';
import { RarisimoRevealView } from './RarisimoRevealView';
import { RarisimoFinalResultsView } from './RarisimoFinalResultsView';
import { RarisimoInfoModal } from './RarisimoInfoModal';
import { RarisimoExitConfirmModal } from './RarisimoExitConfirmModal';
import { RarisimoTowerWorld } from './RarisimoTowerWorld';
import {
  buildTrackItemsFromLeaderboard,
  buildTrackItemsFromPlayers,
} from './RarisimoImpossibleTower';
import { useRarisimoSocket } from '../../hooks/useRarisimoSocket';
import { getRarisimoCatalogStats } from '../../data/rarisimo/generator';
import type { RarisimoTierId } from '../../types/rarisimo';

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
  const [peekTower, setPeekTower] = useState(false);
  const [towerMaxMeters, setTowerMaxMeters] = useState(750);
  const [keyboardOffsetPx, setKeyboardOffsetPx] = useState(0);
  const [focusPlayerRequest, setFocusPlayerRequest] = useState<{
    playerId: string;
    nonce: number;
  } | null>(null);
  const localStats = useMemo(() => getRarisimoCatalogStats(), []);
  // Persistent camera scroll offset across typing, submitting, phases, and rounds!
  const towerScrollRef = useRef<number | null>(null);

  const {
    playerId,
    playerName,
    playerAvatar,
    setPlayerName,
    setPlayerAvatar,
    roomState,
    entryBusy,
    error,
    clockOffsetMs,
    createRoom,
    joinRoom,
    leaveRoom,
    updateAvatar,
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
    playAgain,
    returnToLobby,
  } = useRarisimoSocket({ initialRoomCode });

  // Reset tower-peek overlay whenever phase or round changes
  useEffect(() => {
    setPeekTower(false);
  }, [roomState?.phase, roomState?.round]);

  // Reset keyboard offset when leaving active question phase
  useEffect(() => {
    if (roomState?.phase !== 'QUESTION_ACTIVE') {
      setKeyboardOffsetPx(0);
    }
  }, [roomState?.phase]);

  const handleLeaveToMenu = () => {
    setShowExitConfirm(false);
    towerScrollRef.current = null;
    setPeekTower(false);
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

  const handleTogglePeekTower = useCallback(() => {
    setPeekTower((v) => !v);
  }, []);

  const activeStats = roomState?.catalogStats ?? localStats;
  const phase = roomState?.phase;

  const isFullscreenTowerPhase =
    phase === 'QUESTION_ACTIVE' ||
    phase === 'ROUND_ASCENT' ||
    phase === 'ROUND_REVEAL' ||
    phase === 'FINAL_RESULTS';

  // Memoize ascent tier map & stable climber list so the SINGLE persistent tower world never remounts
  const ascentTierByPlayer = useMemo(() => {
    if (!roomState?.lastReveal) return undefined;
    if (phase !== 'ROUND_ASCENT') return undefined;
    const tierMap: Record<string, RarisimoTierId | null> = {};
    for (const e of roomState.lastReveal.entries) {
      tierMap[e.playerId] = e.tier;
    }
    return tierMap;
  }, [phase, roomState?.lastReveal]);

  const towerItems = useMemo(() => {
    if (!roomState) return [];
    if (phase === 'FINAL_RESULTS' && roomState.finalLeaderboard?.length) {
      return buildTrackItemsFromLeaderboard(roomState.finalLeaderboard);
    }
    if ((phase === 'ROUND_ASCENT' || phase === 'ROUND_REVEAL') && roomState.lastReveal) {
      return buildTrackItemsFromLeaderboard(roomState.lastReveal.leaderboard);
    }
    return buildTrackItemsFromPlayers(roomState.players);
  }, [phase, roomState]);

  const isSolo = towerItems.length === 1;
  const towerMode: 'explore' | 'ascent' | 'results' =
    phase === 'ROUND_ASCENT' ? 'ascent' : phase === 'QUESTION_ACTIVE' ? 'explore' : 'results';

  const topHudReservePx =
    phase === 'QUESTION_ACTIVE'
      ? 168
      : phase === 'ROUND_ASCENT'
      ? 80
      : phase === 'ROUND_REVEAL'
      ? 86
      : 80;

  const bottomHudReservePx =
    phase === 'QUESTION_ACTIVE'
      ? keyboardOffsetPx + 114
      : phase === 'ROUND_ASCENT'
      ? 80
      : phase === 'ROUND_REVEAL'
      ? 92
      : 88;

  const showTowerControls =
    phase === 'QUESTION_ACTIVE' ||
    ((phase === 'ROUND_REVEAL' || phase === 'FINAL_RESULTS') && peekTower);

  const leaderChanged =
    phase === 'ROUND_ASCENT' || phase === 'ROUND_REVEAL'
      ? Boolean(roomState?.lastReveal?.leaderChanged)
      : false;

  const towerRound =
    (phase === 'ROUND_ASCENT' || phase === 'ROUND_REVEAL') && roomState?.lastReveal
      ? roomState.lastReveal.round
      : phase === 'FINAL_RESULTS'
      ? roomState?.totalRounds ?? 1
      : roomState?.round ?? 1;

  return (
    <div className="relative min-h-screen w-full text-slate-100 overflow-x-hidden">
      {!isFullscreenTowerPhase && <RarisimoBackdrop />}

      {!roomState ? (
        <RarisimoEntryView
          playerName={playerName}
          playerAvatar={playerAvatar}
          onChangeName={setPlayerName}
          onChangeAvatar={setPlayerAvatar}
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
          onUpdateAvatar={updateAvatar}
          onUpdateConfig={updateConfig}
          onStartGame={startGame}
          onLeave={handleRequestExit}
          onOpenInfo={() => setShowInfo(true)}
          error={error}
        />
      ) : roomState.phase === 'COUNTDOWN' ? (
        <RarisimoCountdownView state={roomState} clockOffsetMs={clockOffsetMs} />
      ) : (
        <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden">
          {/* SINGLE PERSISTENT ILLUSTRATED TOWER WORLD across QUESTION_ACTIVE -> ROUND_ASCENT -> ROUND_REVEAL -> FINAL_RESULTS */}
          {towerItems.length > 0 && (
            <RarisimoTowerWorld
              items={towerItems}
              currentPlayerId={playerId}
              round={towerRound}
              totalRounds={roomState.totalRounds}
              mode={towerMode}
              ascentTierByPlayer={ascentTierByPlayer}
              leaderChanged={leaderChanged}
              showSubmissionStatus={phase === 'QUESTION_ACTIVE' && !isSolo}
              scrollTopRef={towerScrollRef}
              focusPlayerRequest={focusPlayerRequest}
              showControls={showTowerControls}
              celebrateSummit={phase === 'FINAL_RESULTS'}
              topHudReservePx={topHudReservePx}
              bottomHudReservePx={bottomHudReservePx}
              onMaxMetersChange={setTowerMaxMeters}
            />
          )}

          {phase === 'QUESTION_ACTIVE' && (
            <RarisimoQuestionView
              state={roomState}
              playerId={playerId}
              clockOffsetMs={clockOffsetMs}
              maxMeters={towerMaxMeters}
              onFocusPlayer={handleFocusPlayer}
              onKeyboardOffsetChange={setKeyboardOffsetPx}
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
              peekTower={peekTower}
              onTogglePeekTower={handleTogglePeekTower}
              onHostReviewAnswer={hostReviewAnswer}
              onNextRound={nextRound}
              onSkipReveal={skipReveal}
            />
          )}

          {phase === 'FINAL_RESULTS' && (
            <RarisimoFinalResultsView
              state={roomState}
              playerId={playerId}
              exploreTower={peekTower}
              onToggleExploreTower={handleTogglePeekTower}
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
        inActiveMatch={Boolean(isFullscreenTowerPhase || phase === 'COUNTDOWN')}
        onCancel={() => setShowExitConfirm(false)}
        onConfirm={handleLeaveToMenu}
      />
    </div>
  );
};
