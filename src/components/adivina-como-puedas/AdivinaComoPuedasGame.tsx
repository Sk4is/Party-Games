import React, { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { ACP_GAME_NAME } from '../../types/adivinaComoPuedas';
import { useAdivinaComoPuedasSocket } from '../../hooks/useAdivinaComoPuedasSocket';
import { AdivinaEntryView } from './AdivinaEntryView';
import { AdivinaLobbyView } from './AdivinaLobbyView';
import { AdivinaPreparationView } from './AdivinaPreparationView';
import { AdivinaActiveTurnView } from './AdivinaActiveTurnView';
import { AdivinaTurnResultsView } from './AdivinaTurnResultsView';
import { AdivinaFinalResultsView } from './AdivinaFinalResultsView';

interface AdivinaComoPuedasGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const AdivinaComoPuedasGame: React.FC<AdivinaComoPuedasGameProps> = ({
  onBackToMenu,
  initialRoomCode,
}) => {
  const socket = useAdivinaComoPuedasSocket(initialRoomCode);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const {
    playerId,
    isHost,
    roomState,
    connectionStatus,
    errorMsg,
    clearError,
    notification,
    clearNotification,
    isSubmitting,
    remainingMs,
    audioBlocked,
    localMuted,
    toggleLocalMute,
    unlockAudio,
    previewBuzzer,
    timeUpFlashTurnId,
    savedConfigPrefs,
    createRoom,
    joinRoom,
    leaveRoom,
    actions,
  } = socket;

  const handleCopyCode = () => {
    if (!roomState) return;
    try {
      navigator.clipboard?.writeText(roomState.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore
    }
  };

  const handleConfirmExit = () => {
    setConfirmExitOpen(false);
    leaveRoom();
    onBackToMenu();
  };

  // Entry screen when no active room is joined
  if (!roomState) {
    if (
      connectionStatus === 'CONNECTING' ||
      connectionStatus === 'RECONNECTING' ||
      (connectionStatus === 'CONNECTED' && !errorMsg)
    ) {
      return (
        <div className="min-h-screen w-full bg-[#070b14] text-white flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-amber-400/25 border-t-amber-400 animate-spin" />
          <h2 className="font-display text-2xl">{ACP_GAME_NAME}</h2>
          <p className="text-sm text-slate-300">
            {connectionStatus === 'RECONNECTING'
              ? 'Reconectando con la sala...'
              : connectionStatus === 'CONNECTED'
                ? 'Entrando en la sala...'
                : 'Conectando con la sala...'}
          </p>
          {errorMsg && (
            <p className="text-xs text-rose-300 max-w-sm rounded-xl bg-rose-500/15 border border-rose-400/35 px-3.5 py-2">
              {errorMsg}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              leaveRoom();
              onBackToMenu();
            }}
            className="mt-2 min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-semibold text-white cursor-pointer"
          >
            Cancelar y volver
          </button>
        </div>
      );
    }

    return (
      <AdivinaEntryView
        onBack={onBackToMenu}
        initialDeviceMode={savedConfigPrefs.deviceMode}
        onCreateRoom={createRoom}
        onJoinRoom={joinRoom}
        isSubmitting={isSubmitting}
        errorMsg={errorMsg}
        onClearError={clearError}
      />
    );
  }

  const timeUpFlashActive = Boolean(
    timeUpFlashTurnId &&
      (roomState.currentTurn?.turnId === timeUpFlashTurnId ||
        roomState.lastTurnSummary?.turnId === timeUpFlashTurnId)
  );

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#070b14] text-white relative overflow-x-hidden">
      {/* Ambient background */}
      <div
        className="pointer-events-none fixed inset-0 opacity-55"
        style={{
          background:
            'radial-gradient(circle at 18% 12%, rgba(245, 158, 11, 0.14), transparent 40%), radial-gradient(circle at 82% 88%, rgba(99, 102, 241, 0.16), transparent 44%)',
        }}
      />

      {/* Compact persistent header */}
      <header className="relative z-20 sticky top-0 bg-[#070b14]/85 backdrop-blur-xl border-b border-white/10 px-3 sm:px-5 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-base sm:text-xl text-white truncate">
              {ACP_GAME_NAME}
            </h1>
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copiar código de sala"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-extrabold tracking-widest text-amber-300 tabular-nums cursor-pointer whitespace-nowrap shrink-0"
            >
              {roomState.code}
              {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3 opacity-70" />}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                toggleLocalMute();
                void unlockAudio();
              }}
              aria-label={localMuted ? 'Activar sonido' : 'Silenciar este dispositivo'}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                localMuted
                  ? 'bg-slate-900 border-white/10 text-slate-400'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
              }`}
            >
              {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{localMuted ? 'Silenciado' : 'Sonido'}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmExitOpen(true)}
              aria-label="Salir de la partida"
              className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-slate-200 hover:text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Reconnecting banner */}
      {connectionStatus === 'RECONNECTING' && (
        <div className="relative z-20 bg-amber-500/20 border-b border-amber-400/40 px-4 py-2 text-center text-xs sm:text-sm font-bold text-amber-200 flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          Conexión perdida. Reconectando con la sala...
        </div>
      )}

      {/* Blocked audio unlock fallback */}
      {audioBlocked && roomState.config.soundEnabled && !localMuted && (
        <div className="relative z-20 bg-violet-500/20 border-b border-violet-400/40 px-4 py-2 flex items-center justify-center gap-3 flex-wrap">
          <span className="text-xs sm:text-sm font-medium text-violet-100">
            Tu navegador bloqueó el audio automático. Actívalo para oír la bocina final.
          </span>
          <button
            type="button"
            onClick={() => void unlockAudio()}
            className="min-h-[34px] px-3 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-xs font-bold cursor-pointer"
          >
            Activar sonido
          </button>
        </div>
      )}

      {/* Transient Error Banner */}
      {errorMsg && (
        <div className="relative z-20 max-w-3xl mx-auto w-full px-4 pt-3">
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-2.5 text-sm text-rose-200 flex items-center justify-between gap-3">
            <span className="font-medium">{errorMsg}</span>
            <button
              type="button"
              onClick={clearError}
              className="p-1 rounded-lg hover:bg-white/10 text-rose-200 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-16 right-4 z-40 max-w-xs sm:max-w-sm">
          <div
            className={`rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl border backdrop-blur-xl flex items-center justify-between gap-3 ${
              notification.variant === 'warning'
                ? 'bg-amber-950/90 border-amber-400/50 text-amber-100'
                : notification.variant === 'success'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-100'
                  : 'bg-slate-900/95 border-white/15 text-slate-100'
            }`}
          >
            <span>{notification.text}</span>
            <button
              type="button"
              onClick={clearNotification}
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Phase Router — keeps single stable WebSocket lifecycle across all phases */}
      <main className="relative z-10 flex-1 flex flex-col w-full">
        {roomState.phase === 'LOBBY' && (
          <AdivinaLobbyView
            room={roomState}
            playerId={playerId}
            isHost={isHost}
            onUpdateConfig={actions.updateConfig}
            onAddManualPlayer={actions.addManualPlayer}
            onRemovePlayer={actions.removePlayer}
            onRenamePlayer={actions.renamePlayer}
            onAssignPlayerTeam={actions.assignPlayerTeam}
            onCreateTeam={actions.createTeam}
            onDeleteTeam={actions.deleteTeam}
            onUpdateTeam={actions.updateTeam}
            onBalanceTeams={actions.balanceTeams}
            onStartGame={actions.startGame}
            onPreviewBuzzer={previewBuzzer}
          />
        )}

        {roomState.phase === 'TURN_PREPARATION' && (
          <AdivinaPreparationView
            room={roomState}
            isHost={isHost}
            onStartTurn={actions.startTurn}
            onReplaceClueGiver={actions.replaceClueGiver}
            onEndMatch={actions.endMatch}
            onReturnToLobby={actions.returnToLobby}
          />
        )}

        {roomState.phase === 'TURN_ACTIVE' && (
          <AdivinaActiveTurnView
            room={roomState}
            isHost={isHost}
            remainingMs={remainingMs}
            timeUpFlashActive={timeUpFlashActive}
            onMarkCorrect={actions.markCorrect}
            onSkipWord={actions.skipWord}
            onForceEndTurn={actions.forceEndTurn}
            onReplaceClueGiver={actions.replaceClueGiver}
          />
        )}

        {roomState.phase === 'TURN_RESULTS' && (
          <AdivinaTurnResultsView
            room={roomState}
            isHost={isHost}
            onNextTurn={actions.nextTurn}
            onEndMatch={actions.endMatch}
            onReturnToLobby={actions.returnToLobby}
          />
        )}

        {roomState.phase === 'FINAL_RESULTS' && (
          <AdivinaFinalResultsView
            room={roomState}
            isHost={isHost}
            onPlayAgain={actions.playAgain}
            onReturnToLobby={actions.returnToLobby}
            onExitToMenu={handleConfirmExit}
          />
        )}
      </main>

      {/* Exit Confirmation Modal */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-white/15 p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-2xl text-white">¿Salir de la partida?</h3>
            <p className="text-sm text-slate-300">
              {roomState.phase === 'LOBBY'
                ? 'Saldrás de la sala actual.'
                : 'La sala seguirá abierta y podrás volver más tarde con el mismo código.'}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="flex-1 min-h-[46px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm cursor-pointer"
              >
                Seguir jugando
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="flex-1 min-h-[46px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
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
