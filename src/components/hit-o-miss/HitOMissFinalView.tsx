import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { HomRoomState } from '../../types/hitOMiss';

interface HitOMissFinalViewProps {
  roomState: HomRoomState;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const HitOMissFinalView: React.FC<HitOMissFinalViewProps> = ({
  roomState,
  isHost,
  onPlayAgain,
  onReturnToLobby,
  onLeave,
}) => {
  const standings = roomState.finalStandings;
  const isTeamMode = roomState.config.gameMode === 'TEAM';

  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const sortedTeams = [...roomState.teams].sort((a, b) => b.score - a.score);

  const winningNames = isTeamMode
    ? roomState.teams
        .filter((t) => standings?.winningTeamIds.includes(t.id))
        .map((t) => t.name)
    : roomState.players
        .filter((p) => standings?.winningPlayerIds.includes(p.id))
        .map((p) => p.name);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    try {
      confetti({
        particleCount: 75,
        spread: 68,
        origin: { y: 0.6 },
        colors: ['#22d3ee', '#a855f7', '#ec4899', '#e2e8f0'],
      });
    } catch {
      // Ignore canvas confetti failures
    }
  }, []);

  return (
    <div className="relative z-10 min-h-screen w-full max-w-4xl mx-auto px-4 sm:px-8 py-10 flex flex-col items-center justify-center gap-7">
      <div className="text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-600 text-slate-950 flex items-center justify-center shadow-[0_0_40px_rgba(34,211,238,0.4)]">
          <Trophy className="w-9 h-9" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-cyan-300 tabular-nums">
          Fin de la partida · {standings?.totalRoundsPlayed ?? roomState.currentRound} rondas
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-black text-white">
          {standings?.isTie
            ? `Empate: ${winningNames.join(' · ')}`
            : winningNames[0] || 'Partida completada'}
        </h1>
        {standings?.poolNotice && (
          <p className="text-xs text-amber-200">{standings.poolNotice}</p>
        )}
      </div>

      {/* Standings table */}
      <section className="w-full rounded-3xl bg-slate-950/70 backdrop-blur-md border border-white/10 p-5 sm:p-7">
        <ul className="divide-y divide-white/[0.08]">
          {isTeamMode
            ? sortedTeams.map((team, idx) => {
                const isWinner = standings?.winningTeamIds.includes(team.id);
                return (
                  <li key={team.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 font-display text-xl font-black text-slate-400 tabular-nums">
                        {idx + 1}
                      </span>
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                      <span className={`text-base font-bold truncate ${isWinner ? 'text-cyan-200' : 'text-white'}`}>
                        {team.name}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-2xl font-black text-white tabular-nums">
                        {team.score}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {team.perfectHits} plenos · {team.titleHits} títulos
                      </p>
                    </div>
                  </li>
                );
              })
            : sortedPlayers.map((player, idx) => {
                const isWinner = standings?.winningPlayerIds.includes(player.id);
                return (
                  <li key={player.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 font-display text-xl font-black text-slate-400 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="text-2xl shrink-0">{player.avatar}</span>
                      <span className={`text-base font-bold truncate ${isWinner ? 'text-cyan-200' : 'text-white'}`}>
                        {player.name}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-2xl font-black text-white tabular-nums">
                        {player.score}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {player.perfectHits} plenos · {player.titleHits} títulos
                      </p>
                    </div>
                  </li>
                );
              })}
        </ul>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {isHost && (
          <>
            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[50px] px-7 rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-black text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer hover:brightness-110 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar otra vez</span>
            </button>
            <button
              type="button"
              onClick={onReturnToLobby}
              className="min-h-[50px] px-6 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-bold text-sm sm:text-base cursor-pointer transition-colors"
            >
              Volver a la sala
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[50px] px-6 rounded-2xl bg-transparent hover:bg-white/[0.08] border border-white/15 text-slate-200 font-semibold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Menú principal</span>
        </button>
      </div>
    </div>
  );
};
