import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Flag,
  HelpCircle,
  MessageSquareWarning,
  RotateCcw,
  Table2,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type {
  AltoAnswerEvaluation,
  AltoChallenge,
  AltoRoomState,
} from '../../types/altoElLapiz';
import { AltoHandCheckmark, AltoHandCross } from './AltoNotebookDecor';

interface AltoElLapizCorrectionViewProps {
  roomState: AltoRoomState;
  playerId: string;
  isHost: boolean;
  onStartChallenge: (categoryId: string, targetPlayerId: string, reason?: string) => void;
  onCastVote: (challengeId: string, verdict: 'VALID' | 'INVALID') => void;
  onHostResolveCell: (categoryId: string, targetPlayerId: string, verdict: 'VALID' | 'INVALID') => void;
  onNextRound: () => void;
  onRequestEndMatch: () => void;
  onRequestRestart: () => void;
  onReturnToLobby: () => void;
}

function getCellStyles(status: AltoAnswerEvaluation['status']): {
  bg: string;
  border: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'VALID_UNIQUE':
      return {
        bg: 'bg-[#dcfce7]',
        border: 'border-[#86efac]',
        text: 'text-[#14532d]',
        label: 'Única',
      };
    case 'VALID_DUPLICATE':
      return {
        bg: 'bg-[#fef9c3]',
        border: 'border-[#fde047]',
        text: 'text-[#713f12]',
        label: 'Repetida',
      };
    case 'INVALID':
      return {
        bg: 'bg-[#fee2e2]',
        border: 'border-[#fca5a5]',
        text: 'text-[#7f1d1d]',
        label: 'Inválida',
      };
    case 'BLANK':
      return {
        bg: 'bg-[#fef2f2]/80',
        border: 'border-[#fecaca]',
        text: 'text-[#991b1b]',
        label: 'Vacía',
      };
    case 'NEEDS_REVIEW':
    default:
      return {
        bg: 'bg-[#f1f5f9]',
        border: 'border-[#cbd5e1]',
        text: 'text-[#334155]',
        label: 'Por revisar',
      };
  }
}

