import React, { useMemo } from 'react';
import { Home, RotateCcw, Trophy, Users } from 'lucide-react';
import type { AltoRoomState } from '../../types/altoElLapiz';
import { computeCompetitionRanks } from '../../data/altoElLapiz/scoring';
import { AltoBinderRings } from './AltoNotebookDecor';

interface AltoElLapizFinishViewProps {
  roomState: AltoRoomState;
  isHost: boolean;
  onRestartMatch: () => void;
  onReturnToLobby: () => void;
  onBackToMenu: () => void;
}

export const AltoElLapizFinishView: React.FC<AltoElLapizFinishViewProps> = ({
  roomState,
  isHost,
  onRestartMatch,
  onReturnToLobby,
  onBackToMenu,
}) => {
  const standings = roomState.finalStandings;

  const rankedEntries = useMemo(() => {
    const baseOrder = standings?.rankedPlayerIds?.length
      ? standings.rankedPlayerIds
          .map((id) => roomState.players.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
      : roomState.players;
    return computeCompetitionRanks(baseOrder);
  }, [roomState.players, standings]);

  const winners = rankedEntries.filter((e) => e.rank === 1).map((e) => e.player);
  const isTie = winners.length > 1;
  const topScore = winners[0]?.score ?? 0;

  return (
    <div className="max-w-4xl mx-auto w-full px-3 sm:px-5 py-5 sm:py-8 pb-16 overflow-x-hidden">
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[8px_8px_0_rgba(45,38,30,0.85)] flex overflow-hidden">
        <AltoBinderRings count={9} />

        <div className="flex-1 min-w-0 p-5 sm:p-8 sm:border-l-2 sm:border-[#e57373]/70 space-y-6">
          <div className="text-center pb-5 border-b-2 border-dashed border-[#cbbda2]">
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black tracking-wide text-[#b45309] mb-1">
              <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
              CLASIFICACIÓN FINAL
            </div>
            <h2 className="font-['Caveat',cursive] text-5xl sm:text-6xl font-bold text-[#1e1a15] leading-tight break-words">
              {winners.length > 0
                ? isTie
                  ? `Empate: ${winners.map((w) => w.name).join(' y ')}`
                  : winners[0].name
                : 'Partida finalizada'}
            </h2>
            <p className="mt-2 text-sm text-[#5b5043] tabular-nums">
              {standings?.totalRoundsPlayed ?? roomState.roundHistory.length}{' '}
              {(standings?.totalRoundsPlayed ?? roomState.roundHistory.length) === 1
                ? 'ronda jugada'
                : 'rondas jugadas'}
              {' · '}
              {topScore} {topScore === 1 ? 'punto' : 'puntos'}
              {isTie ? ' (empate)' : ''}
            </p>
          </div>

          {/* Final Ranking List */}
          <ol className="border-2 border-[#cbbda2] rounded-lg bg-[#fffdf7] divide-y divide-[#e9dec9] overflow-hidden">
            {rankedEntries.map(({ player, rank, isTied }) => {
              const isWinner = rank === 1;
              return (
                <li
                  key={player.id}
                  className={`px-4 py-3.5 flex items-center justify-between gap-3 ${
                    isWinner ? 'bg-[#fef9c3]/80' : ''
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="font-mono tabular-nums text-base font-black text-[#b91c1c] w-7 shrink-0">
                      {rank}.
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-bold text-[#1e1a15] flex items-center gap-1.5 flex-wrap">
                        <span className="break-words">{player.name}</span>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#a16207]">
                            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                            {isTied ? 'Empate' : 'Ganador'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#6e604f] tabular-nums">
                        {player.roundsWon}{' '}
                        {player.roundsWon === 1 ? 'ronda ganada' : 'rondas ganadas'}
                        {player.stopsTriggered > 0
                          ? ` · ${player.stopsTriggered} alto`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <div className="font-mono tabular-nums text-base sm:text-lg font-black text-[#1e1a15] whitespace-nowrap shrink-0">
                    {player.score} {player.score === 1 ? 'punto' : 'puntos'}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Round-by-round history */}
          {roomState.roundHistory.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-[#2d261e] mb-2">Resumen por rondas</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {roomState.roundHistory.map((rh) => (
                  <div
                    key={rh.roundNumber}
                    className="rounded-lg border border-[#cbbda2] bg-[#fffdf7] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-[#1e1a15]">
                      <span>R{rh.roundNumber}</span>
                      <span className="font-['Caveat',cursive] text-2xl leading-none text-[#b91c1c]">
                        {rh.letter}
                      </span>
                    </div>
                    <div className="text-[#6e604f] truncate mt-0.5">
                      Paró: {rh.stoppedByName}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t-2 border-dashed border-[#cbbda2] flex flex-wrap items-center justify-center gap-3">
            {isHost && (
              <>
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="min-h-[48px] px-6 rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm inline-flex items-center gap-2 shadow-[3px_3px_0_#1e1a15] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Nueva partida
                </button>
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="min-h-[48px] px-5 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4" aria-hidden="true" />
                  Volver a la sala
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onBackToMenu}
              className="min-h-[48px] px-5 rounded-lg border-2 border-[#3b3328] bg-[#f4ede0] hover:bg-[#e9dec9] text-[#231f1a] font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              Menú principal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
