import React, { useEffect } from 'react';
import { Crown, Home, RotateCcw, SlidersHorizontal, Trophy } from 'lucide-react';
import type { QdFinalStandings } from '../../types/queDirias';
import { qdAudio } from './queDiriasAudio';

interface QueDiriasFinishViewProps {
  standings: QdFinalStandings;
  playerId: string;
  isHost: boolean;
  onRestart: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const QueDiriasFinishView: React.FC<QueDiriasFinishViewProps> = ({
  standings,
  playerId,
  isHost,
  onRestart,
  onReturnToLobby,
  onLeave,
}) => {
  useEffect(() => {
    qdAudio.finish();
  }, []);

  const isSolo = standings.stats.length === 1;
  const soloStat = standings.stats[0];
  const topThree = standings.stats.slice(0, 3);

  const podiumStyle = (rank: number) => {
    if (rank === 1) return 'from-amber-400/30 to-yellow-600/20 border-amber-300/70';
    if (rank === 2) return 'from-slate-300/25 to-slate-500/15 border-slate-300/60';
    return 'from-orange-500/25 to-amber-800/15 border-orange-400/50';
  };

  return (
    <div className="qd-shell qd-arena-bg text-white flex flex-col px-4 qd-safe-top qd-safe-bottom">
      <main className="flex-1 w-full max-w-3xl mx-auto py-8 flex flex-col justify-center gap-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-fuchsia-600 border border-amber-200/60 shadow-xl shadow-purple-900/50">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl tracking-tight text-white">
            CLASIFICACIÓN FINAL
          </h1>
          {!isSolo && standings.isTie && (
            <p className="text-sm font-bold text-amber-200">
              ¡Empate en lo más alto del podio!
            </p>
          )}
        </div>

        {isSolo && soloStat ? (
          <section className="qd-glass rounded-3xl p-6 sm:p-8 space-y-6 text-center">
            <div className="space-y-1">
              <div className="text-5xl mb-2">{soloStat.avatar}</div>
              <p className="text-sm font-bold uppercase tracking-wider text-violet-200/80">
                Puntuación final de {soloStat.name}
              </p>
              <div className="font-display font-black text-5xl sm:text-6xl text-white tabular-nums">
                {soloStat.score.toLocaleString('es-ES')}
                <span className="text-xl text-violet-300 ml-2">pts</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 p-4">
                <div className="font-display font-black text-2xl sm:text-3xl text-emerald-300 tabular-nums">
                  {soloStat.correctCount}
                </div>
                <div className="text-xs font-bold text-emerald-100/80 uppercase tracking-wider mt-1">
                  Aciertos
                </div>
              </div>
              <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 p-4">
                <div className="font-display font-black text-2xl sm:text-3xl text-rose-300 tabular-nums">
                  {soloStat.wrongCount + soloStat.unansweredCount}
                </div>
                <div className="text-xs font-bold text-rose-100/80 uppercase tracking-wider mt-1">
                  Fallos
                </div>
              </div>
              <div className="rounded-2xl bg-violet-500/20 border border-violet-400/40 p-4">
                <div className="font-display font-black text-2xl sm:text-3xl text-violet-200 tabular-nums">
                  {soloStat.accuracyPercent}%
                </div>
                <div className="text-xs font-bold text-violet-100/80 uppercase tracking-wider mt-1">
                  Precisión
                </div>
              </div>
            </div>

            <p className="text-sm text-violet-100/85">
              {soloStat.accuracyPercent >= 80
                ? '¡Impresionante intuición! Has clavado la mayoría de preguntas.'
                : soloStat.accuracyPercent >= 50
                ? '¡Muy buena partida! Tienes buen ojo para el SÍ/NO y MAYOR/MENOR.'
                : '¡Buen calentamiento! ¿Te atreves a superar tu marca?'}
            </p>
          </section>
        ) : (
          <div className="space-y-5">
            {/* Podium for top 3 */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {topThree.map((s) => (
                <div
                  key={s.playerId}
                  className={`rounded-3xl border bg-gradient-to-b p-5 text-center space-y-2 ${podiumStyle(s.rank)} ${
                    s.rank === 1 ? 'sm:-translate-y-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 font-display font-black text-lg text-white tabular-nums">
                    {s.rank === 1 && <Crown className="w-5 h-5 text-amber-300" />}
                    {s.rank}º
                  </div>
                  <div className="text-4xl">{s.avatar}</div>
                  <div className="font-display font-black text-lg text-white truncate">{s.name}</div>
                  <div className="font-display font-black text-2xl text-white tabular-nums">
                    {s.score.toLocaleString('es-ES')} pts
                  </div>
                  <div className="text-xs font-semibold text-white/80 tabular-nums">
                    {s.correctCount}/{s.totalQuestions} aciertos ({s.accuracyPercent}%)
                  </div>
                </div>
              ))}
            </section>

            {/* Full table */}
            <section className="qd-glass rounded-3xl p-4 sm:p-5 space-y-2">
              {standings.stats.map((s) => (
                <div
                  key={s.playerId}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                    s.playerId === playerId
                      ? 'bg-violet-500/20 border-violet-300/60'
                      : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display font-black text-violet-200 w-7 text-center tabular-nums">
                      {s.rank}º
                    </span>
                    <span className="text-lg">{s.avatar}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{s.name}</div>
                      <div className="text-xs text-violet-200/75 tabular-nums">
                        {s.correctCount} aciertos · {s.wrongCount} fallos · {s.unansweredCount} sin resp.
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-display font-black text-lg text-white">{s.score}</div>
                    <div className="text-xs font-semibold text-violet-200/80">{s.accuracyPercent}%</div>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          {isHost && (
            <>
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 hover:brightness-110 text-white font-display font-black text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow-xl"
              >
                <RotateCcw className="w-5 h-5" />
                JUGAR OTRA VEZ
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[52px] px-5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Cambiar ajustes
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[52px] px-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Menú
          </button>
        </div>
      </main>
    </div>
  );
};
