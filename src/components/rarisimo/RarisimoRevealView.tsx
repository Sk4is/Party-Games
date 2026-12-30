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
} from 'lucide-react';
import {
  RARISIMO_TIERS,
  formatMeters,
  type RarisimoRoomState,
  type RarisimoTierId,
} from '../../types/rarisimo';

interface RarisimoRevealViewProps {
  state: RarisimoRoomState;
  playerId: string;
  peekTower: boolean;
  onTogglePeekTower: () => void;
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
  peekTower,
  onTogglePeekTower,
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
    const map = new Map<string, (typeof reveal.entries)[number]>();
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
    <div className="pointer-events-none fixed inset-0 h-[100dvh] w-full overflow-hidden z-20">
      {/* Top Compact Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-3 sm:px-6 pt-[max(0.6rem,env(safe-area-inset-top))] flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-violet-300/40 bg-[#0b0420]/84 backdrop-blur-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.18em] text-fuchsia-300 flex items-center gap-2">
              <span>Resultados · Ronda {reveal.round}/{state.totalRounds}</span>
              {reveal.leaderChanged && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[9px] font-black">
                  ¡NUEVO LÍDER!
                </span>
              )}
            </div>
            <h2 className="font-display text-base sm:text-xl text-white truncate">
              {reveal.question.prompt}
            </h2>
          </div>

          <button
            type="button"
            onClick={onTogglePeekTower}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
          >
            {peekTower ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Resultados
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Ver torre
              </>
            )}
          </button>
        </div>
      </header>

      {/* Complete Results Overlay (hidden cleanly when user clicks "Ver torre" to freely explore!) */}
      {!peekTower && (
        <main className="pointer-events-auto fixed inset-x-0 top-[82px] sm:top-[90px] bottom-[84px] sm:bottom-[88px] z-20 overflow-y-auto px-3 sm:px-6 pb-4">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Transparent correction audit notice */}
            {reveal.corrections && reveal.corrections.length > 0 && (
              <div className="rounded-xl border border-sky-300/50 bg-[#082036]/88 backdrop-blur-md px-3.5 py-2 text-[11px] font-bold text-sky-100 shadow-lg">
                Revisión aplicada: {reveal.corrections[reveal.corrections.length - 1].playerName} · «
                {reveal.corrections[reveal.corrections.length - 1].rawText}» (
                {reveal.corrections[reveal.corrections.length - 1].decision === 'APPROVE'
                  ? `aprobada +${reveal.corrections[reveal.corrections.length - 1].pointsDelta} m`
                  : 'rechazada'}
                )
              </div>
            )}

            {/* Sorted Complete Standings for ALL 1–10 Players */}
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

              return (
                <article
                  key={row.playerId}
                  className={`rounded-2xl border px-3.5 sm:px-4 py-2.5 sm:py-3 backdrop-blur-xl shadow-xl rarisimo-card-flip ${
                    isRarisimo && !isZeroAdvance
                      ? 'border-amber-300 bg-[#2b1407]/88 shadow-[0_0_28px_rgba(251,191,36,0.35)]'
                      : row.isLeader
                      ? 'border-amber-300/65 bg-[#1b102c]/88'
                      : isMe
                      ? 'border-violet-300/80 bg-[#1e1042]/90'
                      : 'border-white/15 bg-[#0e0722]/86'
                  }`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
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

                      {/* Player Emoji */}
                      <div className="relative w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-2xl shrink-0">
                        {row.playerAvatar}
                        {row.isLeader && (
                          <Crown className="absolute -top-2.5 -right-1.5 w-4 h-4 text-amber-300 fill-amber-300" />
                        )}
                      </div>

                      {/* Name + Answer + Rarity Tier */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-sm text-white truncate">
                            {row.playerName}
                          </span>
                          {isMe && <span className="text-[10px] font-bold text-fuchsia-300">(Tú)</span>}
                          {row.isNewLeader && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[9px] font-black">
                              ¡LÍDER!
                            </span>
                          )}
                          {isPendingReview ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-sky-500/25 border border-sky-300/45 text-sky-200 text-[10px] font-black">
                              PENDIENTE DE REVISIÓN
                            </span>
                          ) : isHostRejected ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-rose-900/70 text-rose-200 text-[10px] font-bold">
                              NO APROBADA
                            </span>
                          ) : tier && !isZeroAdvance ? (
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-black tracking-wide"
                              style={{ background: tier.badgeBg, color: tier.color }}
                            >
                              {tier.label}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-800/90 text-slate-300 text-[10px] font-bold">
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
                            ? entry?.acceptedLabel ?? 'Sin avance esta ronda.'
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
                            {isHostRejected ? 'No cumple la pregunta.' : 'Sin avance esta ronda.'}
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
                                <Users className="w-3 h-3 text-fuchsia-300" />
                                {entry!.sameAnswerCount} coincidieron
                              </span>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Meters Gain & Cumulative Total */}
                    <div className="text-right shrink-0 tabular-nums">
                      <div
                        className="font-display text-2xl sm:text-3xl leading-none"
                        style={{ color: isPendingReview ? '#7dd3fc' : !isZeroAdvance && tier ? tier.color : '#64748b' }}
                      >
                        {isPendingReview ? '?' : `+${formatMeters(row.roundPoints)}`}
                      </div>
                      <div className="text-[11px] font-bold text-violet-200/90 mt-1">
                        Total: <span className="text-white">{formatMeters(row.score)}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {/* Joya RARÍSIMO (+100 m) Spotlight */}
            <section className="rounded-2xl border border-amber-300/60 bg-[#210f06]/86 backdrop-blur-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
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
                <div className="flex flex-wrap gap-1.5">
                  {reveal.extraordinarySamples.slice(0, 3).map((s) => (
                    <span
                      key={s.label}
                      className="px-2.5 py-1 rounded-lg bg-pink-500/20 border border-pink-400/35 text-pink-100 text-[11px] font-semibold"
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      {/* Persistent Host-Controlled Bottom Progression Bar (NEVER auto-advances!) */}
      <footer className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 bg-gradient-to-t from-[#070316]/95 via-[#070316]/85 to-transparent flex justify-center">
        <div className="w-full max-w-3xl">
          {isHost ? (
            <button
              type="button"
              disabled={advanceClicked}
              onClick={handleAdvance}
              className="w-full min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-60 text-white font-black text-base flex items-center justify-center gap-2 shadow-[0_12px_36px_rgba(168,85,247,0.5)] transition cursor-pointer"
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
            <div className="w-full min-h-[48px] px-4 rounded-2xl bg-[#11082a]/88 border border-white/20 backdrop-blur-xl text-sm font-bold text-violet-100 flex items-center justify-center gap-2 shadow-xl">
              <Hourglass className="w-4 h-4 text-fuchsia-300 animate-pulse" />
              Esperando al anfitrión
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
