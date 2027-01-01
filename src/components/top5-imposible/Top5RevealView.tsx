import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  Trophy,
  FastForward,
  ArrowRight,
  Flag,
  Database,
  AlertTriangle,
} from 'lucide-react';
import { T5iRoomState, T5iSubmissionResult } from '../../types/top5Imposible';

interface Top5RevealViewProps {
  roomState: T5iRoomState;
  isHost: boolean;
  onOpenAttribution: () => void;
  actions: {
    skipRevealAnimation: (roundId: string) => void;
    nextRound: () => void;
    endMatch: () => void;
  };
}

/**
 * Animated end-of-round reveal stages:
 *  0 = Show all submitted answers neutrally
 *  1 = Highlight colliding / duplicate answers
 *  2 = Cancel duplicates (Red = 0 pts) + grey out unranked
 *  3 = Reveal ranked answers progressively (lowest -> highest)
 *  4 = Complete reveal with Gold best answer & leaderboard update
 */
export const Top5RevealView: React.FC<Top5RevealViewProps> = ({
  roomState,
  isHost,
  onOpenAttribution,
  actions,
}) => {
  const reveal = roomState.lastReveal;
  const [stage, setStage] = useState<number>(reveal?.animationSkipped ? 4 : 0);
  const [revealedRanksCount, setRevealedRanksCount] = useState<number>(
    reveal?.animationSkipped ? reveal?.rankedAnswers.length ?? 0 : 0
  );

  // Compute lowest -> highest order of answers that were actually picked
  const ascendingRankOrder = useMemo(() => {
    if (!reveal) return [];
    return [...reveal.rankedAnswers].sort((a, b) => b.rank - a.rank);
  }, [reveal]);

  useEffect(() => {
    if (!reveal) return;
    if (reveal.animationSkipped) {
      setStage(4);
      setRevealedRanksCount(reveal.rankedAnswers.length);
      return;
    }

    setStage(0);
    setRevealedRanksCount(0);

    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setStage(1), 1100));
    timers.push(setTimeout(() => setStage(2), 2400));
    timers.push(setTimeout(() => setStage(3), 3600));

    // Reveal ranked rows bottom-to-top every 380ms
    const total = reveal.rankedAnswers.length;
    for (let i = 1; i <= total; i++) {
      timers.push(setTimeout(() => setRevealedRanksCount(i), 3600 + i * 380));
    }

    const doneAt = 3600 + total * 380 + 700;
    timers.push(setTimeout(() => setStage(4), doneAt));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [reveal?.roundNumber, reveal?.questionId, reveal?.animationSkipped]);

  if (!reveal) return null;

  const isLastRound = roomState.currentRound >= roomState.config.totalRounds;
  const isAnimating = stage < 4;
  const revealedIds = new Set(
    stage >= 4
      ? reveal.rankedAnswers.map((a) => a.id)
      : ascendingRankOrder.slice(0, revealedRanksCount).map((a) => a.id)
  );

  const playerMap = new Map<string, (typeof roomState.players)[number]>(
    roomState.players.map((p) => [p.id, p])
  );
  const sortedPlayers = [...roomState.players].sort((a, b) => b.score - a.score);
  const sortedTeams = [...roomState.teams].sort((a, b) => b.score - a.score);

  const renderSubmissionStyle = (sub: T5iSubmissionResult) => {
    if (stage === 0) {
      return {
        card: 'bg-slate-950/80 border-white/10 text-white',
        icon: null,
        label: 'Enviada',
      };
    }
    if (sub.outcome === 'DUPLICATE') {
      return {
        card:
          stage === 1
            ? 'bg-rose-500/20 border-rose-400 text-rose-100 scale-[1.01]'
            : 'bg-rose-950/60 border-rose-500/45 text-rose-200',
        icon: <XCircle className="w-4 h-4 text-rose-400 shrink-0" />,
        label:
          stage === 1
            ? '¡Repetida!'
            : sub.teammateCollision
            ? 'Duplicada (compañero) · 0 pts'
            : 'Duplicada · 0 pts',
      };
    }
    if (sub.outcome === 'OUTSIDE_RANKING' || sub.outcome === 'NO_ANSWER') {
      if (stage < 2) {
        return {
          card: 'bg-slate-950/80 border-white/10 text-slate-300',
          icon: null,
          label: 'Comprobando...',
        };
      }
      return {
        card: 'bg-slate-900/70 border-slate-700 text-slate-400',
        icon: <MinusCircle className="w-4 h-4 text-slate-500 shrink-0" />,
        label:
          sub.outcome === 'NO_ANSWER'
            ? 'Sin respuesta · 0 pts'
            : sub.wasAmbiguous
            ? 'Ambigua · 0 pts'
            : 'Fuera del ranking · 0 pts',
      };
    }

    // VALID_UNIQUE
    if (stage < 3) {
      return {
        card: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
        label: 'Única',
      };
    }
    if (sub.isRoundBest && stage >= 4) {
      return {
        card: 'bg-amber-500/15 border-amber-400 text-amber-100 shadow-lg shadow-amber-500/15',
        icon: <Trophy className="w-4 h-4 text-amber-300 shrink-0" />,
        label: `Mejor de la ronda · +${sub.pointsAwarded} pts`,
      };
    }
    return {
      card: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
      label: `Válida única · +${sub.pointsAwarded} pts`,
    };
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pb-12 space-y-6">
      {/* Header & Skip button */}
      <section className="rounded-3xl bg-slate-900 border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-cyan-300">
            <span>Resultado · Ronda {reveal.roundNumber}/{roomState.config.totalRounds}</span>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={onOpenAttribution}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300 cursor-pointer"
            >
              <Database className="w-3 h-3" />
              {reveal.verificationStatus === 'verified_protoqa' && reveal.totalResponses > 0
                ? reveal.hasEstimatedSupplements
                  ? `ProtoQA (${reveal.totalResponses} resp.) + est.`
                  : `ProtoQA (${reveal.totalResponses} resp.)`
                : 'Popularidad estimada'}
            </button>
          </div>
          <h2 className="font-sans text-lg sm:text-2xl font-semibold sm:font-bold text-white leading-[1.35] tracking-[-0.01em]">
            {reveal.prompt}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isHost && isAnimating && (
            <button
              type="button"
              onClick={() => actions.skipRevealAnimation(roomState.activeRound?.roundId || '')}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              Saltar animación
            </button>
          )}
          {isHost && !isAnimating && (
            <button
              type="button"
              onClick={() => actions.nextRound()}
              className="min-h-[46px] px-5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-black flex items-center gap-1.5 whitespace-nowrap shadow-lg shadow-cyan-500/20 cursor-pointer"
            >
              {isLastRound ? 'Ver podio final' : 'Siguiente ronda'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Player submissions */}
        <section className="lg:col-span-6 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Respuestas de la ronda
          </h3>

          <div className="space-y-2">
            {reveal.submissions.map((sub) => {
              const st = renderSubmissionStyle(sub);
              const collidedNames = sub.collidedWithPlayerIds
                .filter((id) => id !== sub.playerId)
                .map((id) => playerMap.get(id)?.name)
                .filter(Boolean)
                .join(', ');

              return (
                <div
                  key={sub.playerId}
                  className={`rounded-2xl border p-3.5 transition-all duration-300 ${st.card}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl shrink-0">{sub.playerAvatar}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-white truncate">
                            {sub.playerName}
                          </span>
                          {sub.teamName && (
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded-md text-slate-950"
                              style={{ backgroundColor: sub.teamColor || '#38bdf8' }}
                            >
                              {sub.teamName}
                            </span>
                          )}
                        </div>
                        <div className="text-base font-black leading-tight mt-0.5 break-words">
                          {sub.rawText ? `“${sub.rawText}”` : '—'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap">
                        {st.icon}
                        <span>{st.label}</span>
                      </div>
                      {stage >= 2 && sub.canonicalLabel && (
                        <div className="text-[11px] text-slate-400">
                          #{sub.rank} · {sub.canonicalLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  {stage >= 1 && sub.outcome === 'DUPLICATE' && collidedNames && (
                    <div className="mt-2 pt-2 border-t border-rose-500/20 text-[11px] text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      Coincidió con: <strong>{collidedNames}</strong>
                    </div>
                  )}
                  {stage >= 2 && sub.matchedByTypo && sub.canonicalLabel && (
                    <div className="mt-1.5 text-[11px] text-slate-400">
                      Reconocida por tolerancia ortográfica como &ldquo;{sub.canonicalLabel}&rdquo;.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Official Survey Ranking & Leaderboard */}
        <section className="lg:col-span-6 space-y-5">
          <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {reveal.verificationStatus === 'verified_protoqa'
                  ? reveal.hasEstimatedSupplements
                    ? 'Ranking encuesta + est.'
                    : 'Ranking de la encuesta'
                  : 'Popularidad estimada'}
              </h3>
              <span className="text-[11px] text-slate-500">
                {reveal.verificationStatus === 'verified_protoqa' ? 'Puntos derivados' : 'Escala fija'}
              </span>
            </div>

            <div className="space-y-1.5">
              {reveal.rankedAnswers.map((ans) => {
                const shown = revealedIds.has(ans.id);
                const pickNames = ans.pickedByPlayerIds
                  .map((id) => playerMap.get(id)?.name)
                  .filter(Boolean)
                  .join(', ');

                if (!shown) {
                  return (
                    <div
                      key={ans.id}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/50 border border-white/5 text-slate-600"
                    >
                      <span className="text-xs font-black tabular-nums">#{ans.rank}</span>
                      <span className="text-xs">•••</span>
                    </div>
                  );
                }

                const rowClass = ans.isRoundBest
                  ? 'bg-amber-500/15 border-amber-400 text-amber-100'
                  : ans.status === 'UNIQUE_VALID'
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                  : ans.status === 'DUPLICATE_CANCELLED'
                  ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                  : 'bg-slate-950/80 border-white/5 text-slate-300';

                return (
                  <div
                    key={ans.id}
                    className={`rounded-xl border px-3.5 py-2.5 transition-all duration-300 ${rowClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-black tabular-nums w-6 shrink-0">
                          #{ans.rank}
                        </span>
                        <span className="text-sm font-bold truncate">{ans.label}</span>
                        {ans.isRoundBest && (
                          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                        {ans.status === 'DUPLICATE_CANCELLED' && (
                          <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-right shrink-0 flex items-center gap-2">
                        {reveal.verificationStatus === 'verified_protoqa' && !ans.isEstimatedSupplement && ans.percentage > 0 && (
                          <span className="text-[11px] opacity-75 tabular-nums">
                            {ans.percentage}%
                          </span>
                        )}
                        {ans.isEstimatedSupplement && (
                          <span className="text-[10px] opacity-60 italic">
                            est.
                          </span>
                        )}
                        <span className="text-sm font-black tabular-nums min-w-[44px] text-right">
                          {ans.points} pts
                        </span>
                      </div>
                    </div>
                    {pickNames && (
                      <div className="text-[11px] mt-1 opacity-85 pl-8">
                        {ans.status === 'DUPLICATE_CANCELLED'
                          ? `Anulada (0 pts) · ${pickNames}`
                          : `Elegida por: ${pickNames}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Updated standings */}
          {stage >= 4 && (
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Clasificación actual
              </h3>

              {roomState.config.gameMode === 'TEAM' ? (
                <div className="space-y-2">
                  {sortedTeams.map((t, idx) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-black text-slate-500 tabular-nums w-5">
                          {idx + 1}.
                        </span>
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: t.color }}
                        />
                        <span className="text-sm font-bold text-white">{t.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {(reveal.teamRoundPoints[t.id] ?? 0) > 0 && (
                          <span className="text-xs font-bold text-emerald-400 tabular-nums">
                            +{reveal.teamRoundPoints[t.id]}
                          </span>
                        )}
                        <span className="text-base font-black text-white tabular-nums">
                          {t.score}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {sortedPlayers.map((p, idx) => {
                    const roundSub = reveal.submissions.find((s) => s.playerId === p.id);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-950/80 border border-white/5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-slate-500 tabular-nums w-5">
                            {idx + 1}.
                          </span>
                          <span className="text-base">{p.avatar}</span>
                          <span className="text-sm font-bold text-white truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {roundSub && roundSub.pointsAwarded > 0 && (
                            <span className="text-xs font-bold text-emerald-400 tabular-nums">
                              +{roundSub.pointsAwarded}
                            </span>
                          )}
                          <span className="text-base font-black text-white tabular-nums min-w-[36px] text-right">
                            {p.score}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {isHost && (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => actions.endMatch()}
                    className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Terminar partida
                  </button>
                </div>
              )}
            </div>
          )}

          {!isHost && !isAnimating && (
            <div className="rounded-2xl bg-slate-900/70 border border-white/5 p-3.5 text-center text-xs text-slate-400">
              Esperando a que el anfitrión pase a la siguiente ronda...
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
