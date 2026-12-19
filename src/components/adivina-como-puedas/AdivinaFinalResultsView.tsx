import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Home, RotateCcw, Settings2, Trophy } from 'lucide-react';
import { AcpRoomState } from '../../types/adivinaComoPuedas';
import { computeWinners } from '../../data/adivinaComoPuedas/engine';

interface AdivinaFinalResultsViewProps {
  room: AcpRoomState;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onExitToMenu: () => void;
}

export const AdivinaFinalResultsView: React.FC<AdivinaFinalResultsViewProps> = ({
  room,
  isHost,
  onPlayAgain,
  onReturnToLobby,
  onExitToMenu,
}) => {
  const { rankedTeams, winningTeamIds, winnerTeamName } = computeWinners(room.teams);
  const topTeam = rankedTeams[0];
  const isTie = winningTeamIds.length > 1;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setTimeout(() => {
      confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.55 },
        colors: rankedTeams.map((t) => t.color).concat(['#f59e0b', '#ffffff']),
      });
    }, 180);

    return () => clearTimeout(timer);
    // Celebrate once on entering final results
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-2xl mx-auto w-full gap-6">
      {/* Winner Hero */}
      <div
        className="w-full rounded-3xl bg-slate-900/90 border border-amber-400/35 p-6 sm:p-8 text-center relative overflow-hidden shadow-2xl"
        style={{
          boxShadow: topTeam ? `0 25px 60px -15px ${topTeam.color}40` : undefined,
        }}
      >
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 shadow-lg shadow-amber-500/30 mb-4">
          <Trophy className="w-10 h-10 text-slate-950" />
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300 mb-1">
          {isTie ? 'Empate en lo más alto' : 'Equipo ganador'}
        </p>

        <h2 className="font-display text-3xl sm:text-5xl text-white leading-tight">
          {winnerTeamName ?? 'Fin de la partida'}
        </h2>

        {topTeam && (
          <p className="mt-2 text-lg font-extrabold text-amber-300 tabular-nums">
            {topTeam.score} puntos
          </p>
        )}
      </div>

      {/* Full Rankings */}
      <section className="w-full rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5">
        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-3 px-1">
          Clasificación final · {room.config.totalRounds} rondas
        </h3>
        <ul className="space-y-2.5">
          {rankedTeams.map((team, idx) => {
            const isWinner = winningTeamIds.includes(team.id);
            const members = room.players.filter((p) => p.teamId === team.id);
            return (
              <li
                key={team.id}
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 border ${
                  isWinner
                    ? 'bg-amber-500/12 border-amber-400/45'
                    : 'bg-slate-950/65 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center text-sm font-black tabular-nums shrink-0 ${
                      isWinner ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: team.color }} />
                      <p className="font-extrabold text-white truncate">{team.name}</p>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5 tabular-nums">
                      {team.correctTotal} aciertos · {team.skippedTotal} pasadas
                      {members.length > 0 ? ` · ${members.map((m) => m.name).join(', ')}` : ''}
                    </p>
                  </div>
                </div>
                <span className="text-2xl font-black text-amber-300 tabular-nums shrink-0">
                  {team.score}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Actions */}
      <div className="w-full flex flex-col sm:flex-row gap-3">
        {isHost ? (
          <>
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-base inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              Jugar de nuevo
            </button>
            <button
              type="button"
              onClick={onReturnToLobby}
              className="min-h-[54px] px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              Cambiar ajustes
            </button>
          </>
        ) : (
          <div className="flex-1 min-h-[54px] rounded-2xl bg-white/5 border border-white/10 text-slate-300 font-semibold text-sm flex items-center justify-center px-4 text-center">
            Esperando a que el anfitrión inicie otra partida...
          </div>
        )}
        <button
          type="button"
          onClick={onExitToMenu}
          className="min-h-[54px] px-5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          Menú
        </button>
      </div>
    </div>
  );
};
