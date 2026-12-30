import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Crown,
  Users,
  CheckCircle2,
  Globe,
  TrendingUp,
  TrendingDown,
  Trophy,
  Hourglass,
} from 'lucide-react';
import {
  RARISIMO_TIERS,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import {
  RarisimoImpossibleTower,
  buildTrackItemsFromLeaderboard,
} from './RarisimoImpossibleTower';

interface RarisimoRevealViewProps {
  state: RarisimoRoomState;
  playerId: string;
  onNextRound?: () => void;
  onSkipReveal: () => void;
}

const SPARK_VECTORS = [
  { rx: '-95px', ry: '-60px', color: '#fbbf24' },
  { rx: '95px', ry: '-58px', color: '#e879f9' },
  { rx: '-115px', ry: '10px', color: '#38bdf8' },
  { rx: '115px', ry: '12px', color: '#fbbf24' },
  { rx: '-60px', ry: '-95px', color: '#c084fc' },
  { rx: '65px', ry: '-92px', color: '#f472b6' },
  { rx: '-70px', ry: '72px', color: '#fbbf24' },
  { rx: '72px', ry: '68px', color: '#34d399' },
];

export const RarisimoRevealView: React.FC<RarisimoRevealViewProps> = ({
  state,
  playerId,
  onNextRound,
  onSkipReveal,
}) => {
  const reveal = state.lastReveal;
  const isHost = state.hostId === playerId;
  const [revealedCount, setRevealedCount] = useState(0);
  const [advanceClicked, setAdvanceClicked] = useState(false);

  useEffect(() => {
    setAdvanceClicked(false);
    if (!reveal) return;
    setRevealedCount(0);
    const total = reveal.entries.length;
    if (total === 0) return;

    const stepMs = Math.max(260, Math.min(600, Math.floor(2400 / total)));
    let current = 0;
    const id = setInterval(() => {
      current += 1;
      setRevealedCount(current);
      if (current >= total) clearInterval(id);
    }, stepMs);
    return () => clearInterval(id);
  }, [reveal]);

  const trackItems = useMemo(
    () => (reveal ? buildTrackItemsFromLeaderboard(reveal.leaderboard) : []),
    [reveal],
  );

  const rankByPlayer = useMemo(() => {
    const map = new Map<string, (typeof reveal.leaderboard)[number]>();
    if (reveal) {
      for (const r of reveal.leaderboard) map.set(r.playerId, r);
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
    <div className="relative z-10 min-h-screen flex flex-col px-3 sm:px-6 lg:px-8 py-4 sm:py-5 max-w-6xl mx-auto w-full gap-4 sm:gap-5 pb-28 sm:pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-black uppercase tracking-[0.22em] text-fuchsia-300 flex items-center gap-2">
            <span>Resultados · Ronda {reveal.round}/{state.totalRounds}</span>
            {reveal.leaderChanged && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black rarisimo-pop-in">
                ¡CAMBIO DE LÍDER!
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-white tracking-wide mt-0.5">
            {reveal.question.prompt}
          </h2>
        </div>

        {/* Desktop Host Action */}
        <div className="hidden sm:flex items-center shrink-0">
          {isHost ? (
            <button
              type="button"
              disabled={advanceClicked}
              onClick={handleAdvance}
              className="min-h-[48px] px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-60 text-white font-black text-sm flex items-center gap-2 shadow-[0_10px_28px_rgba(168,85,247,0.45)] transition cursor-pointer"
            >
              {isLastRound ? (
                <>
                  <Trophy className="w-4 h-4" /> Ver podio final
                </>
              ) : (
                <>
                  Siguiente ronda <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          ) : (
            <div className="px-4 py-2.5 rounded-2xl bg-white/[0.06] border border-white/12 text-xs font-bold text-violet-200 flex items-center gap-2">
              <Hourglass className="w-4 h-4 text-fuchsia-300 animate-pulse" />
              Esperando a que el anfitrión avance a la siguiente ronda…
            </div>
          )}
        </div>
      </header>

      {/* Main Split: Animated Impossible Tower + Full Results Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Animated Vertical Tower (climbers glide from previousScore -> score!) */}
        <div className="lg:col-span-5">
          <RarisimoImpossibleTower
            items={trackItems}
            currentPlayerId={playerId}
            round={reveal.round}
            totalRounds={state.totalRounds}
            variant="reveal"
            animateMovement={true}
            leaderChanged={reveal.leaderChanged}
            title={
              reveal.isSoloMode
                ? `Tu ascenso tras la ronda ${reveal.round}`
                : `Ascenso en La Torre Imposible`
            }
          />
        </div>

        {/* Right Column: Full Animated Results for ALL 1–10 Players + Rarity Spotlight */}
        <div className="lg:col-span-7 space-y-4">
          {/* Complete Player Results List */}
          <section className="space-y-2.5">
            {reveal.entries.map((entry, idx) => {
              const shown = idx < revealedCount;
              const tier = entry.tier ? RARISIMO_TIERS[entry.tier] : null;
              const isRarisimo = entry.tier === 'RARISIMO';
              const isMe = entry.playerId === playerId;
              const lb = rankByPlayer.get(entry.playerId);
              const climbed = (lb?.rankDelta ?? 0) > 0;
              const dropped = (lb?.rankDelta ?? 0) < 0;

              if (!shown) {
                return (
                  <div
                    key={entry.playerId}
                    className="rounded-2xl border border-violet-500/20 bg-[#120725]/70 px-4 py-3.5 flex items-center justify-between opacity-70"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{entry.playerAvatar}</span>
                      <span className="font-bold text-violet-200 text-sm">{entry.playerName}</span>
                    </div>
                    <span className="text-xs font-bold text-violet-300/60">Calculando rareza…</span>
                  </div>
                );
              }

              return (
                <article
                  key={entry.playerId}
                  className={`relative overflow-hidden rounded-2xl border px-4 py-3 rarisimo-card-flip ${
                    isRarisimo
                      ? 'border-amber-300 bg-gradient-to-r from-amber-500/22 via-fuchsia-600/22 to-violet-950 rarisimo-jackpot-glow'
                      : lb?.isLeader
                      ? 'border-amber-300/55 bg-gradient-to-r from-amber-500/12 via-[#170a32]/92 to-[#100622]/92'
                      : isMe
                      ? 'border-violet-300/70 bg-violet-500/18'
                      : 'border-white/12 bg-[#110724]/90'
                  }`}
                >
                  {/* Particle burst on 100-pt RARÍSIMO hit */}
                  {isRarisimo && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                      {SPARK_VECTORS.map((v, si) => (
                        <span
                          key={si}
                          className="rarisimo-spark-dot absolute top-1/2 left-1/2 w-2 h-2 rounded-full"
                          style={
                            {
                              backgroundColor: v.color,
                              '--rx': v.rx,
                              '--ry': v.ry,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  )}

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    {/* Identity + Answer */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="flex flex-col items-center shrink-0 pt-0.5">
                        <span className={`font-display text-base leading-none tabular-nums ${lb?.isLeader ? 'text-amber-300' : 'text-violet-200'}`}>
                          #{lb?.rank ?? idx + 1}
                        </span>
                        {lb && (climbed || dropped) && (
                          <span className={`inline-flex items-center text-[9px] font-black tabular-nums mt-0.5 ${climbed ? 'text-emerald-300' : 'text-rose-300'}`}>
                            {climbed ? <><TrendingUp className="w-2.5 h-2.5" />+{lb.rankDelta}</> : <><TrendingDown className="w-2.5 h-2.5" />{lb.rankDelta}</>}
                          </span>
                        )}
                      </div>

                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-lg shrink-0 relative">
                        {entry.playerAvatar}
                        {lb?.isLeader && (
                          <Crown className="absolute -top-2 -right-1.5 w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-white text-sm truncate">
                            {entry.playerName}
                          </span>
                          {isMe && <span className="text-[10px] font-bold text-fuchsia-300">(Tú)</span>}
                          {lb?.isNewLeader && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[9px] font-black">
                              ¡NUEVO LÍDER!
                            </span>
                          )}
                          {tier ? (
                            <span
                              className="px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider"
                              style={{ background: tier.badgeBg, color: tier.color }}
                            >
                              {tier.label}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px] font-bold">
                              SIN RESPUESTA
                            </span>
                          )}
                          {entry.validationSource === 'WIKIDATA' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/35 text-sky-200 text-[10px] font-bold">
                              <Globe className="w-2.5 h-2.5" /> Wikidata
                            </span>
                          )}
                        </div>

                        <div className="text-base sm:text-lg font-black text-white truncate mt-0.5">
                          {entry.acceptedLabel ?? '—'}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] mt-0.5">
                          {entry.autoCorrected && entry.correctedFrom && (
                            <span className="text-sky-300 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              Desde «{entry.correctedFrom}»
                            </span>
                          )}
                          {entry.sameAnswerCount > 1 && (
                            <span className="text-violet-200/80 inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-fuchsia-300" />
                              {entry.sameAnswerCount} coincidieron · puntos completos
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Points Gain + Cumulative Total */}
                    <div className="text-right shrink-0 tabular-nums">
                      <div
                        className="font-display text-2xl sm:text-3xl leading-none"
                        style={{ color: tier ? tier.color : '#64748b' }}
                      >
                        +{entry.points}
                      </div>
                      <div className="text-[11px] font-bold text-violet-200/80 mt-1">
                        Total: <span className="text-white">{entry.newTotalScore}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Joya RARÍSIMO (100 pts) Spotlight */}
          <section className="rounded-3xl border border-amber-300/60 bg-gradient-to-br from-amber-500/18 via-purple-950/82 to-[#110620] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-amber-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                {someoneHitRarisimo ? '¡Joya RARÍSIMO encontrada!' : 'La joya RARÍSIMO (100 pts)'}
              </div>
              <div className="font-display text-2xl sm:text-3xl text-amber-200">
                {reveal.rarisimoAnswer.label}
              </div>
              <div className="text-[11px] text-violet-100/75">
                {reveal.question.isCompleteUniverse
                  ? `Universo completo: ${reveal.totalValidAnswersInCatalog} respuestas.`
                  : `Catálogo base (${reveal.totalValidAnswersInCatalog}) + verificación abierta con Wikidata (tope +80 pts).`}
              </div>
            </div>

            {reveal.extraordinarySamples.length > 0 && (
              <div className="sm:max-w-xs space-y-1.5">
                <div className="text-[11px] font-bold text-pink-300">
                  Otras extraordinarias (+80 pts):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {reveal.extraordinarySamples.map((s) => (
                    <span
                      key={s.label}
                      className="px-2.5 py-1 rounded-lg bg-pink-500/15 border border-pink-400/30 text-pink-100 text-xs font-semibold"
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <p className="text-[10px] text-violet-200/55 leading-relaxed">
            {reveal.editorialNote}
          </p>
        </div>
      </div>

      {/* Mobile Sticky Host-Controlled Progression Bar (never auto-advances!) */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 p-3 bg-[#0a041a]/95 border-t border-violet-400/30 backdrop-blur-xl">
        {isHost ? (
          <button
            type="button"
            disabled={advanceClicked}
            onClick={handleAdvance}
            className="w-full min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 disabled:opacity-60 text-white font-black text-base flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(168,85,247,0.5)] cursor-pointer"
          >
            {isLastRound ? (
              <>
                <Trophy className="w-5 h-5" /> Ver podio final
              </>
            ) : (
              <>
                Siguiente ronda <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        ) : (
          <div className="w-full min-h-[46px] px-4 rounded-2xl bg-white/[0.06] border border-white/12 text-xs font-bold text-violet-200 flex items-center justify-center gap-2 text-center">
            <Hourglass className="w-4 h-4 text-fuchsia-300 animate-pulse shrink-0" />
            Esperando a que el anfitrión avance a la siguiente ronda…
          </div>
        )}
      </div>
    </div>
  );
};
