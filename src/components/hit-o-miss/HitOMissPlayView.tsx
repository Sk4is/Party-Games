import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Music,
  Send,
  Smartphone,
  Sparkles,
  LogOut,
} from 'lucide-react';
import {
  HomGuessFeedbackEvent,
  HomRoomState,
} from '../../types/hitOMiss';
import { useVisualViewport } from '../rarisimo/useVisualViewport';
import { hitOMissAudio } from './hitOMissAudio';
import { HitOMissWaveformButton } from './HitOMissWaveformButton';
import {
  HitOMissSuccessOverlay,
  HomSuccessOriginRect,
} from './HitOMissSuccessOverlay';
import { HomPlaybackGrant } from '../../hooks/useHitOMissSocket';

interface HitOMissPlayViewProps {
  roomState: HomRoomState;
  playerId: string;
  isHost: boolean;
  remainingMs: number;
  countdownMs: number;
  isGuessPending: boolean;
  lastFeedback: HomGuessFeedbackEvent | null;
  clearLastFeedback: () => void;
  playbackGrant: HomPlaybackGrant | null;
  onBeginSharedTurn: (roundId: string, targetPlayerId: string) => void;
  onRegisterExcerptPlay: (roundId: string) => void;
  onReportAudioError: (roundId: string, reason?: string) => void;
  onSubmitGuess: (roundId: string, payload: { artistText?: string; titleText?: string; forPlayerId?: string }) => boolean;
  onSkipRound: (roundId: string, forPlayerId?: string) => void;
  onLeave: () => void;
  onPlayingStateChange: (playing: boolean) => void;
}

