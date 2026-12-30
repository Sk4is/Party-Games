import React, { useMemo } from 'react';
import { Trophy, RotateCcw, Home, Sparkles, Settings2 } from 'lucide-react';
import {
  RARISIMO_TIERS,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import {
  RarisimoImpossibleTower,
  buildTrackItemsFromLeaderboard,
} from './RarisimoImpossibleTower';

interface RarisimoFinalResultsViewProps {
  state: RarisimoRoomState;
  playerId: string;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const RarisimoFinalResultsView: React.FC<RarisimoFinalResultsViewProps> = ({
  state,
  playerId,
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

  return (
    <div className="relative z-10 min-h-screen flex flex-col px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl mx-auto w-full gap-6 sm:gap-7">
      {/* Header */}
      <header className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/45 text-amber-200 text-xs font-black uppercase tracking-[0.2em]">
          <Sparkles className="w-3.5 h-3.5" />
          {isSolo ? 'Resumen en solitario' : 'Resultados finales'}
        </div>
        <h1 className="font-display text-4xl sm:text-6xl bg-gradient-to-r from-amber-200 via-white to-fuchsia-300 bg-clip-text text-transparent">
          {isSolo ? '¡Cima conquistada!' : '¡Fin de la partida!'}
        </h1>
      </header>

      {/* Main Split: Final Vertical Tower + Podium & Rarity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Final Impossible Tower Ascent */}
        {trackItems.length > 0 && (
          <div className="lg:col-span-5">
            <RarisimoImpossibleTower
              items={trackItems}
              currentPlayerId={playerId}
              round={state.totalRounds}
              totalRounds={state.totalRounds}
              variant="reveal"
              title={isSolo ? 'Tu ascenso final' : 'Clasificación final en la torre'}
            />
          </div>
        )}

        <div className="lg:col-span-7 space-y-5">
          {/* Solo Champion Card OR Multiplayer Podium */}
          {isSolo && board[0] ? (
            <section className="rounded-3xl border border-amber-300/70 bg-gradient-to-b from-amber-500/22 via-fuchsia-600/18 to-[#120725] p-6 sm:p-8 text-center space-y-3 rarisimo-jackpot-glow rarisimo-card-flip">
              <div className="text-5xl">{board[0].playerAvatar}</div>
              <div className="font-black text-2xl text-white">{board[0].playerName}</div>
              <div className="font-display text-5xl sm:text-6xl text-amber-200 tabular-nums">
                {board[0].score}
                <span className="text-xl sm:text-2xl text-violet-200/70 ml-2">/ {maxPossible} pts</span>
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
                {board[0].bestTier && (
                  <span
                    className="px-3 py-1 rounded-lg"
                    style={{
                      background: RARISIMO_TIERS[board[0].bestTier].badgeBg,
                      color: RARISIMO_TIERS[board[0].bestTier].color,
                    }}
                  >
                    Mejor: {RARISIMO_TIERS[board[0].bestTier].label}
                  </span>
                )}
              </div>
            </section>
          ) : (
            podium.length > 0 && (
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                {[podium[1], podium[0], podium[2]]
                  .filter(Boolean)
                  .map((row) => {
                    const isFirst = row.rank === 1;
                    return (
                      <div
                        key={row.playerId}
                        className={`rounded-3xl border p-4 sm:p-5 text-center space-y-2 rarisimo-card-flip ${
                          isFirst
                            ? 'border-amber-300 bg-gradient-to-b from-amber-500/28 via-fuchsia-600/22 to-[#120725] sm:py-7 rarisimo-jackpot-glow order-1 sm:order-2'
                            : row.rank === 2
                            ? 'border-slate-300/45 bg-[#160b2c]/90 order-2 sm:order-1'
                            : 'border-orange-400/40 bg-[#140924]/90 order-3'
                        }`}
                      >
                        <div className="text-3xl sm:text-4xl">
                          {row.rank === 1 ? '👑' : row.rank === 2 ? '🥈' : '🥉'}
                        </div>
                        <div className="text-3xl">{row.playerAvatar}</div>
                        <div className="font-black text-base sm:text-lg text-white truncate">{row.playerName}</div>
                        <div
                          className={`font-display tabular-nums ${
                            isFirst ? 'text-4xl text-amber-200' : 'text-3xl text-violet-100'
                          }`}
                        >
                          {row.score} pts
                        </div>
                        {row.bestTier && (
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-black"
                            style={{
                              background: RARISIMO_TIERS[row.bestTier].badgeBg,
                              color: RARISIMO_TIERS[row.bestTier].color,
                            }}
                          >
                            Mejor: {RARISIMO_TIERS[row.bestTier].label}
                          </span>
                        )}
                      </div>
                    );
                  })}
              </section>
            )
          )}

          {/* Full Breakdown Table (all 1–10 players) */}
          {!isSolo && (
            <section className="rounded-3xl border border-white/12 bg-[#100720]/88 backdrop-blur-xl p-4 sm:p-6 space-y-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-violet-200 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-300" /> Desglose de rareza ({board.length} jugadores)
              </h2>
              <div className="space-y-2">
                {board.map((row) => (
                  <div
                    key={row.playerId}
                    className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
                      row.playerId === playerId
                        ? 'bg-violet-500/20 border-violet-300/55'
                        : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 font-black text-amber-300 tabular-nums shrink-0">#{row.rank}</span>
                      <span className="text-xl shrink-0">{row.playerAvatar}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{row.playerName}</div>
                        <div className="text-[11px] text-violet-200/70 tabular-nums">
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
      </div>

      {/* Actions */}
      <footer className="flex flex-wrap items-center justify-center gap-3 pb-4">
        {isHost && (
          <>
            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[50px] px-7 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white font-black text-base flex items-center gap-2 shadow-[0_10px_30px_rgba(168,85,247,0.45)] cursor-pointer transition"
            >
              <RotateCcw className="w-5 h-5" /> {isSolo ? 'Jugar otra vez' : 'Revancha'}
            </button>
            <button
              type="button"
              onClick={onReturnToLobby}
              className="min-h-[50px] px-5 rounded-2xl bg-violet-500/20 hover:bg-violet-500/35 border border-violet-300/40 text-white font-bold text-sm flex items-center gap-2 cursor-pointer transition"
            >
              <Settings2 className="w-4 h-4" /> Volver a sala
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[50px] px-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-violet-100 font-bold text-sm flex items-center gap-2 cursor-pointer transition"
        >
          <Home className="w-4 h-4" /> Menú principal
        </button>
      </footer>
    </div>
  );
};
