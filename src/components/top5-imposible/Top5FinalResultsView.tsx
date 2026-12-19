import React from 'react';
import { Trophy, RotateCcw, Home, Users, AlertTriangle } from 'lucide-react';
import { T5iRoomState } from '../../types/top5Imposible';

interface Top5FinalResultsViewProps {
  roomState: T5iRoomState;
  isHost: boolean;
  actions: {
    playAgain: () => void;
    returnToLobby: () => void;
  };
}

export const Top5FinalResultsView: React.FC<Top5FinalResultsViewProps> = ({
  roomState,
  isHost,
  actions,
}) => {
  const standings = roomState.finalStandings;
  const isTeamMode = roomState.config.gameMode === 'TEAM';

  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const sortedTeams = [...roomState.teams].sort((a, b) => b.score - a.score);

  const winnerTitle = (() => {
    if (!standings) return 'Fin de la partida';
    if (isTeamMode) {
      const names = roomState.teams
        .filter((t) => standings.winningTeamIds.includes(t.id))
        .map((t) => t.name);
      return standings.isTie ? `Empate: ${names.join(' y ')}` : `¡Gana ${names[0] || 'el equipo'}!`;
    }
    const names = roomState.players
      .filter((p) => standings.winningPlayerIds.includes(p.id))
      .map((p) => p.name);
    return standings.isTie ? `Empate: ${names.join(' y ')}` : `¡Gana ${names[0] || 'el campeón'}!`;
  })();

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 pb-12 space-y-6">
      <section className="rounded-3xl bg-gradient-to-b from-amber-500/15 via-slate-900 to-slate-900 border border-amber-400/35 p-7 sm:p-9 text-center space-y-3 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
          <Trophy className="w-9 h-9 text-amber-300" />
        </div>
        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
          Resultado final · {standings?.totalRoundsPlayed ?? roomState.currentRound} rondas
        </div>
        <h2 className="text-3xl sm:text-4xl font-black text-white font-display">
          {winnerTitle}
        </h2>
        {standings?.poolExhausted && standings.poolExhaustedMessage && (
          <div className="inline-flex items-center gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3.5 py-2 mt-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{standings.poolExhaustedMessage}</span>
          </div>
        )}
      </section>

      {isTeamMode && (
        <section className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-cyan-400" />
            Clasificación por equipos
          </h3>
          <div className="space-y-2">
            {sortedTeams.map((t, idx) => {
              const isWin = standings?.winningTeamIds.includes(t.id);
              return (
                <div
                  key={t.id}
                  className={`flex items-center justify-between p-4 rounded-2xl border ${
                    isWin
                      ? 'bg-amber-500/10 border-amber-400/50'
                      : 'bg-slate-950/70 border-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-black tabular-nums text-slate-400 w-7">
                      #{idx + 1}
                    </span>
                    <span
                      className="w-4 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <div>
                      <div className="text-base font-black text-white">{t.name}</div>
                      <div className="text-xs text-slate-400">
                        {t.validUniqueCount} válidas · {t.duplicateCount} duplicadas · {t.roundBestCount} oro
                      </div>
                    </div>
                  </div>
                  <div className="text-2xl font-black text-white tabular-nums">{t.score}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Estadísticas individuales
        </h3>
        <div className="space-y-2">
          {sortedPlayers.map((p, idx) => {
            const isWin = !isTeamMode && standings?.winningPlayerIds.includes(p.id);
            const team = roomState.teams.find((t) => t.id === p.teamId);
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border ${
                  isWin
                    ? 'bg-amber-500/10 border-amber-400/50'
                    : 'bg-slate-950/70 border-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm font-black tabular-nums text-slate-500 w-6 shrink-0">
                    #{idx + 1}
                  </span>
                  <span className="text-2xl shrink-0">{p.avatar}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-white truncate">{p.name}</span>
                      {isTeamMode && team && (
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md text-slate-950"
                          style={{ backgroundColor: team.color }}
                        >
                          {team.name}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {p.validUniqueCount} únicas · {p.duplicateCount} dup. · {p.outsideRankingCount} fuera · {p.roundBestCount} oro
                    </div>
                  </div>
                </div>
                <div className="text-xl font-black text-white tabular-nums shrink-0">
                  {p.score}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {isHost ? (
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => actions.playAgain()}
            className="flex-1 min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-base flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <RotateCcw className="w-5 h-5" />
            Jugar revancha
          </button>
          <button
            type="button"
            onClick={() => actions.returnToLobby()}
            className="flex-1 min-h-[52px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-5 h-5" />
            Volver al lobby
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-900/70 border border-white/5 p-4 text-center text-sm text-slate-400">
          Esperando a que el anfitrión inicie la revancha o vuelva al lobby...
        </div>
      )}
    </div>
  );
};
