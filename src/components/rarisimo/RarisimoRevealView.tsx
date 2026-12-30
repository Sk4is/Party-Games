import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Crown,
  Users,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Trophy,
  Hourglass,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_TIERS,
  formatMeters,
  type RarisimoRoomState,
  type RarisimoTierId,
} from '../../types/rarisimo';
import { RarisimoCometRenderer } from './RarisimoCometRenderer';

interface RarisimoRevealViewProps {
  state: RarisimoRoomState;
  playerId: string;
  peekSpace: boolean;
  onTogglePeekSpace: () => void;
  muted?: boolean;
  onToggleMute?: () => void;
  onHostReviewAnswer?: (
    round: number,
    targetPlayerId: string,
    decision: 'APPROVE' | 'REJECT',
    tier?: RarisimoTierId,
  ) => void;
  onNextRound?: () => void;
  onSkipReveal: () => void;
}

const HOST_TIER_CHOICES: { id: RarisimoTierId; label: string }[] = [
  { id: 'EVIDENTE', label: '10 m' },
  { id: 'CONOCIDA', label: '20 m' },
  { id: 'CURIOSA', label: '35 m' },
  { id: 'INUSUAL', label: '55 m' },
  { id: 'EXTRAORDINARIA', label: '80 m' },
];

export const RarisimoRevealView: React.FC<RarisimoRevealViewProps> = ({
  state,
  playerId,
  peekSpace,
  onTogglePeekSpace,
  muted = false,
  onToggleMute,
  onHostReviewAnswer,
  onNextRound,
  onSkipReveal,
}) => {
  const reveal = state.lastReveal;
  const isHost = state.hostId === playerId;
  const [advanceClicked, setAdvanceClicked] = useState(false);
  const [selectedTierByPlayer, setSelectedTierByPlayer] = useState<Record<string, RarisimoTierId>>({});

  useEffect(() => {
    setAdvanceClicked(false);
  }, [reveal?.round]);

  const entryByPlayer = useMemo(() => {
    const map = new Map<string, NonNullable<typeof reveal>['entries'][number]>();
    if (reveal) {
      for (const e of reveal.entries) map.set(e.playerId, e);
    }
    return map;
  }, [reveal]);

  if (!reveal) return null;

  const isLastRound = reveal.isLastRound ?? state.round >= state.totalRounds;
  const someoneHitRarisimo = reveal.entries.some((e) => e.tier === 'RARISIMO');

  const handleAdvance = () => {
    if (!isHost || advanceClicked) return;
    setAdvanceClicked(true);
    if (onNextRound) onNextRound();
    else onSkipReveal();
  };

  return (
    <div className="pointer-events-none relative flex flex-col h-full w-full overflow-hidden z-20">
      {/* Top Compact Header */}
      <header className="pointer-events-none shrink-0 relative z-30 px-3 sm:px-6 pt-[max(0.6rem,env(safe-area-inset-top))] pb-2 flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-indigo-300/35 bg-[#070a22]/92 sm:backdrop-blur-md px-3.5 sm:px-4 py-2.5 flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 shadow-2xl">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.15em] sm:tracking-[0.18em] text-cyan-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Resultados · R{reveal.round}/{state.totalRounds}</span>
              {reveal.leaderChanged && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[9px] font-black">
                  ¡NUEVO LÍDER!
                </span>
              )}
            </div>
            <h2 className="font-game font-bold sm:font-display sm:font-normal text-sm sm:text-xl text-white leading-snug line-clamp-2 sm:truncate">
              {reveal.question.prompt}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="sm:hidden w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-violet-100 flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-300" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePeekSpace}
              className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
            >
              {peekSpace ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Resultados
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Espacio
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Complete Results Overlay */}
      {!peekSpace ? (
        <main className="pointer-events-auto flex-1 min-h-0 relative z-20 overflow-y-auto overscroll-contain px-3 sm:px-6 pb-3">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {reveal.corrections && reveal.corrections.length > 0 && (
              <div className="rounded-xl border border-sky-300/50 bg-[#082036]/94 sm:backdrop-blur-md px-3.5 py-2 text-[11px] font-bold text-sky-100 shadow-lg">
                Revisión aplicada: {reveal.corrections[reveal.corrections.length - 1].playerName} · «
                {reveal.corrections[reveal.corrections.length - 1].rawText}» (
                {reveal.corrections[reveal.corrections.length - 1].decision === 'APPROVE'
                  ? `aprobada +${reveal.corrections[reveal.corrections.length - 1].pointsDelta} m`
                  : 'rechazada'}
                )
              </div>
            )}

            {reveal.leaderboard.map((row, idx) => {
              const entry = entryByPlayer.get(row.playerId);
              const tier = entry?.tier ? RARISIMO_TIERS[entry.tier] : null;
              const isRarisimo = entry?.tier === 'RARISIMO';
              const isPendingReview = entry?.status === 'PENDING_REVIEW';
              const isHostRejected = entry?.status === 'HOST_REJECTED';
              const isZeroAdvance = row.roundPoints <= 0 && !isPendingReview;
              const isMe = row.playerId === playerId;
              const climbed = row.rankDelta > 0;
              const dropped = row.rankDelta < 0;
              const chosenTier = selectedTierByPlayer[row.playerId] ?? 'CURIOSA';
              const comet = row.comet ?? entry?.comet ?? DEFAULT_COMET_STYLE;

              return (
                <article
                  key={row.playerId}
                  className={`rounded-2xl border px-3.5 sm:px-4 py-2.5 sm:py-3 sm:backdrop-blur-md shadow-xl rarisimo-card-flip ${
                    isRarisimo && !isZeroAdvance
                      ? 'border-amber-300 bg-[#261407]/94 shadow-[0_0_28px_rgba(251,191,36,0.35)]'
                      : row.isLeader
                      ? 'border-amber-300/60 bg-[#14102d]/94'
                      : isMe
                      ? 'border-cyan-300/75 bg-[#0e1438]/94'
                      : 'border-white/15 bg-[#090b24]/92'
                  }`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {/* Rank & Delta */}
                      <div className="w-8 shrink-0 flex flex-col items-center leading-none">
                        <span
                          className={`font-display text-lg tabular-nums ${
                            row.isLeader ? 'text-amber-300' : 'text-violet-100'
                          }`}
                        >
                          #{row.rank}
                        </span>
                        {(climbed || dropped) && (
                          <span
                            className={`inline-flex items-center text-[9px] font-black tabular-nums mt-0.5 ${
                              climbed ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {climbed ? (
                              <>
                                <TrendingUp className="w-2.5 h-2.5" />+{row.rankDelta}
                              </>
                            ) : (
                              <>
                                <TrendingDown className="w-2.5 h-2.5" />
                                {row.rankDelta}
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      {/* Custom Comet Badge (no emojis) */}
                      <div className="relative shrink-0 flex items-center justify-center">
                        <RarisimoCometRenderer comet={comet} size={28} />
                        {row.isLeader && (
                          <Crown className="absolute -top-2 right-1 w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                        )}
                      </div>

                      {/* Name + Answer + Rarity Tier */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-sm text-white truncate">
                            {row.playerName}
                          </span>
                          {isMe && <span className="text-[10px] font-bold text-cyan-300">(Tú)</span>}
                          {row.isNewLeader && (
                            <span className="text-[10px] font-black text-amber-300">¡LÍDER!</span>
                          )}
                          {isPendingReview ? (
                            <span className="text-[10px] font-black text-sky-300">
                              PENDIENTE DE REVISIÓN
                            </span>
                          ) : isHostRejected ? (
                            <span className="text-[10px] font-bold text-rose-300">
                              NO APROBADA
                            </span>
                          ) : tier && !isZeroAdvance ? (
                            <span
                              className="text-[10px] font-black tracking-wide"
                              style={{ color: tier.color }}
                            >
                              {tier.label}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">
                              SIN AVANCE
                            </span>
                          )}
                        </div>

                        <div className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                          {isPendingReview
                            ? entry?.rawText
                            : isHostRejected
                            ? entry?.rawText ?? '—'
                            : isZeroAdvance
                            ? 'Sin avance esta ronda'
                            : entry?.acceptedLabel ?? '—'}
                        </div>

                        {isPendingReview ? (
                          <div className="mt-1.5 space-y-1.5">
                            <div className="text-[11px] text-sky-200/90">
                              Respuesta guardada para revisión justa (no se considera error).
                            </div>
                            {isHost && onHostReviewAnswer && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <select
                                  aria-label="Seleccionar rareza"
                                  value={chosenTier}
                                  onChange={(e) =>
                                    setSelectedTierByPlayer((prev) => ({
                                      ...prev,
                                      [row.playerId]: e.target.value as RarisimoTierId,
                                    }))
                                  }
                                  className="px-2 py-1 rounded-lg bg-[#0d1f36] border border-sky-300/40 text-[11px] font-bold text-white"
                                >
                                  {HOST_TIER_CHOICES.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onHostReviewAnswer(reveal.round, row.playerId, 'APPROVE', chosenTier)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-black cursor-pointer"
                                >
                                  Aprobar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onHostReviewAnswer(reveal.round, row.playerId, 'REJECT')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/80 hover:bg-rose-400 text-white text-[11px] font-black cursor-pointer"
                                >
                                  Rechazar
                                </button>
                              </div>
                            )}
                          </div>
                        ) : isZeroAdvance ? (
                          <div className="text-[10px] sm:text-[11px] text-slate-300/80 mt-0.5">
                            {isHostRejected ? 'No cumple la pregunta.' : '0 m ganados.'}
                          </div>
                        ) : (entry?.autoCorrected && entry.correctedFrom) ||
                          (entry?.sameAnswerCount ?? 0) > 1 ||
                          entry?.reviewedByHost ? (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] mt-0.5">
                            {entry?.reviewedByHost && (
                              <span className="text-sky-300 font-bold">Aprobada en revisión</span>
                            )}
                            {entry?.autoCorrected && entry.correctedFrom && (
                              <span className="text-sky-300 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                Entendido desde «{entry.correctedFrom}»
                              </span>
                            )}
                            {(entry?.sameAnswerCount ?? 0) > 1 && (
                              <span className="text-violet-200/80 inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-cyan-300" />
                                {entry!.sameAnswerCount} coincidieron
                              </span>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Distance Gain & Total */}
                    <div className="text-right shrink-0 tabular-nums">
                      <div
                        className="font-display text-2xl sm:text-3xl leading-none"
                        style={{ color: isPendingReview ? '#7dd3fc' : !isZeroAdvance && tier ? tier.color : '#64748b' }}
                      >
                        {isPendingReview ? '?' : isZeroAdvance ? '0 m' : `+${formatMeters(row.roundPoints)}`}
                      </div>
                      <div className="text-[11px] font-bold text-violet-200/90 mt-1">
                        Total: <span className="text-white">{formatMeters(row.score)}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {/* Joya RARÍSIMO (+100 m) */}
            <section className="rounded-2xl border border-amber-300/55 bg-[#210f06]/94 sm:backdrop-blur-md px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {someoneHitRarisimo ? '¡Joya RARÍSIMO conseguida!' : 'La joya RARÍSIMO (+100 m)'}
                </div>
                <div className="font-display text-2xl text-amber-200 truncate">
                  {reveal.rarisimoAnswer.label}
                </div>
              </div>

              {reveal.extraordinarySamples.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {reveal.extraordinarySamples.slice(0, 3).map((s) => (
                    <span
                      key={s.label}
                      className="text-pink-200 text-xs font-semibold"
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      ) : (
        <div className="flex-1 min-h-0 pointer-events-none" aria-hidden="true" />
      )}

      {/* Host-Controlled Bottom Progression Bar */}
      <footer className="pointer-events-auto shrink-0 relative z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 bg-gradient-to-t from-[#040616]/95 via-[#040616]/80 to-transparent flex justify-center">
        <div className="w-full max-w-3xl">
          {isHost ? (
            <button
              type="button"
              disabled={advanceClicked}
              onClick={handleAdvance}
              className="w-full min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-400 hover:brightness-110 disabled:opacity-60 text-white font-black text-base flex items-center justify-center gap-2 shadow-[0_12px_36px_rgba(99,102,241,0.5)] transition cursor-pointer"
            >
              {isLastRound ? (
                <>
                  <Trophy className="w-5 h-5" /> Ver final
                </>
              ) : (
                <>
                  Siguiente ronda <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          ) : (
            <div className="w-full min-h-[48px] px-4 rounded-2xl bg-[#090c26]/94 border border-white/20 sm:backdrop-blur-md text-sm font-bold text-violet-100 flex items-center justify-center gap-2 shadow-xl">
              <Hourglass className="w-4 h-4 text-cyan-300 animate-pulse" />
              Esperando al anfitrión
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
