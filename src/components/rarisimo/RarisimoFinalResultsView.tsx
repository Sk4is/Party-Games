import React, { useMemo, useState } from 'react';
import { Trophy, RotateCcw, Home, Sparkles, Settings2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  RARISIMO_TIERS,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import { buildTrackItemsFromLeaderboard } from './RarisimoImpossibleTower';
import { RarisimoTowerWorld } from './RarisimoTowerWorld';

interface RarisimoFinalResultsViewProps {
  state: RarisimoRoomState;
  playerId: string;
  towerScrollRef: React.MutableRefObject<number | null>;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const RarisimoFinalResultsView: React.FC<RarisimoFinalResultsViewProps> = ({
  state,
  playerId,
  towerScrollRef,
  onPlayAgain,
  onReturnToLobby,
  onLeave,
}) => {
  const board = state.finalLeaderboard ?? [];
  const isHost = state.hostId === playerId;
  const isSolo = board.length === 1;
  const podium = board.slice(0, 3);
  const trackItems = useMemo(() => buildTrackItemsFromLeaderboard(board), [board]);
  const maxPossible = Math.max(100, state.totalRounds * 100);
  const [exploreTower, setExploreTower] = useState(false);

  return (
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden">
      {/* Fullscreen Summit Daylight Tower World behind the final ceremony */}
      {trackItems.length > 0 && (
        <RarisimoTowerWorld
          items={trackItems}
          currentPlayerId={playerId}
          round={state.totalRounds}
          totalRounds={state.totalRounds}
          mode="results"
          scrollTopRef={towerScrollRef}
          topHudReservePx={80}
          bottomHudReservePx={88}
          showControls={exploreTower}
        />
      )}

      {/* Top Final Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-3 sm:px-6 pt-[max(0.6rem,env(safe-area-inset-top))] flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-amber-300/55 bg-[#12062b]/82 backdrop-blur-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <h1 className="font-display text-xl sm:text-3xl bg-gradient-to-r from-amber-200 via-white to-fuchsia-300 bg-clip-text text-transparent truncate">
              {isSolo ? '¡Cima conquistada!' : '¡Final en la Cima!'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setExploreTower((v) => !v)}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
          >
            {exploreTower ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Podio
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Ver torre
              </>
            )}
          </button>
        </div>
      </header>

      {/* Podium & Full Rarity Breakdown */}
      {!exploreTower && (
        <main className="fixed inset-x-0 top-[76px] sm:top-[84px] bottom-[84px] z-20 overflow-y-auto px-3 sm:px-6 pb-4">
          <div className="max-w-3xl mx-auto space-y-4">
            {isSolo && board[0] ? (
              <section className="rounded-3xl border border-amber-300/75 bg-gradient-to-b from-amber-500/25 via-fuchsia-600/20 to-[#120725]/92 backdrop-blur-xl p-6 sm:p-8 text-center space-y-3 rarisimo-jackpot-glow rarisimo-card-flip">
                <div className="text-6xl">{board[0].playerAvatar}</div>
                <div className="font-black text-2xl text-white">{board[0].playerName}</div>
                <div className="font-display text-5xl sm:text-6xl text-amber-200 tabular-nums">
                  {board[0].score}
                  <span className="text-xl text-violet-200/80 ml-2">/ {maxPossible} pts</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold pt-1">
                  <span className="px-3 py-1 rounded-lg bg-white/10 text-violet-100 tabular-nums">
                    {board[0].validCount}/{state.totalRounds} válidas
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-amber-400/20 text-amber-200 tabular-nums">
                    {board[0].rarityHits.RARISIMO}× RARÍSIMO
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-pink-500/20 text-pink-200 tabular-nums">
                    {board[0].rarityHits.EXTRAORDINARIA}× EXTRA
                  </span>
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
                          className={`rounded-3xl border p-4 sm:p-5 text-center space-y-1.5 backdrop-blur-xl rarisimo-card-flip ${
                            isFirst
                              ? 'border-amber-300 bg-gradient-to-b from-amber-500/32 via-fuchsia-600/24 to-[#120725]/92 sm:py-7 rarisimo-jackpot-glow order-1 sm:order-2'
                              : row.rank === 2
                              ? 'border-slate-200/55 bg-[#160b2c]/88 order-2 sm:order-1'
                              : 'border-orange-300/50 bg-[#140924]/88 order-3'
                          }`}
                        >
                          <div className="text-3xl">{row.rank === 1 ? '👑' : row.rank === 2 ? '🥈' : '🥉'}</div>
                          <div className="text-4xl">{row.playerAvatar}</div>
                          <div className="font-black text-base text-white truncate">{row.playerName}</div>
                          <div
                            className={`font-display tabular-nums ${
                              isFirst ? 'text-4xl text-amber-200' : 'text-3xl text-violet-100'
                            }`}
                          >
                            {row.score} pts
                          </div>
                          {row.bestTier && (
                            <span
                              className="inline-block px-2 py-0.5 rounded-lg text-[10px] font-black"
                              style={{
                                background: RARISIMO_TIERS[row.bestTier].badgeBg,
                                color: RARISIMO_TIERS[row.bestTier].color,
                              }}
                            >
                              {RARISIMO_TIERS[row.bestTier].label}
                            </span>
                          )}
                        </div>
                      );
                    })}
                </section>
              )
            )}

            {/* Complete Leaderboard for all 1–10 players */}
            {!isSolo && (
              <section className="rounded-3xl border border-white/15 bg-[#0e0622]/88 backdrop-blur-xl p-4 sm:p-5 space-y-2.5 shadow-2xl">
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-violet-200 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-300" /> Clasificación completa ({board.length} jugadores)
                </h2>
                <div className="space-y-1.5">
                  {board.map((row) => (
                    <div
                      key={row.playerId}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                        row.playerId === playerId
                          ? 'bg-violet-500/22 border-violet-300/65'
                          : 'bg-white/[0.04] border-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 font-black text-amber-300 tabular-nums shrink-0">#{row.rank}</span>
                        <span className="text-2xl shrink-0">{row.playerAvatar}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate text-sm">{row.playerName}</div>
                          <div className="text-[11px] text-violet-200/75 tabular-nums">
                            {row.validCount} válidas · {row.rarityHits.RARISIMO}× RARÍSIMO · {row.rarityHits.EXTRAORDINARIA}× EXTRA
                          </div>
                        </div>
                      </div>
                      <div className="font-display text-2xl text-white tabular-nums shrink-0">
                        {row.score}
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
      <footer className="fixed inset-x-0 bottom-0 z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 bg-gradient-to-t from-[#070316]/95 via-[#070316]/85 to-transparent flex justify-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-3xl">
          {isHost && (
            <>
              <button
                type="button"
                onClick={onPlayAgain}
                className="min-h-[48px] px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white font-black text-sm sm:text-base flex items-center gap-2 shadow-[0_10px_28px_rgba(168,85,247,0.45)] cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" /> {isSolo ? 'Jugar otra vez' : 'Revancha'}
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[48px] px-4 rounded-2xl bg-violet-500/25 hover:bg-violet-500/40 border border-violet-300/45 text-white font-bold text-sm flex items-center gap-2 cursor-pointer transition"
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
