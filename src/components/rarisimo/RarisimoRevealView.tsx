import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  FastForward,
  Diamond,
  Users,
  CheckCircle2,
} from 'lucide-react';
import {
  RARISIMO_TIERS,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import {
  RarisimoCompetitionTrack,
  buildTrackItemsFromLeaderboard,
} from './RarisimoCompetitionTrack';

interface RarisimoRevealViewProps {
  state: RarisimoRoomState;
  playerId: string;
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
  onSkipReveal,
}) => {
  const reveal = state.lastReveal;
  const isHost = state.hostId === playerId;
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    if (!reveal) return;
    setRevealedCount(0);
    const total = reveal.entries.length;
    if (total === 0) return;

    const stepMs = Math.max(450, Math.min(900, Math.floor(4200 / total)));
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

  if (!reveal) return null;

  const someoneHitRarisimo = reveal.entries.some((e) => e.tier === 'RARISIMO');
  const allCardsShown = revealedCount >= reveal.entries.length;

  return (
    <div className="relative z-10 min-h-screen flex flex-col px-4 sm:px-8 py-5 max-w-5xl mx-auto w-full gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-[0.22em] text-fuchsia-300">
            Revelación · Ronda {reveal.round}/{state.totalRounds}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-white tracking-wide">
            {reveal.question.prompt}
          </h2>
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onSkipReveal}
            className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-sm flex items-center gap-2 transition cursor-pointer"
          >
            <FastForward className="w-4 h-4 text-amber-300" />
            {state.round >= state.totalRounds ? 'Ver podio final' : 'Siguiente ronda'}
          </button>
        )}
      </header>

      {/* Player Reveal Cards (ordered common -> rarest for suspense) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {reveal.entries.map((entry, idx) => {
          const shown = idx < revealedCount;
          const tier = entry.tier ? RARISIMO_TIERS[entry.tier] : null;
          const isRarisimo = entry.tier === 'RARISIMO';
          const isExtraordinary = entry.tier === 'EXTRAORDINARIA';
          const isMe = entry.playerId === playerId;

          if (!shown) {
            return (
              <div
                key={entry.playerId}
                className="rounded-3xl border border-violet-500/25 bg-[#120725]/80 p-5 flex items-center justify-between opacity-75"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center text-xl">
                    {entry.playerAvatar}
                  </div>
                  <div>
                    <div className="font-bold text-violet-100">{entry.playerName}</div>
                    <div className="text-xs text-violet-300/60">Revelando…</div>
                  </div>
                </div>
                <Diamond className="w-5 h-5 text-violet-400/50 animate-pulse" />
              </div>
            );
          }

          return (
            <div
              key={entry.playerId}
              className={`relative overflow-hidden rounded-3xl border p-5 rarisimo-card-flip ${
                isRarisimo
                  ? 'border-amber-300 bg-gradient-to-br from-amber-500/25 via-fuchsia-600/25 to-violet-950 rarisimo-jackpot-glow'
                  : isExtraordinary
                  ? 'border-pink-400/75 bg-gradient-to-br from-pink-500/20 via-purple-900/50 to-[#110722]'
                  : isMe
                  ? 'border-violet-300/70 bg-[#180a33]/90'
                  : 'border-white/15 bg-[#120725]/90'
              }`}
              style={
                tier && !isRarisimo
                  ? { boxShadow: `0 0 28px -6px ${tier.glow}` }
                  : undefined
              }
            >
              {/* Particle burst for 100-pt RARÍSIMO hits */}
              {isRarisimo && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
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

              <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-lg shrink-0">
                    {entry.playerAvatar}
                  </div>
                  <div className="font-bold text-white truncate text-sm">
                    {entry.playerName}
                    {isMe && <span className="ml-1 text-[10px] text-fuchsia-300">(Tú)</span>}
                  </div>
                </div>
                {tier ? (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[10px] font-black tracking-wider shrink-0"
                    style={{ background: tier.badgeBg, color: tier.color }}
                  >
                    {tier.label}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-400 text-[10px] font-bold">
                    SIN RESPUESTA
                  </span>
                )}
              </div>

              <div className="relative z-10 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-lg sm:text-xl font-black text-white truncate">
                    {entry.acceptedLabel ?? '—'}
                  </div>
                  {entry.autoCorrected && entry.correctedFrom && (
                    <div className="text-[11px] text-sky-300 flex items-center gap-1 mt-0.5 truncate">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">Reconocida desde «{entry.correctedFrom}»</span>
                    </div>
                  )}
                  {entry.sameAnswerCount > 1 && (
                    <div className="text-[11px] text-violet-200/80 flex items-center gap-1 mt-0.5">
                      <Users className="w-3 h-3 text-fuchsia-300" />
                      {entry.sameAnswerCount} coincidieron · ¡puntos completos!
                    </div>
                  )}
                </div>
                <div
                  className="font-display text-3xl sm:text-4xl tabular-nums shrink-0"
                  style={{ color: tier ? tier.color : '#64748b' }}
                >
                  +{entry.points}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Joya RARÍSIMO (100 pts) Spotlight + Animated Full Competition Track */}
      {allCardsShown && (
        <section className="space-y-4 rarisimo-card-flip">
          <div className="rounded-3xl border border-amber-300/60 bg-gradient-to-br from-amber-500/20 via-purple-950/80 to-[#110620] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-amber-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                {someoneHitRarisimo ? '¡Joya RARÍSIMO encontrada!' : 'La joya RARÍSIMO (100 pts)'}
              </div>
              <div className="font-display text-3xl text-amber-200">
                {reveal.rarisimoAnswer.label}
              </div>
              <div className="text-xs text-violet-100/75">
                Catálogo validado de esta ronda: <strong>{reveal.totalValidAnswersInCatalog}</strong> respuestas posibles.
              </div>
            </div>

            {reveal.extraordinarySamples.length > 0 && (
              <div className="md:max-w-sm space-y-1.5">
                <div className="text-[11px] font-bold text-pink-300">
                  Otras muy raras (+80 pts):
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
          </div>

          <RarisimoCompetitionTrack
            items={trackItems}
            currentPlayerId={playerId}
            round={reveal.round}
            totalRounds={state.totalRounds}
            variant="full"
            animateMovement={true}
            leaderChanged={reveal.leaderChanged}
            title={
              reveal.isSoloMode
                ? `Tu progreso tras la ronda ${reveal.round}`
                : `Carrera tras la ronda ${reveal.round}`
            }
          />

          <p className="text-[10px] text-violet-200/55 text-center leading-relaxed">
            {reveal.editorialNote}
          </p>
        </section>
      )}
    </div>
  );
};
