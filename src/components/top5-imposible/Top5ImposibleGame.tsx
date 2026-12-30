import React, { useState } from 'react';
import { ArrowLeft, Database, HelpCircle, LogOut, ShieldAlert } from 'lucide-react';
import { useTop5ImposibleSocket } from '../../hooks/useTop5ImposibleSocket';
import { HowToPlayModal } from '../HowToPlayModal';
import { Top5EntryView } from './Top5EntryView';
import { Top5LobbyView } from './Top5LobbyView';
import { Top5QuestionView } from './Top5QuestionView';
import { Top5RevealView } from './Top5RevealView';
import { Top5FinalResultsView } from './Top5FinalResultsView';
import { Top5AttributionModal } from './Top5AttributionModal';

interface Top5ImposibleGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const Top5ImposibleGame: React.FC<Top5ImposibleGameProps> = ({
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
    isAnswerPending,
    remainingMs,
    savedConfigPrefs,
    createRoom,
    joinRoom,
    leaveRoom,
    actions,
  } = useTop5ImposibleSocket(initialRoomCode);

  const [showAttribution, setShowAttribution] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const handleConfirmExit = () => {
    setShowExitConfirm(false);
    leaveRoom();
    onBackToMenu();
  };

  // Entry screen when not inside a room yet
  if (!roomState) {
    return (
      <>
        <Top5EntryView
          defaultDeviceMode={savedConfigPrefs.deviceMode}
          isSubmitting={isSubmitting}
          errorMsg={errorMsg}
          onClearError={clearError}
          onBackToMenu={onBackToMenu}
          onOpenAttribution={() => setShowAttribution(true)}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
        />
        <Top5AttributionModal isOpen={showAttribution} onClose={() => setShowAttribution(false)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col">
      {/* Persistent game header */}
      <header className="sticky top-0 z-30 bg-[#070b14]/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white shrink-0 cursor-pointer"
              aria-label="Salir de la sala"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-black tracking-tight text-white truncate">
                LA RESPUESTA <span className="text-cyan-400">POPULAR</span>
              </div>
              <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                Sala {roomState.code}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAttribution(true)}
              className="min-h-[36px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              aria-label="Ver fuentes de datos"
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Datos</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              aria-label="Cómo jugar"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Error & Notification banners */}
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3 space-y-2">
        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-2.5 text-sm text-rose-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-bold text-rose-200 hover:text-white cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}
        {notification && (
          <div
            className={`rounded-xl px-4 py-2 text-xs font-semibold border ${
              notification.variant === 'warning'
                ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                : notification.variant === 'success'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
            }`}
          >
            {notification.text}
          </div>
        )}
      </div>

      {/* Main phase router */}
      <main className="flex-1 pt-5">
        {roomState.phase === 'LOBBY' && (
          <Top5LobbyView
            roomState={roomState}
            playerId={playerId}
            isHost={isHost}
            actions={actions}
          />
        )}

        {(roomState.phase === 'QUESTION_ACTIVE' || roomState.phase === 'SHARED_HANDOFF') && (
          <Top5QuestionView
            roomState={roomState}
            playerId={playerId}
            isHost={isHost}
            remainingMs={remainingMs}
            isAnswerPending={isAnswerPending}
            actions={actions}
          />
        )}

        {roomState.phase === 'ROUND_REVEAL' && (
          <Top5RevealView
            roomState={roomState}
            isHost={isHost}
            onOpenAttribution={() => setShowAttribution(true)}
            actions={actions}
          />
        )}

        {roomState.phase === 'FINAL_RESULTS' && (
          <Top5FinalResultsView
            roomState={roomState}
            isHost={isHost}
            actions={actions}
          />
        )}
      </main>

      {/* Modals */}
      <Top5AttributionModal isOpen={showAttribution} onClose={() => setShowAttribution(false)} />
      <HowToPlayModal
        isOpen={showRules}
        onClose={() => setShowRules(false)}
        initialGame="top-5-imposible"
      />

      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-white/10 p-6 space-y-5 shadow-2xl">
            <div className="space-y-1.5 text-center">
              <LogOut className="w-8 h-8 text-rose-400 mx-auto" />
              <h3 className="text-lg font-black text-white">¿Salir de la sala?</h3>
              <p className="text-xs text-slate-400">
                {roomState.phase === 'LOBBY'
                  ? 'Abandonarás la sala de espera actual.'
                  : 'Puedes volver a entrar luego con el código mientras la sala siga activa.'}
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-black cursor-pointer"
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