export const AltoElLapizCorrectionView: React.FC<AltoElLapizCorrectionViewProps> = ({
  roomState,
  playerId,
  isHost,
  onStartChallenge,
  onCastVote,
  onHostResolveCell,
  onNextRound,
  onRequestEndMatch,
  onRequestRestart,
  onReturnToLobby,
}) => {
  const corr = roomState.correction;
  const [mobileView, setMobileView] = useState<'BY_PLAYER' | 'TABLE'>('BY_PLAYER');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    () => roomState.players.find((p) => p.id === playerId)?.id || roomState.players[0]?.id || ''
  );

  const rankedPlayers = useMemo(
    () => [...roomState.players].sort((a, b) => b.score - a.score),
    [roomState.players]
  );

  if (!corr) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center text-[#231f1a]">
        Cargando tabla de corrección...
      </div>
    );
  }

  const activeChallengesByKey = new Map<string, AltoChallenge>();
  for (const ch of corr.activeChallenges) {
    activeChallengesByKey.set(`${ch.categoryId}::${ch.targetPlayerId}`, ch);
  }

  const isUnlimited = roomState.config.roundMode === 'UNLIMITED';
  const isFinalFixedRound =
    !isUnlimited && roomState.currentRound >= roomState.config.totalRounds;
  const canAdvance = isHost && corr.openChallengesCount === 0;

  const activeMobilePlayer =
    roomState.players.find((p) => p.id === selectedPlayerId) || roomState.players[0];

  const winnerNames = corr.roundWinnerIds
    .map((id) => roomState.players.find((p) => p.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const renderCellContent = (
    catId: string,
    targetPid: string,
    cell: AltoAnswerEvaluation
  ) => {
    const st = getCellStyles(cell.status);
    const openChallenge = activeChallengesByKey.get(`${catId}::${targetPid}`);
    const canChallenge =
      cell.rawText.trim().length > 0 && !openChallenge;

    return (
      <div className={`rounded-md border p-2.5 h-full flex flex-col justify-between gap-1.5 ${st.bg} ${st.border}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={`text-sm font-bold leading-tight break-words ${st.text} ${cell.status === 'INVALID' ? 'line-through decoration-2 decoration-[#b91c1c]' : ''}`}>
              {cell.rawText.trim() ? cell.rawText : '—'}
            </div>
            <div className="flex items-center gap-1 mt-0.5 text-[11px] font-semibold text-[#475569]">
              {(cell.status === 'VALID_UNIQUE' || cell.status === 'VALID_DUPLICATE') && (
                <AltoHandCheckmark className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
              )}
              {(cell.status === 'INVALID' || cell.status === 'BLANK') && (
                <AltoHandCross className="w-3.5 h-3.5 text-[#b91c1c] shrink-0" />
              )}
              {cell.status === 'NEEDS_REVIEW' && (
                <HelpCircle className="w-3.5 h-3.5 text-[#475569] shrink-0" />
              )}
              <span>{st.label}</span>
            </div>
          </div>

          <span className={`font-mono tabular-nums text-xs font-black shrink-0 ${st.text}`}>
            {cell.points > 0 ? `+${cell.points}` : '0'}
          </span>
        </div>

        {/* Reason hint only when useful */}
        {cell.reason && cell.status !== 'BLANK' && (
          <div className="text-[11px] leading-tight text-[#4b5563]">
            {cell.reason}
          </div>
        )}

        {/* Controls: Challenge / Host Quick Resolve */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {openChallenge && (
            <span className="text-[11px] font-bold text-[#9a3412]">
              Votación abierta
            </span>
          )}

          {canChallenge && (
            <button
              type="button"
              onClick={() => onStartChallenge(catId, targetPid)}
              className="min-h-[28px] px-2 rounded bg-white/85 hover:bg-white border border-[#2d261e]/30 text-[11px] font-bold text-[#231f1a] cursor-pointer inline-flex items-center gap-1 transition-colors"
            >
              <MessageSquareWarning className="w-3 h-3" />
              {cell.status === 'NEEDS_REVIEW' ? 'Votar' : 'Impugnar'}
            </button>
          )}

          {isHost && cell.status === 'NEEDS_REVIEW' && (
            <>
              <button
                type="button"
                onClick={() => onHostResolveCell(catId, targetPid, 'VALID')}
                className="min-h-[28px] px-2 rounded bg-[#16a34a] hover:bg-[#15803d] text-white text-[11px] font-bold cursor-pointer"
                aria-label="Aprobar respuesta"
              >
                Válida
              </button>
              <button
                type="button"
                onClick={() => onHostResolveCell(catId, targetPid, 'INVALID')}
                className="min-h-[28px] px-2 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white text-[11px] font-bold cursor-pointer"
                aria-label="Invalidar respuesta"
              >
                Inválida
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-3 sm:px-5 py-4 sm:py-6 pb-16 space-y-5">
      {/* Round Stop Banner + Letter + Winner */}
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[6px_6px_0_rgba(45,38,30,0.85)] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#6e604f] mb-1">
            Ronda {corr.roundNumber}
            {!isUnlimited ? ` de ${roomState.config.totalRounds}` : ' · Modo ilimitado'}
            {' · '}
            Paró la ronda: <strong className="text-[#b91c1c]">{corr.stoppedByName}</strong>
          </p>
          <h2 className="font-['Caveat',cursive] text-4xl sm:text-5xl font-bold text-[#1e1a15] leading-none">
            Corrección en grupo
          </h2>
          {winnerNames && (
            <p className="mt-2 text-sm font-bold text-[#15803d] flex items-center gap-1.5">
              <Trophy className="w-4 h-4 shrink-0" />
              Ganador de la ronda: {winnerNames}
            </p>
          )}
          {corr.checkingTimedOut && (
            <p className="mt-1 text-xs font-semibold text-[#9a3412]">
              Algunas respuestas quedaron «Por revisar» para no retrasar la corrección.
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="alto-sticky-note px-5 py-2 rounded-sm border border-[#d6b635] text-center rotate-1">
            <div className="text-[11px] font-bold text-[#615221]">Letra</div>
            <div className="font-['Caveat',cursive] text-4xl font-bold leading-none text-[#1e1a15]">
              {corr.letter}
            </div>
          </div>

          <div className="text-xs font-semibold text-[#4a4238] space-y-1 hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#dcfce7] border border-[#86efac]" />
              Única (+10)
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#fef9c3] border border-[#fde047]" />
              Repetida (+5)
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#fee2e2] border border-[#fca5a5]" />
              Inválida / Vacía (0)
            </div>
          </div>
        </div>
      </div>

      {/* Active Challenges Voting Panel */}
      {corr.activeChallenges.length > 0 && (
        <div className="space-y-3">
          {corr.activeChallenges.map((ch) => {
            const isAuthor = playerId === ch.targetPlayerId;
            const myVote = ch.votes[playerId];
            const isEligible = ch.eligibleVoterIds.includes(playerId);
            const validCount = Object.values(ch.votes).filter((v) => v === 'VALID').length;
            const invalidCount = Object.values(ch.votes).filter((v) => v === 'INVALID').length;

            return (
              <div
                key={ch.id}
                className="alto-sticky-note rounded-lg border-2 border-[#2d261e] p-4 shadow-[4px_4px_0_#2d261e] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="text-[#1e1a15]">
                  <div className="text-xs font-bold text-[#7c2d12]">
                    Votación en curso · {ch.categoryLabel} · de {ch.targetPlayerName}
                  </div>
                  <div className="text-lg font-black mt-0.5">
                    «{ch.answerText}»
                  </div>
                  <div className="text-xs text-[#4a4238] mt-1 tabular-nums">
                    Votos: {validCount} válida · {invalidCount} inválida ({validCount + invalidCount}/{ch.eligibleVoterIds.length})
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isAuthor ? (
                    <span className="text-xs font-bold text-[#7c2d12] bg-white/70 px-3 py-2 rounded-lg border border-[#2d261e]/20">
                      Es tu respuesta (no votas)
                    </span>
                  ) : myVote ? (
                    <span className="text-xs font-bold text-[#15803d] bg-white/80 px-3 py-2 rounded-lg border border-[#16a34a]/40">
                      Has votado: {myVote === 'VALID' ? 'Válida' : 'Inválida'}
                    </span>
                  ) : isEligible ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onCastVote(ch.id, 'VALID')}
                        className="min-h-[42px] px-4 rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0_#1e1a15]"
                      >
                        <ThumbsUp className="w-4 h-4" />
                        Válida
                      </button>
                      <button
                        type="button"
                        onClick={() => onCastVote(ch.id, 'INVALID')}
                        className="min-h-[42px] px-4 rounded-lg border-2 border-[#1e1a15] bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0_#1e1a15]"
                      >
                        <ThumbsDown className="w-4 h-4" />
                        Inválida
                      </button>
                    </>
                  ) : null}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => onHostResolveCell(ch.categoryId, ch.targetPlayerId, 'INVALID')}
                      className="min-h-[42px] px-3 rounded-lg bg-[#fffdf7] border border-[#2d261e]/40 text-xs font-bold text-[#231f1a] cursor-pointer"
                    >
                      Anular (anfitrión)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile view mode switcher */}
      <div className="flex sm:hidden items-center gap-2 p-1 rounded-lg bg-[#ece3d1] border border-[#cbbda2]">
        <button
          type="button"
          onClick={() => setMobileView('BY_PLAYER')}
          className={`flex-1 min-h-[40px] rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileView === 'BY_PLAYER'
              ? 'bg-[#fffdf7] text-[#1e1a15] shadow-sm border border-[#2d261e]/25'
              : 'text-[#5b5043]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Por jugador
        </button>
        <button
          type="button"
          onClick={() => setMobileView('TABLE')}
          className={`flex-1 min-h-[40px] rounded-md text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileView === 'TABLE'
              ? 'bg-[#fffdf7] text-[#1e1a15] shadow-sm border border-[#2d261e]/25'
              : 'text-[#5b5043]'
          }`}
        >
          <Table2 className="w-4 h-4" />
          Tabla completa
        </button>
      </div>

      {/* Mobile Player-by-Player Review */}
      {mobileView === 'BY_PLAYER' && activeMobilePlayer && (
        <div className="sm:hidden alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[5px_5px_0_rgba(45,38,30,0.85)] overflow-hidden">
          <div className="flex gap-1.5 overflow-x-auto p-2.5 bg-[#f4ede0] border-b border-[#cbbda2] no-scrollbar">
            {roomState.players.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlayerId(p.id)}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                  p.id === activeMobilePlayer.id
                    ? 'bg-[#2563eb] text-white border-[#1e1a15]'
                    : 'bg-[#fffdf7] text-[#1e1a15] border-[#cbbda2]'
                }`}
              >
                {p.avatar} {p.name} ({corr.roundTotals[p.id] ?? 0})
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#e4dac6] p-3 space-y-2">
            {roomState.categories.map((cat, idx) => {
              const cell = corr.cells[cat.id]?.[activeMobilePlayer.id];
              if (!cell) return null;
              return (
                <div key={cat.id} className="pt-2 first:pt-0 space-y-1">
                  <div className="text-xs font-bold text-[#4a4238]">
                    <span className="font-mono text-[#b91c1c] mr-1.5">{idx + 1}.</span>
                    {cat.label}
                  </div>
                  {renderCellContent(cat.id, activeMobilePlayer.id, cell)}
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-[#f7f0df] border-t-2 border-dashed border-[#cbbda2] flex items-center justify-between text-sm font-bold text-[#1e1a15] tabular-nums">
            <span>Total ronda ({activeMobilePlayer.name})</span>
            <span className="font-mono text-lg text-[#15803d]">
              +{corr.roundTotals[activeMobilePlayer.id] ?? 0} pts
            </span>
          </div>
        </div>
      )}

      {/* Desktop Full Table (and Mobile when Table mode selected) */}
      <div
        className={`alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[6px_6px_0_rgba(45,38,30,0.85)] overflow-x-auto ${
          mobileView === 'BY_PLAYER' ? 'hidden sm:block' : 'block'
        }`}
      >
        <table className="w-full border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-[#f4ede0] border-b-2 border-[#2d261e]">
              <th className="sticky left-0 z-10 bg-[#f4ede0] text-left px-3 py-3 text-xs font-black text-[#1e1a15] border-r-2 border-[#e57373]/70 w-44 min-w-[160px]">
                Categoría
              </th>
              {roomState.players.map((p) => {
                const isWinner = corr.roundWinnerIds.includes(p.id);
                return (
                  <th
                    key={p.id}
                    className="px-2.5 py-3 text-left text-xs font-black text-[#1e1a15] border-r border-[#dfd3bc] last:border-r-0 min-w-[150px]"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span>{p.avatar}</span>
                      <span className="truncate">{p.name}</span>
                      {isWinner && <Trophy className="w-3.5 h-3.5 text-[#ca8a04] shrink-0" />}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] font-bold text-[#6e604f] mt-0.5">
                      Total: {p.score} pts
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#93c5fd]/45">
            {roomState.categories.map((cat, idx) => (
              <tr key={cat.id} className="align-stretch">
                <td className="sticky left-0 z-10 bg-[#fffdf7] px-3 py-2.5 border-r-2 border-[#e57373]/70 align-top">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#b91c1c]">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="text-xs font-bold text-[#1e1a15] leading-snug">
                      {cat.label}
                    </span>
                  </div>
                </td>
                {roomState.players.map((p) => {
                  const cell = corr.cells[cat.id]?.[p.id];
                  return (
                    <td
                      key={p.id}
                      className="p-1.5 border-r border-[#e9dec9] last:border-r-0 align-top"
                    >
                      {cell ? renderCellContent(cat.id, p.id, cell) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr className="bg-[#f7f0df] border-t-2 border-[#2d261e]">
              <td className="sticky left-0 z-10 bg-[#f7f0df] px-3 py-3 text-xs font-black text-[#1e1a15] border-r-2 border-[#e57373]/70">
                Puntos de la ronda
              </td>
              {roomState.players.map((p) => (
                <td
                  key={p.id}
                  className="px-3 py-3 font-mono tabular-nums text-base font-black text-[#15803d] border-r border-[#dfd3bc] last:border-r-0"
                >
                  +{corr.roundTotals[p.id] ?? 0} pts
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Overall Leaderboard Strip */}
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] p-4 shadow-[4px_4px_0_rgba(45,38,30,0.85)]">
        <div className="text-sm font-bold text-[#2d261e] mb-3">Clasificación general</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {rankedPlayers.map((p, idx) => (
            <div
              key={p.id}
              className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                idx === 0
                  ? 'bg-[#fef9c3] border-[#eab308]'
                  : 'bg-[#fffdf7] border-[#cbbda2]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#1e1a15] truncate">
                  {idx + 1}. {p.name}
                </div>
                <div className="text-[11px] text-[#6e604f] tabular-nums">
                  +{corr.roundTotals[p.id] ?? 0} ronda
                </div>
              </div>
              <div className="font-mono tabular-nums text-sm font-black text-[#1e1a15] shrink-0">
                {p.score}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Host Controls Bar */}
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] p-4 shadow-[4px_4px_0_rgba(45,38,30,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs font-semibold text-[#5b5043]">
          {corr.openChallengesCount > 0 ? (
            <span className="text-[#b91c1c] font-bold">
              Hay {corr.openChallengesCount} votación(es) abierta(s). Ciérralas antes de avanzar.
            </span>
          ) : corr.pendingReviewCount > 0 ? (
            <span>
              Hay {corr.pendingReviewCount} respuesta(s) por revisar. El anfitrión puede aprobarlas o continuar.
            </span>
          ) : isHost ? (
            'Todo listo para continuar con la siguiente letra.'
          ) : (
            'Esperando a que el anfitrión pase a la siguiente ronda...'
          )}
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onReturnToLobby}
              className="min-h-[42px] px-3.5 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-xs cursor-pointer"
            >
              Volver a la sala
            </button>
            <button
              type="button"
              onClick={onRequestRestart}
              className="min-h-[42px] px-3.5 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>
            {isUnlimited && (
              <button
                type="button"
                onClick={onRequestEndMatch}
                className="min-h-[42px] px-4 rounded-lg border-2 border-[#1e1a15] bg-[#f59e0b] hover:bg-[#d97706] text-[#1e1a15] font-bold text-sm cursor-pointer inline-flex items-center gap-1.5 shadow-[2px_2px_0_#1e1a15]"
              >
                <Flag className="w-4 h-4" />
                Terminar partida
              </button>
            )}
            <button
              type="button"
              onClick={onNextRound}
              disabled={!canAdvance}
              className="min-h-[44px] px-5 rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] disabled:bg-[#a8a29e] disabled:cursor-not-allowed text-white font-bold text-sm cursor-pointer inline-flex items-center gap-1.5 shadow-[3px_3px_0_#1e1a15]"
            >
              {isFinalFixedRound ? 'Ver podio final' : 'Siguiente ronda'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
