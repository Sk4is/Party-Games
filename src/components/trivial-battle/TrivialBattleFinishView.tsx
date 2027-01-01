import React, { useEffect } from 'react';
import { Home, RotateCcw, Trophy, Users } from 'lucide-react';
import type { TrivialFinalStandings } from '../../types/trivialBattle';
import { trivialAudio } from './trivialAudio';

interface TrivialBattleFinishViewProps {
  standings: TrivialFinalStandings;
  playerId: string;
  isHost: boolean;
  onRestartMatch: () => void;
  onReturnToLobby: () => void;
  onExitToMenu: () => void;
}

function formatSeconds(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(1)} s`;
}

export const TrivialBattleFinishView: React.FC<TrivialBattleFinishViewProps> = ({
  standings,
  playerId,
  isHost,
  onRestartMatch,
  onReturnToLobby,
  onExitToMenu,
}) => {
  useEffect(() => {
    trivialAudio.playFinishFanfare();
  }, []);

  const isSolo = standings.stats.length === 1;
  const soloStat = isSolo ? standings.stats[0] : null;

  const top3 = standings.stats.slice(0, 3);
  // Display podium in classic 2nd - 1st - 3rd order when 3+ players
  const podiumOrder =
    top3.length >= 3
      ? [
          { stat: top3[1], height: 'h-24 sm:h-28', accent: 'from-slate-400 to-slate-200', place: 2 },
          { stat: top3[0], height: 'h-32 sm:h-40', accent: 'from-amber-400 to-yellow-200', place: 1 },
          { stat: top3[2], height: 'h-20 sm:h-24', accent: 'from-orange-500 to-amber-300', place: 3 },
        ]
      : top3.map((stat, i) => ({
          stat,
          height: i === 0 ? 'h-32 sm:h-40' : 'h-24 sm:h-28',
          accent: i === 0 ? 'from-amber-400 to-yellow-200' : 'from-slate-400 to-slate-200',
          place: stat.rank,
        }));

  if (isSolo && soloStat) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-10 space-y-6 trivial-pop-in">
        {/* Solo Headline */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-cyan-300">
            <Trophy className="h-4 w-4 text-amber-300" />
            Modo solitario · {standings.totalQuestionsPlayed}{' '}
            {standings.totalQuestionsPlayed === 1 ? 'pregunta' : 'preguntas'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            ¡Partida completada!
          </h1>
        </div>

        {/* Personal Score Card */}
        <div className="trivial-glass rounded-3xl p-6 sm:p-8 text-center space-y-6">
          <div className="flex flex-col items-center gap-2">
            <span
              className="flex h-20 w-20 items-center justify-center rounded-2xl text-4xl shadow-lg"
              style={{
                backgroundColor: `${soloStat.color}33`,
                border: `2px solid ${soloStat.color}`,
              }}
            >
              {soloStat.avatar}
            </span>
            <span className="text-lg sm:text-xl font-extrabold text-white truncate max-w-full">
              {soloStat.name}
            </span>
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-bold uppercase tracking-[0.2em] text-indigo-200/75">
              Puntuación final
            </span>
            <span className="block font-mono text-5xl sm:text-6xl font-black text-cyan-300 tabular-nums">
              {soloStat.score}
            </span>
            <span className="block text-xs font-semibold text-indigo-200/70">puntos</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-violet-400/20 tabular-nums">
            <div className="rounded-2xl bg-indigo-950/65 border border-violet-400/15 p-3">
              <span className="block font-mono text-xl font-extrabold text-emerald-300">
                {soloStat.correctCount} / {soloStat.totalQuestions}
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200/75">
                Aciertos
              </span>
            </div>
            <div className="rounded-2xl bg-indigo-950/65 border border-violet-400/15 p-3">
              <span className="block font-mono text-xl font-extrabold text-rose-300">
                {soloStat.wrongCount}
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200/75">
                Fallos
              </span>
              {soloStat.unansweredCount > 0 && (
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  {soloStat.unansweredCount} sin responder
                </span>
              )}
            </div>
            <div className="rounded-2xl bg-indigo-950/65 border border-violet-400/15 p-3">
              <span className="block font-mono text-xl font-extrabold text-white">
                {soloStat.accuracyPercent}%
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200/75">
                Precisión
              </span>
            </div>
            <div className="rounded-2xl bg-indigo-950/65 border border-violet-400/15 p-3">
              <span className="block font-mono text-xl font-extrabold text-cyan-200">
                {formatSeconds(soloStat.averageResponseTimeMs)}
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-200/75">
                Tiempo medio
              </span>
            </div>
          </div>
        </div>

        {/* End Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {isHost && (
            <>
              <button
                type="button"
                onClick={onRestartMatch}
                className="inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm sm:text-base font-extrabold text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 transition-all shadow-lg shadow-violet-950/60"
              >
                <RotateCcw className="h-4 w-4" />
                Jugar otra vez
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="inline-flex items-center gap-2 rounded-2xl border border-violet-400/40 bg-indigo-950/85 px-5 py-3 text-sm sm:text-base font-bold text-indigo-100 hover:border-cyan-300 hover:text-white transition-colors"
              >
                <Users className="h-4 w-4" />
                Volver a la sala
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onExitToMenu}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/75 px-5 py-3 text-sm sm:text-base font-bold text-slate-200 hover:border-white/35 hover:text-white transition-colors"
          >
            <Home className="h-4 w-4" />
            Menú principal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8 space-y-6 trivial-pop-in">
      {/* Winner Headline */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-amber-300">
          <Trophy className="h-4 w-4" />
          Podio final · {standings.totalQuestionsPlayed} preguntas
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          {standings.isTie
            ? '¡Empate en la cima!'
            : `¡${standings.stats[0]?.name ?? 'Campeón'} gana la partida!`}
        </h1>
      </div>

      {/* Podium */}
      <div className="flex items-end justify-center gap-3 sm:gap-5 pt-2">
        {podiumOrder.map(({ stat, height, accent, place }) => (
          <div
            key={stat.playerId}
            className="flex flex-col items-center w-28 sm:w-40"
          >
            <div className="text-center mb-2">
              <span className="text-3xl sm:text-4xl block">{stat.avatar}</span>
              <span className="block max-w-[112px] sm:max-w-[152px] truncate text-sm sm:text-base font-extrabold text-white">
                {stat.name}
              </span>
              <span className="font-mono text-xs sm:text-sm font-bold text-cyan-300 tabular-nums">
                {stat.score} pts
              </span>
            </div>
            <div
              className={`w-full ${height} rounded-t-2xl bg-gradient-to-b ${accent} flex items-start justify-center pt-3 shadow-2xl`}
            >
              <span className="font-mono text-2xl sm:text-4xl font-black text-slate-950/90 tabular-nums">
                {place}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Full Stats Table */}
      <div className="trivial-glass rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-indigo-950/80 text-indigo-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 pl-4 pr-2">#</th>
                <th className="py-3 px-2">Jugador</th>
                <th className="py-3 px-2 text-right">Puntos</th>
                <th className="py-3 px-2 text-right">Aciertos</th>
                <th className="py-3 px-2 text-right">Precisión</th>
                <th className="py-3 pl-2 pr-4 text-right">Tiempo medio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-400/15">
              {standings.stats.map((s) => (
                <tr
                  key={s.playerId}
                  className={
                    s.playerId === playerId ? 'bg-cyan-500/15' : 'hover:bg-indigo-950/40'
                  }
                >
                  <td className="py-3 pl-4 pr-2 font-mono font-extrabold text-indigo-200 tabular-nums">
                    {s.rank}
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg">{s.avatar}</span>
                      <span className="truncate font-bold text-white">{s.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right font-mono font-extrabold text-cyan-300 tabular-nums">
                    {s.score}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-white tabular-nums">
                    {s.correctCount} / {s.totalQuestions}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-emerald-300 tabular-nums">
                    {s.accuracyPercent}%
                  </td>
                  <td className="py-3 pl-2 pr-4 text-right font-mono text-indigo-100 tabular-nums">
                    {formatSeconds(s.averageResponseTimeMs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* End Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {isHost && (
          <>
            <button
              type="button"
              onClick={onRestartMatch}
              className="inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm sm:text-base font-extrabold text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 transition-all shadow-lg shadow-violet-950/60"
            >
              <RotateCcw className="h-4 w-4" />
              Jugar otra vez
            </button>
            <button
              type="button"
              onClick={onReturnToLobby}
              className="inline-flex items-center gap-2 rounded-2xl border border-violet-400/40 bg-indigo-950/85 px-5 py-3 text-sm sm:text-base font-bold text-indigo-100 hover:border-cyan-300 hover:text-white transition-colors"
            >
              <Users className="h-4 w-4" />
              Volver a la sala
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onExitToMenu}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/75 px-5 py-3 text-sm sm:text-base font-bold text-slate-200 hover:border-white/35 hover:text-white transition-colors"
        >
          <Home className="h-4 w-4" />
          Menú principal
        </button>
      </div>
    </div>
  );
};
