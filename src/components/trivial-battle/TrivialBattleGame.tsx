import React, { useState } from 'react';
import { ArrowLeft, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useTrivialBattleSocket } from '../../hooks/useTrivialBattleSocket';
import { TrivialBattleEntryView } from './TrivialBattleEntryView';
import { TrivialBattleLobbyView } from './TrivialBattleLobbyView';
import { TrivialBattlePlayView } from './TrivialBattlePlayView';
import { TrivialBattleFinishView } from './TrivialBattleFinishView';
import { trivialAudio } from './trivialAudio';

interface TrivialBattleGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const TrivialBattleGame: React.FC<TrivialBattleGameProps> = ({
  onBackToMenu,
  initialRoomCode,
}) => {
  const [muted, setMuted] = useState(() => trivialAudio.isMuted());
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const {
    playerId,
    roomState,
    isHost,
    errorMsg,
    clearError,
    notification,
    isConnecting,
    effectiveSubmittedChoice,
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
  } = useTrivialBattleSocket(initialRoomCode);

  const handleToggleMute = () => {
    setMuted(trivialAudio.toggleMute());
  };

  const handleBackClick = () => {
    if (roomState && (roomState.phase === 'QUESTION' || roomState.phase === 'REVEAL')) {
      setConfirmLeaveOpen(true);
      return;
    }
    if (roomState) leaveRoom();
    onBackToMenu();
  };

  const handleConfirmLeave = () => {
    setConfirmLeaveOpen(false);
    leaveRoom();
    onBackToMenu();
  };

  return (
    <div className="trivial-arena-bg trivial-arena-shell w-full overflow-x-hidden text-white flex flex-col">
      {/* Compact single-row header */}
      <header
        className={`trivial-safe-top sticky top-0 z-20 flex items-center justify-between border-b border-violet-400/20 bg-[#0b0d24]/85 px-3 sm:px-6 pb-2 sm:pb-2.5 backdrop-blur-md ${
          roomState?.phase === 'QUESTION' ? 'trivial-question-header' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackClick}
            aria-label="Volver al menú"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-w-0 items-center justify-center gap-1.5 rounded-xl border border-violet-400/25 bg-indigo-950/75 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold text-indigo-100 hover:border-cyan-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Menú</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="h-4 w-4 text-cyan-300 shrink-0" />
            <span className="truncate text-sm sm:text-base font-extrabold tracking-tight">
              Trivial Battle
            </span>
            {roomState && (
              <span className="hidden sm:inline font-mono text-xs font-bold text-fuchsia-300 tracking-widest">
                · {roomState.code}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-violet-400/25 bg-indigo-950/75 text-indigo-100 hover:border-cyan-300 transition-colors"
        >
          {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
        </button>
      </header>

      {/* Inline error / notification banners */}
      {(errorMsg || notification) && (
        <div className="mx-auto w-full max-w-4xl px-3 sm:px-4 pt-2.5 space-y-2">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/50 bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-100"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={clearError}
                aria-label="Cerrar aviso"
                className="rounded-lg p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {notification && (
            <div
              role="status"
              className="rounded-2xl border border-cyan-400/35 bg-cyan-500/15 px-4 py-2 text-xs sm:text-sm font-semibold text-cyan-100 text-center"
            >
              {notification.text}
            </div>
          )}
        </div>
      )}

      {/* Main phase area */}
      <main
        className={`trivial-safe-bottom flex-1 min-h-0 flex flex-col justify-start ${
          roomState?.phase === 'QUESTION' ? '' : 'sm:pb-8'
        }`}
      >
        {!roomState ? (
          <TrivialBattleEntryView
            initialRoomCode={initialRoomCode}
            isConnecting={isConnecting}
            onCreateRoom={(name, color, avatar) => void createRoom(name, color, avatar)}
            onJoinRoom={(code, name, color, avatar) => void joinRoom(code, name, color, avatar)}
          />
        ) : roomState.phase === 'LOBBY' ? (
          <TrivialBattleLobbyView
            roomState={roomState}
            isHost={isHost}
            onUpdateConfig={updateConfig}
            onStartGame={startGame}
          />
        ) : roomState.phase === 'QUESTION' || roomState.phase === 'REVEAL' ? (
          <TrivialBattlePlayView
            roomState={roomState}
            playerId={playerId}
            isHost={isHost}
            effectiveSubmittedChoice={effectiveSubmittedChoice}
            serverOffsetMs={serverOffsetMs}
            onSubmitAnswer={submitAnswer}
            onNextQuestion={nextQuestion}
          />
        ) : roomState.finalStandings ? (
          <TrivialBattleFinishView
            standings={roomState.finalStandings}
            playerId={playerId}
            isHost={isHost}
            onRestartMatch={restartMatch}
            onReturnToLobby={returnToLobby}
            onExitToMenu={handleConfirmLeave}
          />
        ) : null}
      </main>

      {/* Non-blocking in-app leave confirmation modal */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm trivial-glass rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white">¿Salir de la partida?</h2>
            <p className="text-sm text-indigo-100/80">
              {roomState && roomState.players.length === 1
                ? 'Si sales ahora, perderás el progreso de tu partida actual.'
                : 'Si abandonas ahora, dejarás de responder en esta ronda. Podrás volver a entrar con el mismo código si la partida sigue abierta.'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="min-h-[44px] rounded-xl border border-violet-400/30 bg-indigo-950/80 px-4 py-2 text-sm font-bold text-indigo-100 hover:text-white"
              >
                Seguir jugando
              </button>
              <button
                type="button"
                onClick={handleConfirmLeave}
                className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500"
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrivialBattleGame;
