import React, { useState } from 'react';
import { Check, Copy, Play, Users } from 'lucide-react';
import {
  ALTO_MAX_CUSTOM_ROUNDS,
  ALTO_MAX_PLAYERS,
  ALTO_MIN_CUSTOM_ROUNDS,
  ALTO_MIN_PLAYERS,
  type AltoConfig,
  type AltoRoomState,
} from '../../types/altoElLapiz';
import { ALTO_TOTAL_CATEGORIES } from '../../data/altoElLapiz/categories';
import { AltoBinderRings } from './AltoNotebookDecor';

const PRESET_ROUNDS = [3, 5, 10, 15, 20];

interface AltoElLapizLobbyViewProps {
  roomState: AltoRoomState;
  isHost: boolean;
  onUpdateConfig: (config: Partial<AltoConfig>) => void;
  onStartGame: () => void;
}

export const AltoElLapizLobbyView: React.FC<AltoElLapizLobbyViewProps> = ({
  roomState,
  isHost,
  onUpdateConfig,
  onStartGame,
}) => {
  const [copied, setCopied] = useState(false);
  const [customRounds, setCustomRounds] = useState<string>(String(roomState.config.totalRounds));

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore clipboard denial */ }
  };

  const applyCustomRounds = (raw: string) => {
    setCustomRounds(raw);
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n >= ALTO_MIN_CUSTOM_ROUNDS && n <= ALTO_MAX_CUSTOM_ROUNDS) {
      onUpdateConfig({ roundMode: 'FIXED', totalRounds: n });
    }
  };

  const isUnlimited = roomState.config.roundMode === 'UNLIMITED';

  return (
    <div className="max-w-4xl mx-auto w-full px-4 py-6">
      <div className="alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[8px_8px_0_rgba(45,38,30,0.85)] flex overflow-hidden">
        <AltoBinderRings count={9} />

        <div className="flex-1 p-5 sm:p-8 sm:border-l-2 sm:border-[#e57373]/70 space-y-6">
          {/* Room header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-dashed border-[#cbbda2]">
            <div>
              <p className="text-xs font-semibold text-[#7a6b58]">
                Mesa de juego · {roomState.players.length}/{ALTO_MAX_PLAYERS} jugadores · {ALTO_TOTAL_CATEGORIES} categorías disponibles
              </p>
              <h2 className="font-['Caveat',cursive] text-4xl sm:text-5xl font-bold text-[#1e1a15] leading-tight">
                Sala de espera
              </h2>
            </div>

            <div className="alto-sticky-note rounded-sm px-4 py-2.5 border border-[#e3c74d] flex items-center gap-3 self-start">
              <div>
                <div className="text-[11px] font-bold text-[#615221]">Código</div>
                <div className="font-mono tabular-nums text-2xl font-black tracking-[0.18em] text-[#1e1a15]">
                  {roomState.code}
                </div>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="min-w-[40px] min-h-[40px] rounded-md bg-[#fffdf7] hover:bg-[#f4ecdc] border border-[#2d261e]/40 flex items-center justify-center text-[#1e1a15] cursor-pointer"
                aria-label="Copiar código de sala"
              >
                {copied ? <Check className="w-4 h-4 text-[#15803d]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Players list */}
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#2d261e] mb-3">
                <Users className="w-4 h-4" />
                Jugadores en la mesa ({roomState.players.length})
              </div>
              <ul className="divide-y divide-[#e4dac6] border-2 border-[#cbbda2] rounded-lg bg-[#fffdf7] overflow-hidden">
                {roomState.players.map((p, idx) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center text-base border border-[#2d261e]/25 shrink-0"
                        style={{ backgroundColor: `${p.color}22` }}
                      >
                        {p.avatar}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1e1a15] truncate">
                          {idx + 1}. {p.name}
                        </div>
                        <div className="text-xs text-[#6e604f]">
                          {p.isHost ? 'Anfitrión' : 'Jugador'}
                          {!p.isConnected ? ' · Desconectado' : ''}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {roomState.players.length < ALTO_MIN_PLAYERS && (
                <p className="mt-2 text-xs font-semibold text-[#b45309]">
                  Comparte el código para que se una al menos 1 persona más.
                </p>
              )}
            </div>

            {/* Configuration */}
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#2d261e] mb-2">Número de rondas</h3>
                <p className="text-xs text-[#6e604f] mb-3">
                  No hay temporizador: la ronda termina cuando alguien pulsa ¡ALTO EL LÁPIZ!
                </p>

                {isHost ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      {PRESET_ROUNDS.map((n) => {
                        const active = !isUnlimited && roomState.config.totalRounds === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => {
                              setCustomRounds(String(n));
                              onUpdateConfig({ roundMode: 'FIXED', totalRounds: n });
                            }}
                            className={`min-h-[42px] rounded-lg border-2 font-mono tabular-nums font-bold text-sm cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#2563eb] border-[#1e1a15] text-white shadow-[2px_2px_0_#1e1a15]'
                                : 'bg-[#fffdf7] border-[#cbbda2] hover:border-[#3b3328] text-[#1e1a15]'
                            }`}
                          >
                            {n} rondas
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => onUpdateConfig({ roundMode: 'UNLIMITED' })}
                        className={`min-h-[42px] rounded-lg border-2 font-bold text-sm cursor-pointer transition-colors ${
                          isUnlimited
                            ? 'bg-[#f59e0b] border-[#1e1a15] text-[#1e1a15] shadow-[2px_2px_0_#1e1a15]'
                            : 'bg-[#fffdf7] border-[#cbbda2] hover:border-[#3b3328] text-[#1e1a15]'
                        }`}
                      >
                        Ilimitado
                      </button>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <label htmlFor="alto-custom-rounds" className="text-xs font-bold text-[#4a4238] whitespace-nowrap">
                        Personalizado:
                      </label>
                      <input
                        id="alto-custom-rounds"
                        type="number"
                        min={ALTO_MIN_CUSTOM_ROUNDS}
                        max={ALTO_MAX_CUSTOM_ROUNDS}
                        value={customRounds}
                        onChange={(e) => applyCustomRounds(e.target.value)}
                        className="w-24 min-h-[40px] px-3 rounded-lg bg-[#fffdf7] border-2 border-[#cbbda2] focus:border-[#2563eb] text-[#1e1a15] font-mono tabular-nums font-bold text-sm focus:outline-none"
                      />
                      <span className="text-xs text-[#6e604f]">(1–50)</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border-2 border-[#cbbda2] bg-[#fffdf7] px-4 py-3 text-sm font-bold text-[#1e1a15]">
                    {isUnlimited
                      ? 'Modo ilimitado (el anfitrión decide cuándo acabar)'
                      : `${roomState.config.totalRounds} rondas por partida`}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-[#cbbda2] text-xs text-[#5b5043] space-y-1">
                <p><strong>10 categorías al azar</strong> distintas por partida (de {ALTO_TOTAL_CATEGORIES} disponibles).</p>
                <p><strong>Letras excluidas:</strong> W, X y Ñ, además de letras difíciles con pocas respuestas comunes.</p>
                <p><strong>Puntuación:</strong> 10 pts única · 5 pts repetida · 0 pts inválida o en blanco.</p>
              </div>
            </div>
          </div>

          {/* Start Action */}
          <div className="pt-4 border-t border-dashed border-[#cbbda2]">
            {isHost ? (
              <button
                type="button"
                onClick={onStartGame}
                disabled={!roomState.canStart}
                className="w-full min-h-[54px] rounded-lg border-2 border-[#1e1a15] bg-[#16a34a] hover:bg-[#15803d] disabled:bg-[#a8a29e] disabled:cursor-not-allowed text-white font-bold text-lg flex items-center justify-center gap-2 shadow-[4px_4px_0_#1e1a15] active:translate-y-0.5 cursor-pointer transition-all"
              >
                <Play className="w-5 h-5 fill-current" />
                {roomState.canStart ? 'Empezar partida' : `Esperando jugadores (mín. ${ALTO_MIN_PLAYERS})`}
              </button>
            ) : (
              <div className="text-center py-3 rounded-lg bg-[#f4ede0] border border-[#cbbda2] text-sm font-bold text-[#4a4238]">
                Esperando a que el anfitrión comience la partida...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
