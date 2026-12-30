import React, { useMemo, useState } from 'react';
import { RarisimoBackdrop } from './RarisimoBackdrop';
import { RarisimoEntryView } from './RarisimoEntryView';
import { RarisimoLobbyView } from './RarisimoLobbyView';
import { RarisimoCountdownView } from './RarisimoCountdownView';
import { RarisimoQuestionView } from './RarisimoQuestionView';
import { RarisimoRevealView } from './RarisimoRevealView';
import { RarisimoFinalResultsView } from './RarisimoFinalResultsView';
import { RarisimoInfoModal } from './RarisimoInfoModal';
import { useRarisimoSocket } from '../../hooks/useRarisimoSocket';
import { getRarisimoCatalogStats } from '../../data/rarisimo/generator';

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
    leaveRoom();
    onBackToMenu();
  };

  const activeStats = roomState?.catalogStats ?? localStats;

  return (
    <div className="relative min-h-screen w-full text-slate-100 overflow-x-hidden">
      <RarisimoBackdrop />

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
          onSubmitAnswer={submitAnswer}
          onConfirmClarification={confirmClarification}
          onCancelClarification={cancelClarification}
          onReportMissingAnswer={reportMissingAnswer}
          onOpenInfo={() => setShowInfo(true)}
        />
      ) : roomState.phase === 'ROUND_REVEAL' ? (
        <RarisimoRevealView
          state={roomState}
          playerId={playerId}
          onNextRound={nextRound}
          onSkipReveal={skipReveal}
        />
      ) : (
        <RarisimoFinalResultsView
          state={roomState}
          playerId={playerId}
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