export const HitOMissPlayView: React.FC<HitOMissPlayViewProps> = ({
  roomState,
  isHost,
  remainingMs,
  countdownMs,
  isGuessPending,
  lastFeedback,
  clearLastFeedback,
  playbackGrant,
  onBeginSharedTurn,
  onRegisterExcerptPlay,
  onReportAudioError,
  onSubmitGuess,
  onSkipRound,
  onLeave,
  onPlayingStateChange,
}) => {
  const viewport = useVisualViewport();
  const [artistInput, setArtistInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [isPlayingExcerpt, setIsPlayingExcerpt] = useState(false);
  const [excerptProgress, setExcerptProgress] = useState(0);
  const [wrongNotice, setWrongNotice] = useState<string | null>(null);
  const [audioErrorNotice, setAudioErrorNotice] = useState<string | null>(null);
  const [activeSuccess, setActiveSuccess] = useState<HomGuessFeedbackEvent | null>(null);
  const [originRect, setOriginRect] = useState<HomSuccessOriginRect | null>(null);

  const artistInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const lastHandledEventIdRef = useRef<string | null>(null);
  const startedGrantKeyRef = useRef<string | null>(null);
  const playRequestLockRef = useRef(false);

  const activeRound = roomState.activeRound;
  const myProgress = activeRound?.myProgress;
  const isShared = roomState.config.deviceMode === 'SHARED';
  const sharedPlayer =
    isShared && activeRound?.sharedActivePlayerId
      ? roomState.players.find((p) => p.id === activeRound.sharedActivePlayerId) ?? null
      : null;

  // Reset local inputs cleanly when a new round or SHARED turn begins
  useEffect(() => {
    setArtistInput('');
    setTitleInput('');
    setExcerptProgress(0);
    setIsPlayingExcerpt(false);
    setWrongNotice(null);
    setAudioErrorNotice(null);
    hitOMissAudio.stopExcerpt();
    onPlayingStateChange(false);
    startedGrantKeyRef.current = null;
    playRequestLockRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRound?.roundId, activeRound?.sharedTurnIndex]);

  // Stop audio on unmount
  useEffect(() => {
    return () => {
      hitOMissAudio.stopExcerpt();
      onPlayingStateChange(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trigger real audio playback once server grants the single 10s excerpt window
  useEffect(() => {
    if (!playbackGrant || !activeRound?.audioStreamPath || playbackGrant.roundId !== activeRound.roundId) {
      return;
    }
    const grantKey = `${playbackGrant.roundId}:${playbackGrant.startedAt}`;
    if (startedGrantKeyRef.current === grantKey) return;
    startedGrantKeyRef.current = grantKey;

    setIsPlayingExcerpt(true);
    setExcerptProgress(0);
    setAudioErrorNotice(null);
    playRequestLockRef.current = false;
    onPlayingStateChange(true);

    void hitOMissAudio.playExcerpt({
      streamUrl: activeRound.audioStreamPath,
      startSec: playbackGrant.excerptStartSec,
      endSec: playbackGrant.excerptEndSec,
      onProgress: (p) => setExcerptProgress(p),
      onEnded: () => {
        setIsPlayingExcerpt(false);
        playRequestLockRef.current = false;
        onPlayingStateChange(false);
      },
      onError: (reason) => {
        setIsPlayingExcerpt(false);
        setExcerptProgress(0);
        playRequestLockRef.current = false;
        setAudioErrorNotice(`${reason} Sin penalización al saltar.`);
        onPlayingStateChange(false);
        onReportAudioError(activeRound.roundId, reason);
      },
    });
  }, [activeRound, onPlayingStateChange, onReportAudioError, playbackGrant]);

  // Handle private feedback events (triggers FLIP overlay + subtle chimes)
  useEffect(() => {
    if (!lastFeedback || lastFeedback.eventId === lastHandledEventIdRef.current) return;
    lastHandledEventIdRef.current = lastFeedback.eventId;

    const sfx = roomState.config.soundEffectsEnabled;

    if (lastFeedback.kind === 'ARTIST_ONLY') {
      const rect = artistInputRef.current?.getBoundingClientRect();
      setOriginRect(rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null);
      setActiveSuccess(lastFeedback);
      setArtistInput('');
      setWrongNotice(null);
      hitOMissAudio.playChime('artist', sfx);
    } else if (lastFeedback.kind === 'TITLE_ONLY') {
      const rect = titleInputRef.current?.getBoundingClientRect();
      setOriginRect(rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null);
      setActiveSuccess(lastFeedback);
      setTitleInput('');
      setWrongNotice(null);
      hitOMissAudio.playChime('title', sfx);
    } else if (lastFeedback.kind === 'BOTH_CORRECT') {
      const aRect = artistInputRef.current?.getBoundingClientRect();
      const tRect = titleInputRef.current?.getBoundingClientRect();
      if (aRect && tRect) {
        setOriginRect({
          x: (aRect.left + tRect.left + aRect.width) / 2,
          y: (aRect.top + tRect.bottom) / 2,
        });
      } else {
        setOriginRect(null);
      }
      setActiveSuccess(lastFeedback);
      setArtistInput('');
      setTitleInput('');
      setWrongNotice(null);
      hitOMissAudio.playChime('both', sfx);
    } else if (lastFeedback.kind === 'WRONG') {
      setWrongNotice('No coincide. ¡Sigue intentándolo!');
      hitOMissAudio.playChime('wrong', sfx);
      const t = setTimeout(() => setWrongNotice(null), 2000);
      clearLastFeedback();
      return () => clearTimeout(t);
    } else if (lastFeedback.kind === 'SKIPPED') {
      setWrongNotice(lastFeedback.reason || 'Ronda saltada.');
      hitOMissAudio.playChime('skip', sfx);
    }

    clearLastFeedback();
  }, [clearLastFeedback, lastFeedback, roomState.config.soundEffectsEnabled]);

  if (!activeRound || !myProgress) return null;

  const isCompact = viewport.isKeyboardOpen || viewport.isCompactHeight;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timerRatio =
    activeRound.answerTimerSeconds > 0
      ? Math.max(0, Math.min(1, remainingMs / (activeRound.answerTimerSeconds * 1000)))
      : 0;
  const isUrgent = remainingSec <= 5 && roomState.phase === 'ROUND_ACTIVE';

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (roomState.phase !== 'ROUND_ACTIVE' || myProgress.completed || isGuessPending) return;
    const artistText = myProgress.artistCorrect ? '' : artistInput.trim();
    const titleText = myProgress.titleCorrect ? '' : titleInput.trim();
    if (!artistText && !titleText) return;
    onSubmitGuess(activeRound.roundId, {
      artistText: artistText || undefined,
      titleText: titleText || undefined,
      forPlayerId: isShared ? activeRound.sharedActivePlayerId ?? undefined : undefined,
    });
  };

  // SHARED device handoff screen
  if (roomState.phase === 'SHARED_HANDOFF') {
    const prevReveal = roomState.lastReveal;
    return (
      <div className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center px-5 py-8 text-center max-w-xl mx-auto gap-6">
        {prevReveal && prevReveal.roundNumber === activeRound.roundNumber && (
          <div className="w-full rounded-2xl bg-white/[0.04] border border-white/10 p-4 text-left text-sm">
            <p className="text-xs text-slate-400">Turno anterior:</p>
            <p className="font-bold text-white mt-0.5">
              {prevReveal.title} — <span className="text-violet-200">{prevReveal.artist}</span>
            </p>
          </div>
        )}

        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-xl">
          <Smartphone className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
            Ronda {activeRound.roundNumber} de {activeRound.totalRounds}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-black text-white">
            Turno de {sharedPlayer?.name || 'siguiente jugador'}
          </h2>
          <p className="text-sm text-slate-300">
            Pasa el dispositivo. Se cargará una canción nueva sin revelar.
          </p>
        </div>

        {isHost && sharedPlayer ? (
          <button
            type="button"
            onClick={() => onBeginSharedTurn(activeRound.roundId, sharedPlayer.id)}
            className="min-h-[54px] px-8 rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-black text-base shadow-[0_10px_28px_rgba(34,211,238,0.28)] cursor-pointer hover:brightness-110 transition-all"
          >
            Estoy listo
          </button>
        ) : (
          <p className="text-sm text-violet-200">Esperando al anfitrión...</p>
        )}
      </div>
    );
  }

  // Short countdown screen
  if (roomState.phase === 'COUNTDOWN') {
    const countVal = Math.max(1, Math.ceil(countdownMs / 1000));
    return (
      <div className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center px-5 text-center gap-4">
        <p className="text-sm font-bold uppercase tracking-widest text-cyan-300 tabular-nums">
          Ronda {activeRound.roundNumber} / {activeRound.totalRounds}
        </p>
        <div className="font-display text-8xl sm:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-b from-cyan-300 to-violet-400 tabular-nums drop-shadow-[0_0_40px_rgba(34,211,238,0.45)]">
          {countVal}
        </div>
        <p className="text-sm text-slate-300">¿Reconoces esta canción?</p>
      </div>
    );
  }

  return (
    <>
      <div
        className="relative z-10 w-full flex flex-col max-w-3xl mx-auto px-4 sm:px-6"
        style={{
          minHeight: viewport.isMobile ? `${viewport.height}px` : '100dvh',
          paddingTop: isCompact ? '10px' : '20px',
          paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Top HUD — compact, clean, tabular numerals */}
        <header className={`flex items-center justify-between gap-3 ${isCompact ? 'mb-2' : 'mb-5'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onLeave}
              aria-label="Salir de la sala"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                Ronda {activeRound.roundNumber}/{activeRound.totalRounds}
              </p>
              <p className="text-xs text-slate-300 truncate">
                {isShared && sharedPlayer
                  ? `Turno de ${sharedPlayer.name}`
                  : `Puntos esta ronda: ${myProgress.pointsEarned >= 0 ? `+${myProgress.pointsEarned}` : myProgress.pointsEarned}`}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p
              className={`font-display text-2xl sm:text-3xl font-black leading-none tabular-nums ${
                isUrgent ? 'text-rose-400' : 'text-white'
              }`}
            >
              {remainingSec}s
            </p>
          </div>
        </header>

        {/* Subtle linear timer bar */}
        <div className={`w-full h-1.5 rounded-full bg-white/10 overflow-hidden ${isCompact ? 'mb-3' : 'mb-6'}`}>
          <div
            className={`h-full transition-all duration-100 ease-linear ${
              isUrgent ? 'bg-rose-400' : 'bg-gradient-to-r from-cyan-400 to-violet-500'
            }`}
            style={{ width: `${timerRatio * 100}%` }}
          />
        </div>

        {/* Center stage: title prompt + Play button + waveform (zero era/genre clues) */}
        <div className={`flex flex-col items-center justify-center ${isCompact ? 'py-1 gap-2' : 'flex-1 py-4 gap-5'}`}>
          {!isCompact && (
            <h2 className="font-display text-2xl sm:text-3xl font-black text-white text-center tracking-tight">
              ¿Reconoces esta canción?
            </h2>
          )}

          <HitOMissWaveformButton
            audioAvailable={activeRound.audioAvailable}
            isPlaying={isPlayingExcerpt}
            hasPlayed={myProgress.excerptListened}
            progress={excerptProgress}
            compact={isCompact}
            disabled={myProgress.completed}
            unavailableLabel={
              activeRound.sessionMode === 'DEMO_NO_AUDIO'
                ? 'Modo demo sin audio'
                : 'Audio no disponible'
            }
            onPlay={() => {
              if (playRequestLockRef.current || isPlayingExcerpt || myProgress.excerptListened) return;
              playRequestLockRef.current = true;
              setAudioErrorNotice(null);
              // Unlock audio synchronously inside real user gesture for Android Chrome / iOS Safari
              hitOMissAudio.unlockAudioFromUserGesture();
              onRegisterExcerptPlay(activeRound.roundId);
              // Safety unlock if server response never arrives (e.g. brief disconnect)
              window.setTimeout(() => {
                playRequestLockRef.current = false;
              }, 2500);
            }}
          />

          {audioErrorNotice && (
            <p className="text-xs text-amber-200/95 text-center max-w-sm" role="alert">
              {audioErrorNotice}
            </p>
          )}

          {/* Honest structural clue ONLY in DEMO_NO_AUDIO mode (no year, decade, genre or country) */}
          {activeRound.sessionMode === 'DEMO_NO_AUDIO' && activeRound.demoClue && (
            <div className={`w-full max-w-md rounded-2xl bg-slate-950/60 border border-cyan-400/20 text-center ${isCompact ? 'p-2.5' : 'p-4'}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center justify-center gap-1.5">
                <Music className="w-3.5 h-3.5" />
                <span>Modo demostración sin audio</span>
              </p>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-200 font-mono">
                Artista: {activeRound.demoClue.artistInitials} · Título:{' '}
                {activeRound.demoClue.titleWordLengths.map((len) => '_'.repeat(Math.min(len, 6))).join(' ')}
              </p>
            </div>
          )}

          {!isCompact && activeRound.sessionMode === 'AUTHORIZED_AUDIO' && !activeRound.audioAvailable && (
            <p className="text-xs text-amber-200/90 text-center max-w-sm">
              {activeRound.audioUnavailableReason || 'No se pudo cargar el audio. Saltar no tendrá penalización.'}
            </p>
          )}
        </div>

        {/* Inputs + Submit + Skip (always visible even with mobile keyboard open) */}
        <form onSubmit={handleSubmit} className="mt-auto space-y-2.5 sm:space-y-3 pt-2">
          {/* Private feedback line for wrong guess / skip */}
          {wrongNotice && (
            <p className="text-center text-xs sm:text-sm font-semibold text-rose-300" role="status">
              {wrongNotice}
            </p>
          )}

          {/* Artist input (+1) */}
          <div className="relative">
            {myProgress.artistCorrect ? (
              <div className="min-h-[48px] px-4 rounded-xl bg-violet-500/20 border border-violet-400/50 flex items-center justify-between gap-2 text-sm font-bold text-violet-100">
                <span className="truncate">{myProgress.matchedArtistLabel}</span>
                <span className="inline-flex items-center gap-1 text-xs text-violet-200 shrink-0 tabular-nums">
                  <CheckCircle2 className="w-4 h-4" /> +1
                </span>
              </div>
            ) : (
              <input
                ref={artistInputRef}
                type="text"
                disabled={myProgress.completed}
                value={artistInput}
                onChange={(e) => setArtistInput(e.target.value)}
                placeholder="Escribe el artista... (+1)"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-400 text-sm sm:text-base focus:outline-none focus:border-violet-400 transition-colors disabled:opacity-50"
              />
            )}
          </div>

          {/* Title input (+5) */}
          <div className="relative">
            {myProgress.titleCorrect ? (
              <div className="min-h-[48px] px-4 rounded-xl bg-cyan-500/20 border border-cyan-300/60 flex items-center justify-between gap-2 text-sm font-bold text-cyan-100">
                <span className="truncate">{myProgress.matchedTitleLabel}</span>
                <span className="inline-flex items-center gap-1 text-xs text-cyan-200 shrink-0 tabular-nums">
                  <Sparkles className="w-4 h-4" /> +5
                </span>
              </div>
            ) : (
              <input
                ref={titleInputRef}
                type="text"
                disabled={myProgress.completed}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Escribe el título... (+5)"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-400 text-sm sm:text-base focus:outline-none focus:border-cyan-400 transition-colors disabled:opacity-50"
              />
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <button
              type="button"
              disabled={myProgress.completed}
              onClick={() =>
                onSkipRound(
                  activeRound.roundId,
                  isShared ? activeRound.sharedActivePlayerId ?? undefined : undefined
                )
              }
              className="min-h-[48px] px-4 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 disabled:opacity-40 border border-white/10 hover:border-rose-400/40 text-slate-200 hover:text-rose-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <FastForward className="w-4 h-4 shrink-0" />
              <span>
                Saltar (
                {activeRound.sessionMode === 'AUTHORIZED_AUDIO' && !activeRound.audioAvailable
                  ? '0'
                  : roomState.config.skipPenalty}
                )
              </span>
            </button>

            <button
              type="submit"
              disabled={
                myProgress.completed ||
                isGuessPending ||
                (!artistInput.trim() && !titleInput.trim())
              }
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
            >
              <Send className="w-4 h-4" />
              <span>{myProgress.completed ? '¡Listo!' : isGuessPending ? 'Comprobando...' : 'Enviar'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Private FLIP success overlay — never remounts inputs or resets timer */}
      <HitOMissSuccessOverlay
        feedback={activeSuccess}
        originRect={originRect}
        onComplete={() => setActiveSuccess(null)}
      />
    </>
  );
};
