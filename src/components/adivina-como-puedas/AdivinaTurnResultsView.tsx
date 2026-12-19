import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, SkipForward, SlidersHorizontal, Trophy } from 'lucide-react';
import { ACP_CLUE_MODE_META, AcpRoomState } from '../../types/adivinaComoPuedas';
import { getCategoryLabel } from '../../data/adivinaComoPuedas/engine';

interface AdivinaTurnResultsViewProps {
  room: AcpRoomState;
  isHost: boolean;
  onNextTurn: (turnId: string) => void;
  onEndMatch?: () => void;
  onReturnToLobby?: () => void;
}

export const AdivinaTurnResultsView: React.FC<AdivinaTurnResultsViewProps> = ({
  room,
  isHost,
  onNextTurn,
  onEndMatch,
  onReturnToLobby,
}) => {
  const summary = room.lastTurnSummary;
  if (!summary) return null;

  const sortedTeams = [...room.teams].sort((a, b) => b.score - a.score);

  return (
    <div className="flex-1 flex flex-col px-4 py-5 max-w-3xl mx-auto w-full gap-5">
      {/* Turn Summary Hero */}
      <div
        className="rounded-3xl bg-slate-900/85 border border-white/10 p-5 sm:p-7 text-center relative overflow-hidden shadow-2xl"
      >
        <div
          className="h-1.5 w-full absolute top-0 left-0"
          style={{ backgroundColor: summary.teamColor }}
        />

        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300 mb-1">
          {summary.endedReason === 'TIMEOUT' ? '¡Tiempo agotado!' : 'Turno finalizado'}
        </p>

        <h2 className="font-display text-2xl sm:text-3xl text-white">
          {summary.teamName}
        </h2>
        <p className="text-sm text-slate-300 mt-1">
          Narrador: <span className="font-semibold text-white">{summary.clueGiverName}</span>
          {' · '}Ronda {summary.roundNumber} de {room.config.totalRounds}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 max-w-md mx-auto">
          <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3">
            <p className="text-xs font-semibold text-slate-400">Puntos</p>
            <p
              className={`text-2xl sm:text-3xl font-black tabular-nums mt-0.5 ${
                summary.pointsEarned > 0
                  ? 'text-amber-400'
                  : summary.pointsEarned < 0
                    ? 'text-rose-400'
                    : 'text-slate-200'
              }`}
            >
              {summary.pointsEarned > 0 ? `+${summary.pointsEarned}` : summary.pointsEarned}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3">
            <p className="text-xs font-semibold text-emerald-300">Aciertos</p>
            <p className="text-2xl sm:text-3xl font-black text-emerald-300 tabular-nums mt-0.5">
              {summary.correctCount}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3">
            <p className="text-xs font-semibold text-slate-400">Pasadas</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-200 tabular-nums mt-0.5">
              {summary.skippedCount}
            </p>
          </div>
        </div>
      </div>

      {/* Exhausted Pool Notice */}
      {room.poolExhausted && !summary.isLastTurnOfMatch && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 px-4 py-3.5 text-center space-y-1">
          <p className="text-sm font-extrabold text-amber-100 inline-flex items-center gap-2 justify-center">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            Se agotaron las palabras nuevas compatibles
          </p>
          <p className="text-xs text-amber-100/85 max-w-lg mx-auto">
            {room.poolExhaustedMessage ??
              'No quedan respuestas sin usar compatibles con esta configuración. No se repetirán palabras ya jugadas.'}
          </p>
        </div>
      )}

      {/* Host CTA */}
      <div className="flex flex-col items-center gap-2">
        {isHost ? (
          room.poolExhausted && !summary.isLastTurnOfMatch ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full max-w-md">
              <button
                type="button"
                onClick={() => (onEndMatch ? onEndMatch() : onNextTurn(summary.turnId))}
                className="w-full sm:flex-1 min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-base inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer transition"
              >
                <Trophy className="w-5 h-5" />
                Ver resultados finales
              </button>
              {onReturnToLobby && (
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="w-full sm:w-auto min-h-[54px] px-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Cambiar ajustes
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNextTurn(summary.turnId)}
              className="w-full max-w-md min-h-[56px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-base sm:text-lg tracking-wide inline-flex items-center justify-center gap-2.5 shadow-lg shadow-orange-500/25 cursor-pointer transition"
            >
              {summary.isLastTurnOfMatch ? (
                <>
                  <Trophy className="w-5 h-5" />
                  Ver resultados finales
                </>
              ) : (
                <>
                  Siguiente turno
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          )
        ) : (
          <div className="rounded-2xl bg-white/5 border border-white/10 px-5 py-3 text-sm font-semibold text-slate-300">
            Esperando al anfitrión para continuar...
          </div>
        )}
        {!summary.isLastTurnOfMatch && !room.poolExhausted && summary.nextTeamName && (
          <p className="text-xs text-slate-400">
            Siguiente equipo: <span className="font-bold text-slate-200">{summary.nextTeamName}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Words breakdown */}
        <section className="rounded-3xl bg-slate-900/75 border border-white/10 p-4 sm:p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3">
            Palabras del turno ({summary.words.length})
          </h3>
          {summary.words.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              No se completó ninguna palabra en este turno.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {summary.words.map((item, idx) => {
                const modeMeta = ACP_CLUE_MODE_META[item.clueMode];
                const isCorrect = item.outcome === 'CORRECT';
                return (
                  <li
                    key={`${item.wordId}_${idx}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 border ${
                      isCorrect
                        ? 'bg-emerald-500/10 border-emerald-400/25'
                        : 'bg-slate-950/60 border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <SkipForward className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-white truncate">{item.word}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {modeMeta.icon} {modeMeta.label} · {getCategoryLabel(item.category)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-extrabold tabular-nums shrink-0 ${
                        item.pointsDelta > 0
                          ? 'text-emerald-300'
                          : item.pointsDelta < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {item.pointsDelta > 0 ? `+${item.pointsDelta}` : item.pointsDelta}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Updated Standings */}
        <section className="rounded-3xl bg-slate-900/75 border border-white/10 p-4 sm:p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3">
            Clasificación actual
          </h3>
          <ul className="space-y-2">
            {sortedTeams.map((team, idx) => (
              <li
                key={team.id}
                className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 bg-slate-950/65 border border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 text-center text-sm font-black text-slate-400 tabular-nums">
                    {idx + 1}º
                  </span>
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: team.color }} />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{team.name}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {team.correctTotal} aciertos · {team.skippedTotal} pasadas
                    </p>
                  </div>
                </div>
                <span className="text-lg font-black text-amber-300 tabular-nums shrink-0">
                  {team.score}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
