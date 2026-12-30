import React from 'react';
import { LogOut, X } from 'lucide-react';

interface RarisimoExitConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  inActiveMatch?: boolean;
}

/**
 * Accessible exit confirmation dialog preventing accidental loss of room progress.
 */
export const RarisimoExitConfirmModal: React.FC<RarisimoExitConfirmModalProps> = ({
  isOpen,
  onCancel,
  onConfirm,
  inActiveMatch = false,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rarisimo-exit-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-violet-300/35 bg-[#120826] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="rarisimo-exit-title" className="text-lg font-extrabold text-white">
              {inActiveMatch ? '¿Salir de la partida?' : '¿Salir de la sala?'}
            </h2>
            <p className="text-sm text-violet-200/80 leading-relaxed">
              {inActiveMatch
                ? 'Perderás tu progreso actual en la Torre Imposible si abandonas ahora.'
                : 'Volverás al menú principal de FAM2PLAY.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-violet-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>
      </div>
    </div>
  );
};
