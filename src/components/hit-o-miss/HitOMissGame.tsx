import React, { useEffect, useState } from 'react';
import { HomAudioCatalogStatus } from '../../types/hitOMiss';
import { getApiUrl } from '../../config/network';
import { useHitOMissSocket } from '../../hooks/useHitOMissSocket';
import { HitOMissBackdrop } from './HitOMissBackdrop';
import { HitOMissEntryView } from './HitOMissEntryView';
import { HitOMissLobbyView } from './HitOMissLobbyView';
import { HitOMissPlayView } from './HitOMissPlayView';
import { HitOMissRevealView } from './HitOMissRevealView';
import { HitOMissFinalView } from './HitOMissFinalView';

interface HitOMissGameProps {
  onBackToMenu: () => void;
  initialRoomCode?: string | null;
}

export const HitOMissGame: React.FC<HitOMissGameProps> = ({
  onBackToMenu,
  initialRoomCode,
}) => {
  const socket = useHitOMissSocket(initialRoomCode);
  const [entryCatalogStatus, setEntryCatalogStatus] = useState<HomAudioCatalogStatus | null>(null);
  const [isExcerptPlaying, setIsExcerptPlaying] = useState(false);

  // Fetch transparent catalog & audio provider availability on entry
  useEffect(() => {
    let cancelled = false;
    fetch(getApiUrl('/api/hit-o-miss/status'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setEntryCatalogStatus(data as HomAudioCatalogStatus);
      })
      .catch(() => {
        // Non-fatal: room state will also carry live catalogStatus
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLeaveToMenu = () => {
    socket.leaveRoom();
    onBackToMenu();
  };

  const { roomState } = socket;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden text-white">
      <HitOMissBackdrop isPlaying={isExcerptPlaying} />

      {/* Subtle transient notification toast */}
      {socket.notification && (
        <div
          role="status"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold backdrop-blur-md shadow-xl max-w-[92vw] text-center ${
            socket.notification.variant === 'warning'
              ? 'bg-amber-950/90 border-amber-400/40 text-amber-100'
              : socket.notification.variant === 'success'
              ? 'bg-emerald-950/90 border-emerald-400/40 text-emerald-100'
              : 'bg-slate-950/90 border-cyan-400/35 text-cyan-100'
          }`}
        >
          {socket.notification.text}
        </div>
      )}

      {!roomState && (
        <HitOMissEntryView
          onBackToMenu={onBackToMenu}
          onCreateRoom={socket.createRoom}
          onJoinRoom={socket.joinRoom}
          isSubmitting={socket.isSubmitting}
          errorMsg={socket.errorMsg}
          clearError={socket.clearError}
          catalogStatus={entryCatalogStatus}
        />
      )}

      {roomState && roomState.phase === 'LOBBY' && (
        <HitOMissLobbyView
          roomState={roomState}
          playerId={socket.playerId}
          isHost={socket.isHost}
          onLeave={handleLeaveToMenu}
          onUpdateConfig={socket.actions.updateConfig}
          onAddManualPlayer={socket.actions.addManualPlayer}
          onRemovePlayer={socket.actions.removePlayer}
          onAssignTeam={socket.actions.assignPlayerTeam}
          onCreateTeam={socket.actions.createTeam}
          onDeleteTeam={socket.actions.deleteTeam}
          onBalanceTeams={socket.actions.balanceTeams}
          onStartGame={socket.actions.startGame}
        />
      )}

      {roomState &&
        (roomState.phase === 'SHARED_HANDOFF' ||
          roomState.phase === 'COUNTDOWN' ||
          roomState.phase === 'ROUND_ACTIVE') && (
          <HitOMissPlayView
            roomState={roomState}
            playerId={socket.playerId}
            isHost={socket.isHost}
            remainingMs={socket.remainingMs}
            countdownMs={socket.countdownMs}
            isGuessPending={socket.isGuessPending}
            lastFeedback={socket.lastFeedback}
            clearLastFeedback={socket.clearLastFeedback}
            playbackGrant={socket.playbackGrant}
            onBeginSharedTurn={socket.actions.beginSharedTurn}
            onRegisterExcerptPlay={socket.actions.registerExcerptPlay}
            onReportAudioError={socket.actions.reportAudioError}
            onSubmitGuess={socket.actions.submitGuess}
            onSkipRound={socket.actions.skipRound}
            onLeave={handleLeaveToMenu}
            onPlayingStateChange={setIsExcerptPlaying}
          />
        )}

      {roomState && roomState.phase === 'ROUND_REVEAL' && (
        <HitOMissRevealView
          roomState={roomState}
          isHost={socket.isHost}
          onNextRound={socket.actions.nextRound}
          onEndMatch={socket.actions.endMatch}
        />
      )}

      {roomState && roomState.phase === 'FINAL_RESULTS' && (
        <HitOMissFinalView
          roomState={roomState}
          isHost={socket.isHost}
          onPlayAgain={socket.actions.playAgain}
          onReturnToLobby={socket.actions.returnToLobby}
          onLeave={handleLeaveToMenu}
        />
      )}
    </div>
  );
};
