import React from 'react';
import { useQueDiriasSocket } from '../../hooks/useQueDiriasSocket';
import { QueDiriasEntryView } from './QueDiriasEntryView';
import { QueDiriasLobbyView } from './QueDiriasLobbyView';
import { QueDiriasPlayView } from './QueDiriasPlayView';
import { QueDiriasFinishView } from './QueDiriasFinishView';

interface QueDiriasGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const QueDiriasGame: React.FC<QueDiriasGameProps> = ({
  onBackToMenu,
  initialRoomCode,
}) => {
  const {
    playerId,
    roomState,
    isHost,
    errorMsg,
    clearError,
    notification,
    isConnecting,
    pendingChoice,
    serverOffsetMs,
    createRoom,
    joinRoom,
    updateConfig,
    startGame,
    submitAnswer,
    nextQuestion,
    restartMatch,
    returnToLobby,
    leaveRoom,
  } = useQueDiriasSocket(initialRoomCode);

  const handleLeave = () => {
    leaveRoom();
    onBackToMenu();
  };

  return (
    <div className="relative">
      {notification && (
        <div
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl text-sm font-bold shadow-xl border bg-[#191645]/95 border-violet-400/50 text-white"
          role="status"
        >
          {notification.text}
        </div>
      )}

      {!roomState ? (
        <QueDiriasEntryView
          onBack={onBackToMenu}
          onCreate={createRoom}
          onJoin={joinRoom}
          isConnecting={isConnecting}
          errorMsg={errorMsg}
        />
      ) : roomState.phase === 'LOBBY' ? (
        <QueDiriasLobbyView
          roomState={roomState}
          isHost={isHost}
          onUpdateConfig={updateConfig}
          onStart={startGame}
          onLeave={handleLeave}
        />
      ) : roomState.phase === 'QUESTION' || roomState.phase === 'REVEAL' ? (
        <QueDiriasPlayView
          roomState={roomState}
          playerId={playerId}
          isHost={isHost}
          pendingChoice={pendingChoice}
          serverOffsetMs={serverOffsetMs}
          onSubmitAnswer={submitAnswer}
          onNextQuestion={nextQuestion}
          onLeave={handleLeave}
        />
      ) : roomState.finalStandings ? (
        <QueDiriasFinishView
          standings={roomState.finalStandings}
          playerId={playerId}
          isHost={isHost}
          onRestart={restartMatch}
          onReturnToLobby={returnToLobby}
          onLeave={handleLeave}
        />
      ) : null}

      {roomState && errorMsg && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-rose-950/95 border border-rose-400/50 text-rose-100 text-sm font-semibold shadow-2xl">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-xs font-black uppercase tracking-wider text-rose-300 hover:text-white cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
};

export default QueDiriasGame;
