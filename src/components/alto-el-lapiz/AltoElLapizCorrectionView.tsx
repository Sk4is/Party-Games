import React, { useMemo } from 'react';
import {
  ArrowRight,
  Ban,
  Flag,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import type { AltoRoomState } from '../../types/altoElLapiz';
import { computeCompetitionRanks } from '../../data/altoElLapiz/scoring';

interface AltoElLapizCorrectionViewProps {
  roomState: AltoRoomState;
  isHost: boolean;
  isAdvancing: boolean;
  onSetAnswerCrossedOut: (
    categoryId: string,
    targetPlayerId: string,
    crossedOut: boolean
  ) => void;
  onNextRound: () => void;
  onRequestEndMatch: () => void;
  onRequestRestart: () => void;
  onReturnToLobby: () => void;
}

export const AltoElLapizCorrectionView: React.FC<AltoElLapizCorrectionViewProps> = ({
  roomState,
  isHost,
  isAdvancing,
  onSetAnswerCrossedOut,
  onNextRound,
  onRequestEndMatch,
  onRequestRestart,
  onReturnToLobby,
}) => {
  const corr = roomState.correction;

  const rankedEntries = useMemo(
    () => computeCompetitionRanks(roomState.players),
    [roomState.players]
  );

  if (!corr) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center text-[#231f1a]">
        Cargando resultados de la ronda...
      </div>
    );
  }

  const isUnlimited = roomState.config.roundMode === 'UNLIMITED';
  const isFinalFixedRound =
    !isUnlimited && roomState.currentRound >= roomState.config.totalRounds;
  const advanceLabel = isFinalFixedRound
    ? 'VER CLASIFICACIÓN FINAL'
    : 'SIGUIENTE RONDA';

  const roundLabel = isUnlimited
    ? `Ronda ${corr.roundNumber} · Ilimitado`
    : `Ronda ${corr.roundNumber} de ${roomState.config.totalRounds}`;

  return (
    <div className="max-w-5xl mx-auto w-full px-3 sm:px-5 py-4 sm:py-6 pb-16 space-y-5 overflow-x-hidden">
      {/* Compact Round Header */}
      <section className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[5px_5px_0_rgba(45,38,30,0.85)] p-4 sm:p-5 flex items-start sm:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold text-[#6e604f] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{roundLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Paró: <strong className="text-[#b91c1c]">{corr.stoppedByName}</strong></span>
          </p>
          <h2 className="font-['Caveat',cursive] text-4xl sm:text-5xl font-bold text-[#1e1a15] leading-none">
            Resultados de la ronda
          </h2>
          <p className="text-xs sm:text-sm text-[#4a4238] pt-1">
            Tacha las respuestas no válidas con el botón de la derecha. Pulsa de nuevo para restaurarlas.
          </p>
          <p className="text-xs font-semibold text-[#5b5043] tabular-nums">
            <span className="text-[#15803d]">+10 única</span>
            <span aria-hidden="true"> · </span>
            <span className="text-[#b45309]">+5 repetida</span>
            <span aria-hidden="true"> · </span>
            <span className="text-[#7f1d1d]">0 tachada o vacía</span>
          </p>
        </div>

        <div className="alto-sticky-note px-4 sm:px-5 py-2 rounded-sm border border-[#d6b635] text-center shrink-0">
          <div className="text-[11px] font-bold text-[#615221]">Letra</div>
          <div className="font-['Caveat',cursive] text-4xl font-bold leading-none text-[#1e1a15]">
            {corr.letter}
          </div>
        </div>
      </section>

      {/* All 10 Categories in order — primary grouping strictly BY CATEGORY */}
      <section
        aria-label="Respuestas por categoría"
        className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4"
      >
        {roomState.categories.map((cat, idx) => (
          <article
            key={cat.id}
            className="alto-paper-sheet rounded-xl border-2 border-[#2d261e]/85 shadow-[3px_3px_0_rgba(45,38,30,0.7)] overflow-hidden"
          >
            {/* Category heading */}
            <header className="px-4 py-2.5 bg-[#f4ede0] border-b border-[#cbbda2] flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-xs font-bold text-[#b91c1c] shrink-0">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <h3 className="text-sm font-black tracking-wide uppercase text-[#1e1a15] leading-snug break-words min-w-0">
                {cat.label}
              </h3>
            </header>

            {/* Every player's answer for this category */}
            <ul className="divide-y divide-[#e7dcc6]">
              {roomState.players.map((p) => {
                const cell = corr.cells[cat.id]?.[p.id];
                const rawText = cell?.rawText?.trim() || '';
                const isBlank = !rawText || cell?.status === 'BLANK';
                const isCrossedOut = Boolean(cell?.isCrossedOut && !isBlank);
                const points = cell?.points ?? 0;
                const isDuplicate = !isBlank && !isCrossedOut && cell?.status === 'VALID_DUPLICATE';

                const scoreText = points > 0 ? `+${points}` : '0';
                const scoreColor =
                  isBlank || isCrossedOut
                    ? 'text-[#85796a]'
                    : isDuplicate
                    ? 'text-[#b45309]'
                    : 'text-[#15803d]';

                return (
                  <li
                    key={p.id}
                    className={`flex items-center justify-between gap-2 pl-4 pr-1.5 sm:pr-2.5 min-h-[48px] transition-colors ${
                      isCrossedOut ? 'bg-[#fee2e2]/45' : isBlank ? 'bg-[#f8f3e8]/60' : 'bg-[#fffdf7]/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 py-2 text-[15px] leading-snug break-words">
                      <span className="font-bold text-[#1e1a15]">{p.name}: </span>
                      {isBlank ? (
                        <span className="text-[#85796a] italic line-through decoration-[#a89c8a]">
                          Sin respuesta
                        </span>
                      ) : isCrossedOut ? (
                        <span className="text-[#7f1d1d]/85 line-through decoration-2 decoration-[#b91c1c] font-semibold">
                          {rawText}
                        </span>
                      ) : (
                        <span className="text-[#231f1a] font-medium">
                          {rawText}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                      <span
                        className={`font-mono tabular-nums text-xs sm:text-sm font-black w-8 text-right select-none ${scoreColor}`}
                        aria-label={`${points} puntos`}
                      >
                        {scoreText}
                      </span>

                      {isBlank ? (
                        // Keep alignment clean without rendering a useless button on blank rows
                        <span className="w-11 h-11 sm:w-9 sm:h-9 shrink-0" aria-hidden="true" />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onSetAnswerCrossedOut(cat.id, p.id, !isCrossedOut)
                          }
                          aria-label={
                            isCrossedOut
                              ? `Restaurar respuesta de ${p.name} en ${cat.label}`
                              : `Tachar respuesta de ${p.name} en ${cat.label}`
                          }
                          aria-pressed={isCrossedOut}
                          title={isCrossedOut ? 'Restaurar respuesta' : 'Tachar respuesta'}
                          className="w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] transition-colors active:scale-95"
                        >
                          <span
                            className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                              isCrossedOut
                                ? 'bg-[#dcfce7] border-[#15803d] text-[#15803d] hover:bg-[#bbf7d0]'
                                : 'bg-[#fffdf7] border-[#cbbda2] text-[#7f1d1d] hover:bg-[#fee2e2] hover:border-[#dc2626]'
                            }`}
                          >
                            {isCrossedOut ? (
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </section>

      {/* Live Provisional Leaderboard — ALWAYS at the bottom, AFTER all 10 categories */}
      <section
        aria-label="Clasificación provisional"
        className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[5px_5px_0_rgba(45,38,30,0.85)] overflow-hidden"
      >
        <header className="px-4 sm:px-5 py-3 bg-[#f4ede0] border-b-2 border-[#2d261e] flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#ca8a04] shrink-0" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-black tracking-wide text-[#1e1a15]">
            CLASIFICACIÓN PROVISIONAL
          </h3>
        </header>

        <ol className="divide-y divide-[#e7dcc6]">
          {rankedEntries.map(({ player, rank }) => {
            const roundPts = corr.roundTotals[player.id] ?? 0;
            const isLeader = rank === 1 && player.score > 0;
            return (
              <li
                key={player.id}
                className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-3 ${
                  isLeader ? 'bg-[#fef9c3]/70' : 'bg-[#fffdf7]/85'
                }`}
              >
                <div className="min-w-0 flex items-baseline gap-1.5 text-[15px] leading-snug">
                  <span className="font-mono tabular-nums font-black text-[#b91c1c] shrink-0">
                    {rank}.
                  </span>
                  <span className="font-bold text-[#1e1a15] truncate">
                    {player.name}
                  </span>
                  <span className="text-[#6e604f] shrink-0">—</span>
                  <span className="font-mono tabular-nums font-black text-[#1e1a15] whitespace-nowrap">
                    {player.score} {player.score === 1 ? 'punto' : 'puntos'}
                  </span>
                </div>

                <span className="font-mono tabular-nums text-xs font-semibold text-[#5b5043] whitespace-nowrap shrink-0">
                  {roundPts > 0 ? `+${roundPts} ronda` : '0 ronda'}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Round Progression Bar */}
      <section className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] p-4 shadow-[4px_4px_0_rgba(45,38,30,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {isHost ? (
          <>
            <div className="flex flex-wrap items-center gap-2 order-2 sm:order-1">
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[40px] px-3 rounded-lg border border-[#3b3328]/45 bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                Volver a la sala
              </button>
              <button
                type="button"
                onClick={onRequestRestart}
                className="min-h-[40px] px-3 rounded-lg border border-[#3b3328]/45 bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reiniciar
              </button>
              {isUnlimited && (
                <button
                  type="button"
                  onClick={onRequestEndMatch}
                  className="min-h-[40px] px-3.5 rounded-lg border-2 border-[#1e1a15] bg-[#f59e0b] hover:bg-[#d97706] text-[#1e1a15] font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  Terminar partida
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onNextRound}
              disabled={isAdvancing}
              className="order-1 sm:order-2 w-full sm:w-auto min-h-[48px] px-6 rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] disabled:bg-[#a8a29e] disabled:cursor-not-allowed text-white font-black text-sm tracking-wide cursor-pointer inline-flex items-center justify-center gap-2 shadow-[3px_3px_0_#1e1a15] active:translate-y-0.5 transition-transform whitespace-nowrap"
            >
              {isAdvancing ? 'Avanzando...' : advanceLabel}
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </>
        ) : (
          <p className="w-full text-center sm:text-left text-sm font-semibold text-[#5b5043]">
            Esperando a que el anfitrión pulse «{advanceLabel}».
          </p>
        )}
      </section>
    </div>
  );
};
