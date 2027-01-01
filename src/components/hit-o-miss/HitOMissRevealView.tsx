import React from 'react';
import { ArrowRight, CheckCircle2, Flag, SkipForward, XCircle } from 'lucide-react';
import { HomRoomState } from '../../types/hitOMiss';
import { HitOMissArtwork } from './HitOMissArtwork';

interface HitOMissRevealViewProps {
  roomState: HomRoomState;
  isHost: boolean;
  onNextRound: () => void;
  onEndMatch: () => void;
}

export const HitOMissRevealView: React.FC<HitOMissRevealViewProps> = ({
  roomState,
  isHost,
  onNextRound,
  onEndMatch,
}) => {
  const reveal = roomState.lastReveal;
  if (!reveal) return null;

  const isTeamMode = roomState.config.gameMode === 'TEAM';
  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const sortedTeams = [...roomState.teams].sort((a, b) => b.score - a.score);
  const isFinalRound = roomState.currentRound >= roomState.config.totalRounds;

  return (
    <div className="relative z-10 min-h-screen w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-9 flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-cyan-300 tabular-nums">
          Ronda {reveal.roundNumber} de {roomState.config.totalRounds}
        </p>
        {isHost && (
          <button
            type="button"
            onClick={onEndMatch}
            className="min-h-[44px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Flag className="w-4 h-4" />
            <span>Terminar</span>
          </button>
        )}
      </header>

      {/* Official song reveal hero */}
      <section className="rounded-3xl bg-slate-950/70 backdrop-blur-md border border-cyan-400/25 p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-6 sm:gap-8 shadow-[0_20px_60px_rgba(34,211,238,0.12)]">
        <HitOMissArtwork
          artwork={reveal.artwork}
          title={reveal.title}
          artist={reveal.artist}
          size="lg"
          spinning
        />

        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-300">
            Canción revelada
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-black text-white leading-tight break-words">
            {reveal.title}
          </h2>
          <p className="text-lg sm:text-2xl font-bold text-cyan-200">
            {reveal.artist}
            {reveal.featuredArtists.length > 0 && (
              <span className="text-violet-200 font-medium text-base sm:text-xl">
                {' '}
                feat. {reveal.featuredArtists.join(', ')}
              </span>
            )}
          </p>
          <p className="text-sm text-slate-300/85 tabular-nums">
            {reveal.year} · {reveal.genre} · {reveal.country}
            {reveal.albumRef ? ` · ${reveal.albumRef}` : ''}
          </p>
          {reveal.licenseLabel && (
            <p className="text-xs text-cyan-200/80">
              Licencia:{' '}
              {reveal.attributionUrl && reveal.attributionUrl.startsWith('https://creativecommons.org/') ? (
                <a
                  href={reveal.attributionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-cyan-100"
                >
                  {reveal.licenseLabel}
                </a>
              ) : (
                <span>{reveal.licenseLabel}</span>
              )}
            </p>
          )}
        </div>
      </section>

      {/* Split grid: Round breakdown & Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 rounded-3xl bg-slate-950/60 backdrop-blur-md border border-white/10 p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-xl font-black text-white">
            Resultados de la ronda
          </h3>
          <ul className="divide-y divide-white/[0.07]">
            {reveal.playerResults.map((res) => (
              <li key={res.playerId} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl shrink-0">{res.playerAvatar}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{res.playerName}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      {res.skipped ? (
                        <span className="inline-flex items-center gap-1 text-rose-300">
                          <SkipForward className="w-3.5 h-3.5" /> Saltó
                        </span>
                      ) : res.artistCorrect && res.titleCorrect ? (
                        <span className="inline-flex items-center gap-1 text-cyan-300">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Artista y título
                        </span>
                      ) : res.titleCorrect ? (
                        <span className="inline-flex items-center gap-1 text-cyan-300">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Solo título
                        </span>
                      ) : res.artistCorrect ? (
                        <span className="inline-flex items-center gap-1 text-violet-300">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Solo artista
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <XCircle className="w-3.5 h-3.5" /> Sin acierto
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-display text-lg font-black tabular-nums shrink-0 ${
                    res.pointsAwarded > 0
                      ? 'text-cyan-300'
                      : res.pointsAwarded < 0
                      ? 'text-rose-400'
                      : 'text-slate-500'
                  }`}
                >
                  {res.pointsAwarded > 0 ? `+${res.pointsAwarded}` : res.pointsAwarded}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-6 rounded-3xl bg-slate-950/60 backdrop-blur-md border border-white/10 p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-xl font-black text-white">
            Clasificación general
          </h3>

          {isTeamMode ? (
            <ul className="divide-y divide-white/[0.07]">
              {sortedTeams.map((team, idx) => (
                <li key={team.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-display text-lg font-black text-slate-400 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: team.color }}
                    />
                    <span className="text-sm font-bold text-white truncate">{team.name}</span>
                  </div>
                  <span className="font-display text-xl font-black text-cyan-200 tabular-nums">
                    {team.score}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {sortedPlayers.map((player, idx) => (
                <li key={player.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-display text-lg font-black text-slate-400 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-xl shrink-0">{player.avatar}</span>
                    <span className="text-sm font-bold text-white truncate">{player.name}</span>
                  </div>
                  <span className="font-display text-xl font-black text-cyan-200 tabular-nums">
                    {player.score}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Host advance */}
      <div className="flex justify-center pt-1">
        {isHost ? (
          <button
            type="button"
            onClick={onNextRound}
            className="min-h-[54px] px-10 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 hover:brightness-110 text-slate-950 font-black text-base shadow-[0_10px_28px_rgba(34,211,238,0.28)] inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <span>{isFinalRound ? 'Ver podio final' : 'Siguiente ronda'}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        ) : (
          <p className="text-sm text-violet-200 font-medium">
            Esperando a que el anfitrión avance...
          </p>
        )}
      </div>
    </div>
  );
};
