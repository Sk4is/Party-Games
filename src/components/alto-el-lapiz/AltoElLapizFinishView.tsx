import React from 'react';
import { Home, RotateCcw, Trophy, Users } from 'lucide-react';
import type { AltoRoomState } from '../../types/altoElLapiz';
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
  const rankedPlayers = (standings?.rankedPlayerIds || [])
    .map((id) => roomState.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const winners = rankedPlayers.filter((p) => standings?.winnerIds.includes(p.id));

  return (
    <div className="max-w-4xl mx-auto w-full px-4 py-6 sm:py-8 pb-16">
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[8px_8px_0_rgba(45,38,30,0.85)] flex overflow-hidden">
        <AltoBinderRings count={9} />

        <div className="flex-1 p-6 sm:p-8 sm:border-l-2 sm:border-[#e57373]/70 space-y-6">
          <div className="text-center pb-5 border-b-2 border-dashed border-[#cbbda2]">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#ca8a04] mb-1">
              <Trophy className="w-5 h-5" />
              {standings?.isTie ? 'Empate en lo alto' : 'Resultado final'}
            </div>
            <h2 className="font-['Caveat',cursive] text-5xl sm:text-6xl font-bold text-[#1e1a15] leading-none">
              {winners.map((w) => w.name).join(' y ')}
            </h2>
            <p className="mt-2 text-sm text-[#5b5043]">
              {standings?.totalRoundsPlayed ?? roomState.roundHistory.length} rondas jugadas ·{' '}
              {winners[0]?.score ?? 0} puntos totales
            </p>
          </div>

          {/* Final Ranking Table */}
          <div className="overflow-x-auto border-2 border-[#cbbda2] rounded-lg bg-[#fffdf7]">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#f4ede0] border-b border-[#cbbda2] text-left text-xs font-black text-[#231f1a]">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Jugador</th>
                  <th className="px-3 py-3 text-right">Puntos</th>
                  <th className="px-3 py-3 text-right hidden sm:table-cell">Rondas</th>
                  <th className="px-3 py-3 text-right hidden sm:table-cell">Paradas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9dec9]">
                {rankedPlayers.map((p, idx) => (
                  <tr
                    key={p.id}
                    className={idx === 0 ? 'bg-[#fef9c3]/70 font-bold' : ''}
                  >
                    <td className="px-4 py-3 font-mono tabular-nums text-[#b91c1c] font-bold">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 text-[#1e1a15]">
                      {p.avatar} {p.name}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-black text-[#1e1a15]">
                      {p.score}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#4a4238] hidden sm:table-cell">
                      {p.roundsWon}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#4a4238] hidden sm:table-cell">
                      {p.stopsTriggered}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
                  className="min-h-[48px] px-6 rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm inline-flex items-center gap-2 shadow-[3px_3px_0_#1e1a15] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Nueva partida (10 categorías)
                </button>
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="min-h-[48px] px-5 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  Volver a la sala
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onBackToMenu}
              className="min-h-[48px] px-5 rounded-lg border-2 border-[#3b3328] bg-[#f4ede0] hover:bg-[#e9dec9] text-[#231f1a] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Menú principal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
