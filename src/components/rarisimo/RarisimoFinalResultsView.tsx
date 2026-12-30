import React from 'react';
import {
  Trophy,
  RotateCcw,
  Home,
  Sparkles,
  Settings2,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
} from 'lucide-react';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_TIERS,
  formatMeters,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import { RarisimoCometRenderer } from './RarisimoCometRenderer';

interface RarisimoFinalResultsViewProps {
  state: RarisimoRoomState;
  playerId: string;
  exploreSpace: boolean;
  onToggleExploreSpace: () => void;
  onReplayImpact: () => void;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const RarisimoFinalResultsView: React.FC<RarisimoFinalResultsViewProps> = ({
  state,
  playerId,
  exploreSpace,
  onToggleExploreSpace,
  onReplayImpact,
  onPlayAgain,
  onReturnToLobby,
  onLeave,
}) => {
  const board = state.finalLeaderboard ?? [];
  const isHost = state.hostId === playerId;
  const isSolo = board.length === 1;
  const podium = board.slice(0, 3);
  const maxPossible = Math.max(100, state.totalRounds * 100);
  const winners = board.filter((r) => r.rank === 1 && r.score > 0);
  const hasTie = winners.length > 1;

  return (
    <div className="pointer-events-none fixed inset-0 h-[100dvh] w-full overflow-hidden z-20">
      {/* Top Final Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-3 sm:px-6 pt-[max(0.6rem,env(safe-area-inset-top))] flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-amber-300/50 bg-[#080a22]/92 sm:backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <h1 className="font-display text-xl sm:text-3xl bg-gradient-to-r from-amber-200 via-white to-cyan-200 bg-clip-text text-transparent truncate">
              {isSolo
                ? '¡Impacto planetario!'
                : hasTie
                ? '¡Empate en la meta!'
                : '¡Planeta conquistado!'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onReplayImpact}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-400/18 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-bold text-amber-200 transition cursor-pointer"
              title="Repetir animación de impacto"
            >
              <Flame className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Repetir impacto</span>
            </button>
            <button
              type="button"
              onClick={onToggleExploreSpace}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
            >
              {exploreSpace ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Podio
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Ver espacio
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Podium & Full Leaderboard */}
      {!exploreSpace && (
        <main className="pointer-events-auto fixed inset-x-0 top-[76px] sm:top-[84px] bottom-[84px] z-20 overflow-y-auto px-3 sm:px-6 pb-4">
          <div className="max-w-3xl mx-auto space-y-4">
            {isSolo && board[0] ? (
              <section className="rounded-3xl border border-amber-300/65 bg-gradient-to-b from-amber-500/22 via-indigo-600/20 to-[#090b24]/96 sm:backdrop-blur-md p-6 sm:p-8 text-center space-y-3 rarisimo-jackpot-glow rarisimo-card-flip">
                <div className="flex justify-center">
                  <RarisimoCometRenderer comet={board[0].comet ?? DEFAULT_COMET_STYLE} size={64} />
                </div>
                <div className="font-black text-2xl text-white">{board[0].playerName}</div>
                <div className="font-display text-5xl sm:text-6xl text-amber-200 tabular-nums">
                  {formatMeters(board[0].score)}
                  <span className="text-xl text-violet-200/80 ml-2">/ {formatMeters(maxPossible)}</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-bold pt-1 tabular-nums">
                  <span className="text-violet-100">{board[0].validCount}/{state.totalRounds} válidas</span>
                  <span className="text-amber-300">{board[0].rarityHits.RARISIMO}× RARÍSIMO</span>
                  <span className="text-pink-300">{board[0].rarityHits.EXTRAORDINARIA}× EXTRA</span>
                </div>
              </section>
            ) : (
              podium.length > 0 && (
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  {[podium[1], podium[0], podium[2]]
                    .filter(Boolean)
                    .map((row) => {
                      const isFirst = row.rank === 1;
                      return (
                        <div
                          key={row.playerId}
                          className={`rounded-3xl border p-4 sm:p-5 text-center space-y-2 sm:backdrop-blur-md rarisimo-card-flip ${
                            isFirst
                              ? 'border-amber-300 bg-gradient-to-b from-amber-500/28 via-indigo-600/22 to-[#090b24]/92 sm:py-7 rarisimo-jackpot-glow order-1 sm:order-2'
                              : row.rank === 2
                              ? 'border-slate-200/50 bg-[#0d102c]/88 order-2 sm:order-1'
                              : 'border-orange-300/45 bg-[#0e0c26]/88 order-3'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1.5 text-sm font-black tabular-nums">
                            {row.rank === 1 ? (
                              <Crown className="w-6 h-6 text-amber-300 fill-amber-300" />
                            ) : (
                              <span className={row.rank === 2 ? 'text-slate-200' : 'text-orange-300'}>
                                #{row.rank}
                              </span>
                            )}
                          </div>
                          <div className="flex justify-center">
                            <RarisimoCometRenderer
                              comet={row.comet ?? DEFAULT_COMET_STYLE}
                              size={isFirst ? 50 : 40}
                            />
                          </div>
                          <div className="font-black text-base text-white truncate">{row.playerName}</div>
                          <div
                            className={`font-display tabular-nums ${
                              isFirst ? 'text-4xl text-amber-200' : 'text-3xl text-violet-100'
                            }`}
                          >
                            {formatMeters(row.score)}
                          </div>
                          {row.bestTier && (
                            <div
                              className="text-[11px] font-black"
                              style={{ color: RARISIMO_TIERS[row.bestTier].color }}
                            >
                              {RARISIMO_TIERS[row.bestTier].label}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </section>
              )
            )}

            {!isSolo && (
              <section className="rounded-3xl border border-white/15 bg-[#080a22]/94 sm:backdrop-blur-md p-4 sm:p-5 space-y-2.5 shadow-2xl">
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-violet-200 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-300" /> Clasificación completa ({board.length} pilotos)
                </h2>
                <div className="space-y-1.5">
                  {board.map((row) => (
                    <div
                      key={row.playerId}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                        row.playerId === playerId
                          ? 'bg-indigo-500/22 border-cyan-300/60'
                          : 'bg-white/[0.04] border-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 font-black text-amber-300 tabular-nums shrink-0">#{row.rank}</span>
                        <RarisimoCometRenderer comet={row.comet ?? DEFAULT_COMET_STYLE} size={26} />
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate text-sm">{row.playerName}</div>
                          <div className="text-[11px] text-violet-200/75 tabular-nums">
                            {row.validCount} válidas · {row.rarityHits.RARISIMO}× RARÍSIMO · {row.rarityHits.EXTRAORDINARIA}× EXTRA
                          </div>
                        </div>
                      </div>
                      <div className="font-display text-2xl text-white tabular-nums shrink-0">
                        {formatMeters(row.score)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      )}

      {/* Bottom Action Controls */}
      <footer className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 bg-gradient-to-t from-[#040616]/95 via-[#040616]/85 to-transparent flex justify-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-3xl">
          {isHost && (
            <>
              <button
                type="button"
                onClick={onPlayAgain}
                className="min-h-[48px] px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-400 hover:brightness-110 text-white font-black text-sm sm:text-base flex items-center gap-2 shadow-[0_10px_28px_rgba(99,102,241,0.45)] cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" /> {isSolo ? 'Jugar otra vez' : 'Revancha'}
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[48px] px-4 rounded-2xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-cyan-300/35 text-white font-bold text-sm flex items-center gap-2 cursor-pointer transition"
              >
                <Settings2 className="w-4 h-4" /> Sala
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-violet-100 font-bold text-sm flex items-center gap-2 cursor-pointer transition"
          >
            <Home className="w-4 h-4" /> Menú
          </button>
        </div>
      </footer>
    </div>
  );
};
