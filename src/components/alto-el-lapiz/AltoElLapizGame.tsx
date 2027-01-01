import React, { useState } from 'react';
import { ArrowLeft, Flag, Home, X } from 'lucide-react';
import { useAltoElLapizSocket } from '../../hooks/useAltoElLapizSocket';
import { AltoConfirmModal } from './AltoNotebookDecor';
import { AltoElLapizEntryView } from './AltoElLapizEntryView';
import { AltoElLapizLobbyView } from './AltoElLapizLobbyView';
import { AltoElLapizPlayView } from './AltoElLapizPlayView';
import { AltoElLapizCorrectionView } from './AltoElLapizCorrectionView';
import { AltoElLapizFinishView } from './AltoElLapizFinishView';

interface AltoElLapizGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const AltoElLapizGame: React.FC<AltoElLapizGameProps> = ({
  onBackToMenu,
  initialRoomCode,
}) => {
  const {
    playerId,
    isHost,
    roomState,
    errorMsg,
    clearError,
    notification,
    isSubmitting,
    localDrafts,
    draftSyncState,
    stopNotice,
    createRoom,
    joinRoom,
    leaveRoom,
    updateDraftAnswer,
    pressStop,
    actions,
  } = useAltoElLapizSocket(initialRoomCode);

  const [confirmMode, setConfirmMode] = useState<
    null | 'LEAVE_MENU' | 'END_MATCH' | 'RESTART'
  >(null);

  const isActiveMatch =
    roomState &&
    (roomState.phase === 'PLAYING' ||
      roomState.phase === 'CHECKING' ||
      roomState.phase === 'CORRECTION');

  const requestLeaveToMenu = () => {
    if (isActiveMatch) {
      setConfirmMode('LEAVE_MENU');
    } else {
      leaveRoom();
      onBackToMenu();
    }
  };

  if (!roomState) {
    return (
      <AltoElLapizEntryView
        isSubmitting={isSubmitting}
        errorMsg={errorMsg}
        onClearError={clearError}
        onBackToMenu={onBackToMenu}
        onCreateRoom={createRoom}
        onJoinRoom={joinRoom}
      />
    );
  }

  return (
    <div className="min-h-screen alto-desk-bg text-[#231f1a] flex flex-col">
      {/* Compact notebook header bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#fdfaf2]/95 backdrop-blur-sm border-b-2 border-[#2d261e]">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={requestLeaveToMenu}
              className="w-9 h-9 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] flex items-center justify-center text-[#1e1a15] shrink-0 cursor-pointer"
              aria-label="Volver al menú principal"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-baseline gap-2">
              <span className="font-['Caveat',cursive] text-3xl font-bold leading-none text-[#1e1a15] whitespace-nowrap">
                Alto el Lápiz
              </span>
              <span className="text-xs font-mono tabular-nums font-bold text-[#6e604f] truncate">
                Sala {roomState.code}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isHost &&
              roomState.config.roundMode === 'UNLIMITED' &&
              roomState.phase === 'PLAYING' && (
                <button
                  type="button"
                  onClick={() => setConfirmMode('END_MATCH')}
                  className="min-h-[36px] px-3 rounded-lg border-2 border-[#1e1a15] bg-[#f59e0b] hover:bg-[#d97706] text-[#1e1a15] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Terminar</span>
                </button>
              )}
            <button
              type="button"
              onClick={requestLeaveToMenu}
              className="min-h-[36px] px-3 rounded-lg border border-[#3b3328]/40 bg-[#f4ede0] hover:bg-[#e9dec9] text-[#231f1a] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menú</span>
            </button>
          </div>
        </div>
      </header>

      {/* Inline errors & notifications */}
      {(errorMsg || notification) && (
        <div className="max-w-4xl mx-auto w-full px-3 sm:px-5 pt-3 space-y-2">
          {errorMsg && (
            <div className="rounded-lg border-2 border-[#b91c1c] bg-[#fee2e2] px-4 py-2.5 text-sm font-semibold text-[#7f1d1d] flex items-center justify-between gap-3">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={clearError}
                className="p-1 text-[#7f1d1d] cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {notification && (
            <div
              className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                notification.variant === 'warning'
                  ? 'bg-[#fef9c3] border-[#eab308] text-[#713f12]'
                  : notification.variant === 'success'
                  ? 'bg-[#dcfce7] border-[#4ade80] text-[#14532d]'
                  : 'bg-[#fffdf7] border-[#cbbda2] text-[#231f1a]'
              }`}
            >
              {notification.text}
            </div>
          )}
        </div>
      )}

      {/* Phase views */}
      <main className="flex-1 flex flex-col">
        {roomState.phase === 'LOBBY' && (
          <AltoElLapizLobbyView
            roomState={roomState}
            isHost={isHost}
            onUpdateConfig={actions.updateConfig}
            onStartGame={actions.startGame}
          />
        )}

        {(roomState.phase === 'PLAYING' || roomState.phase === 'CHECKING') && (
          <AltoElLapizPlayView
            roomState={roomState}
            drafts={localDrafts}
            draftSyncState={draftSyncState}
            stopNotice={stopNotice}
            onChangeAnswer={updateDraftAnswer}
            onPressStop={pressStop}
          />
        )}

        {roomState.phase === 'CORRECTION' && (
          <AltoElLapizCorrectionView
            roomState={roomState}
            playerId={playerId}
            isHost={isHost}
            onStartChallenge={actions.startChallenge}
            onCastVote={actions.castVote}
            onHostResolveCell={actions.hostResolveCell}
            onNextRound={actions.nextRound}
            onRequestEndMatch={() => setConfirmMode('END_MATCH')}
            onRequestRestart={() => setConfirmMode('RESTART')}
            onReturnToLobby={actions.returnToLobby}
          />
        )}

        {roomState.phase === 'FINISHED' && (
          <AltoElLapizFinishView
            roomState={roomState}
            isHost={isHost}
            onRestartMatch={actions.restartMatch}
            onReturnToLobby={actions.returnToLobby}
            onBackToMenu={() => {
              leaveRoom();
              onBackToMenu();
            }}
          />
        )}
      </main>

      {/* Safe in-app confirmation modals (never window.confirm/alert) */}
      <AltoConfirmModal
        open={confirmMode === 'LEAVE_MENU'}
        title="¿Salir de la partida?"
        description="Si sales ahora volverás al menú principal de FAM2PLAY. Podrás reconectarte si la partida sigue en marcha."
        confirmLabel="Salir al menú"
        danger
        onConfirm={() => {
          setConfirmMode(null);
          leaveRoom();
          onBackToMenu();
        }}
        onCancel={() => setConfirmMode(null)}
      />

      <AltoConfirmModal
        open={confirmMode === 'END_MATCH'}
        title="¿Terminar la partida ahora?"
        description="Se cerrará el modo ilimitado y se mostrará la clasificación final con los puntos acumulados hasta ahora."
        confirmLabel="Terminar partida"
        onConfirm={() => {
          setConfirmMode(null);
          actions.endMatch();
        }}
        onCancel={() => setConfirmMode(null)}
      />

      <AltoConfirmModal
        open={confirmMode === 'RESTART'}
        title="¿Reiniciar partida?"
        description="Se reiniciarán los marcadores y se sortearán 10 categorías nuevas para todos los jugadores."
        confirmLabel="Reiniciar partida"
        onConfirm={() => {
          setConfirmMode(null);
          actions.restartMatch();
        }}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
};
