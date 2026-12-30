import React, { useMemo, useRef, useState } from 'react';
import { RarisimoBackdrop } from './RarisimoBackdrop';
import { RarisimoEntryView } from './RarisimoEntryView';
import { RarisimoLobbyView } from './RarisimoLobbyView';
import { RarisimoCountdownView } from './RarisimoCountdownView';
import { RarisimoQuestionView } from './RarisimoQuestionView';
import { RarisimoRevealView } from './RarisimoRevealView';
import { RarisimoFinalResultsView } from './RarisimoFinalResultsView';
import { RarisimoInfoModal } from './RarisimoInfoModal';
import { RarisimoTowerWorld } from './RarisimoTowerWorld';
import { buildTrackItemsFromLeaderboard } from './RarisimoImpossibleTower';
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
  const localStats = useMemo(() => getRarisimoCatalogStats(), []);
  // Persistent camera scroll offset across typing, submitting, and rounds!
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
    confirmClarification,
    cancelClarification,
    reportMissingAnswer,
    nextRound,
    skipReveal,
    playAgain,
    returnToLobby,
  } = useRarisimoSocket({ initialRoomCode });

  const handleLeaveToMenu = () => {
    towerScrollRef.current = null;
    leaveRoom();
    onBackToMenu();
  };

  const activeStats = roomState?.catalogStats ?? localStats;
  const ascentData = useMemo(() => {
    if (!roomState || roomState.phase !== 'ROUND_ASCENT' || !roomState.lastReveal) return null;
    const tierMap: Record<string, RarisimoTierId | null> = {};
    for (const e of roomState.lastReveal.entries) {
      tierMap[e.playerId] = e.tier;
    }
    return {
      items: buildTrackItemsFromLeaderboard(roomState.lastReveal.leaderboard),
      tierMap,
      leaderChanged: roomState.lastReveal.leaderChanged,
      round: roomState.lastReveal.round,
    };
  }, [roomState]);

  const isFullscreenTowerPhase =
    roomState?.phase === 'QUESTION_ACTIVE' ||
    roomState?.phase === 'ROUND_ASCENT' ||
    roomState?.phase === 'ROUND_REVEAL' ||
    roomState?.phase === 'FINAL_RESULTS';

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
          onLeave={handleLeaveToMenu}
          onOpenInfo={() => setShowInfo(true)}
          error={error}
        />
      ) : roomState.phase === 'COUNTDOWN' ? (
        <RarisimoCountdownView state={roomState} clockOffsetMs={clockOffsetMs} />
      ) : roomState.phase === 'QUESTION_ACTIVE' ? (
        <RarisimoQuestionView
          state={roomState}
          playerId={playerId}
          clockOffsetMs={clockOffsetMs}
          towerScrollRef={towerScrollRef}
          onSubmitAnswer={submitAnswer}
          onConfirmClarification={confirmClarification}
          onCancelClarification={cancelClarification}
          onReportMissingAnswer={reportMissingAnswer}
          onOpenInfo={() => setShowInfo(true)}
        />
      ) : roomState.phase === 'ROUND_ASCENT' && ascentData ? (
        <RarisimoTowerWorld
          items={ascentData.items}
          currentPlayerId={playerId}
          round={ascentData.round}
          totalRounds={roomState.totalRounds}
          mode="ascent"
          ascentTierByPlayer={ascentData.tierMap}
          leaderChanged={ascentData.leaderChanged}
          scrollTopRef={towerScrollRef}
          showControls={false}
          topHudReservePx={80}
          bottomHudReservePx={80}
        />
      ) : roomState.phase === 'ROUND_REVEAL' ? (
        <RarisimoRevealView
          state={roomState}
          playerId={playerId}
          towerScrollRef={towerScrollRef}
          onNextRound={nextRound}
          onSkipReveal={skipReveal}
        />
      ) : (
        <RarisimoFinalResultsView
          state={roomState}
          playerId={playerId}
          towerScrollRef={towerScrollRef}
          onPlayAgain={playAgain}
          onReturnToLobby={returnToLobby}
          onLeave={handleLeaveToMenu}
        />
      )}

      <RarisimoInfoModal
        isOpen={showInfo}
        onClose={() => setShowInfo(false)}
        stats={activeStats}
      />
    </div>
  );
};
