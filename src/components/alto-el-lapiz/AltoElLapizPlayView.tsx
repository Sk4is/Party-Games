import React, { useMemo, useRef } from 'react';
import { Check, Hand, Loader2 } from 'lucide-react';
import { ALTO_MAX_ANSWER_LENGTH, type AltoRoomState } from '../../types/altoElLapiz';
import { AltoBinderRings } from './AltoNotebookDecor';

interface AltoElLapizPlayViewProps {
  roomState: AltoRoomState;
  drafts: Record<string, string>;
  draftSyncState: 'IDLE' | 'SAVING' | 'SAVED';
  stopNotice: { name: string; roundNumber: number } | null;
  onChangeAnswer: (categoryId: string, value: string) => void;
  onPressStop: () => void;
}

export const AltoElLapizPlayView: React.FC<AltoElLapizPlayViewProps> = ({
  roomState,
  drafts,
  draftSyncState,
  stopNotice,
  onChangeAnswer,
  onPressStop,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isChecking = roomState.phase === 'CHECKING';

  const filledCount = useMemo(
    () =>
      roomState.categories.filter((c) => (drafts[c.id] || '').trim().length > 0).length,
    [drafts, roomState.categories]
  );

  const canStop = !isChecking && filledCount >= 1;
  const roundLabel =
    roomState.config.roundMode === 'UNLIMITED'
      ? `Ronda ${roomState.currentRound} · Ilimitado`
      : `Ronda ${roomState.currentRound} de ${roomState.config.totalRounds}`;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = inputRefs.current[idx + 1];
      if (next) {
        next.focus();
      } else {
        (e.currentTarget as HTMLInputElement).blur();
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full px-3 sm:px-4 py-4 sm:py-6 pb-12">
      {/* Compact sticky letter + round strip (no countdown timer!) */}
      <div className="sticky top-[56px] z-20 mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#fffdf7]/95 backdrop-blur-sm border-2 border-[#2d261e] shadow-[3px_3px_0_rgba(45,38,30,0.85)]">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#6e604f] truncate">{roundLabel}</div>
          <div className="text-xs text-[#4a4238] flex items-center gap-1.5 mt-0.5 tabular-nums">
            <span>{filledCount}/10 escritas</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#15803d] inline-flex items-center gap-1">
              {draftSyncState === 'SAVING' ? (
                'Guardando...'
              ) : draftSyncState === 'SAVED' ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Guardado
                </>
              ) : (
                'Autoguardado'
              )}
            </span>
          </div>
        </div>

        <div className="alto-sticky-note rounded-sm px-4 py-1 border border-[#d6b635] flex items-center gap-2 shrink-0 rotate-1">
          <span className="text-[11px] font-bold text-[#615221]">Letra</span>
          <span className="font-['Caveat',cursive] text-4xl font-bold leading-none text-[#1e1a15]">
            {roomState.currentLetter}
          </span>
        </div>
      </div>

      {/* Notebook Sheet */}
      <div className="relative alto-paper-sheet rounded-xl border-2 border-[#2d261e] shadow-[8px_8px_0_rgba(45,38,30,0.85)] flex overflow-hidden">
        <AltoBinderRings count={10} />

        <div className="flex-1 sm:border-l-2 sm:border-[#e57373]/70">
          <div className="divide-y divide-[#93c5fd]/55 alto-lined-paper">
            {roomState.categories.map((cat, idx) => {
              const value = drafts[cat.id] || '';
              const hasValue = value.trim().length > 0;
              return (
                <div
                  key={cat.id}
                  className="px-3.5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4"
                >
                  <label
                    htmlFor={`alto-input-${cat.id}`}
                    className="sm:w-52 shrink-0 flex items-baseline gap-2"
                  >
                    <span className="font-mono tabular-nums text-xs font-bold text-[#b91c1c]">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="text-sm font-bold text-[#1e1a15] leading-tight">
                      {cat.label}
                    </span>
                  </label>

                  <div className="flex-1 relative">
                    <input
                      ref={(el) => { inputRefs.current[idx] = el; }}
                      id={`alto-input-${cat.id}`}
                      type="text"
                      value={value}
                      disabled={isChecking}
                      maxLength={ALTO_MAX_ANSWER_LENGTH}
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={true}
                      enterKeyHint={idx < roomState.categories.length - 1 ? 'next' : 'done'}
                      placeholder={`${roomState.currentLetter || ''}... (${cat.hint})`}
                      onChange={(e) => onChangeAnswer(cat.id, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, idx)}
                      className={`w-full min-h-[44px] px-3.5 rounded-md bg-white/85 border text-[15px] font-semibold text-[#1e1a15] placeholder:text-[#9c8e7a] placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#2563eb] focus:border-[#2563eb] transition-colors ${
                        hasValue
                          ? 'border-[#16a34a]/70 bg-[#f0fdf4]/70'
                          : 'border-[#cbbda2]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Big tactile STOP button */}
          <div className="p-4 sm:p-6 bg-[#f7f0df] border-t-2 border-dashed border-[#cbbda2] space-y-3">
            <button
              type="button"
              onClick={onPressStop}
              disabled={!canStop}
              className="w-full min-h-[60px] rounded-xl border-2 border-[#1e1a15] bg-[#dc2626] hover:bg-[#b91c1c] disabled:bg-[#a8a29e] disabled:cursor-not-allowed text-white font-black text-xl tracking-wide flex items-center justify-center gap-3 shadow-[4px_4px_0_#1e1a15] active:translate-y-0.5 cursor-pointer transition-all"
            >
              {isChecking ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  Corrigiendo respuestas...
                </>
              ) : (
                <>
                  <Hand className="w-6 h-6" />
                  ¡ALTO EL LÁPIZ!
                </>
              )}
            </button>

            {!isChecking && filledCount === 0 && (
              <p className="text-center text-xs font-semibold text-[#6e604f]">
                Escribe al menos 1 respuesta para poder detener la ronda.
              </p>
            )}
          </div>
        </div>

        {/* Checking overlay locking inputs visibly */}
        {isChecking && (
          <div className="absolute inset-0 bg-[#fdfaf2]/82 backdrop-blur-[1px] flex flex-col items-center justify-center p-6 text-center z-30">
            <div className="alto-sticky-note px-6 py-5 rounded-sm border-2 border-[#2d261e] shadow-[5px_5px_0_#2d261e] max-w-sm">
              <div className="font-['Caveat',cursive] text-4xl font-bold text-[#b91c1c] mb-1">
                ¡Alto el lápiz!
              </div>
              <p className="text-sm font-bold text-[#231f1a] mb-3">
                {stopNotice?.name || roomState.stoppedByName || 'Un jugador'} ha detenido la ronda.
              </p>
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#5b5043]">
                <Loader2 className="w-4 h-4 animate-spin" />
                Revisando y detectando repetidas...
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
