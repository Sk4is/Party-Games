import React from 'react';

export const AltoBinderRings: React.FC<{ count?: number }> = ({ count = 9 }) => (
  <div
    aria-hidden="true"
    className="hidden sm:flex flex-col justify-between py-6 px-2 shrink-0 select-none pointer-events-none"
  >
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="relative flex items-center">
        <span className="w-4 h-4 rounded-full bg-[#e4dccb] border-2 border-[#a89b84] shadow-[inset_0_2px_4px_rgba(60,45,25,0.45)]" />
        <span className="w-3 h-1.5 -ml-1 rounded-full bg-gradient-to-b from-[#94a3b8] via-[#475569] to-[#1e293b]" />
      </div>
    ))}
  </div>
);

export const AltoHandCheckmark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`animate-alto-draw ${className}`}
    aria-hidden="true"
  >
    <path d="M4 13.5l5 5 11-12" />
  </svg>
);

export const AltoHandCross: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`animate-alto-draw ${className}`}
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6l-12 12" />
  </svg>
);

export const AltoPencilDoodle: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M44 8l12 12-30 30-14 4 4-14L44 8z"
      fill="#fbbf24"
      stroke="#2d261e"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M38 14l12 12" stroke="#2d261e" strokeWidth="3" strokeLinecap="round" />
    <path d="M16 40l8 8" stroke="#2d261e" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M12 54l6-2-4-4-2 6z" fill="#2d261e" />
    <path
      d="M47 5l9 9-4 4-9-9 4-4z"
      fill="#f472b6"
      stroke="#2d261e"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  </svg>
);

interface AltoConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const AltoConfirmModal: React.FC<AltoConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alto-confirm-title"
    >
      <div className="w-full max-w-md alto-paper-sheet rounded-xl border-2 border-[#2d261e] p-6 text-[#231f1a] shadow-[6px_6px_0_rgba(45,38,30,0.9)]">
        <h3
          id="alto-confirm-title"
          className="font-['Caveat',cursive] text-3xl font-bold leading-tight text-[#1e1a15] mb-2"
        >
          {title}
        </h3>
        <p className="text-sm text-[#4a4238] leading-relaxed mb-6">{description}</p>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 rounded-lg border-2 border-[#3b3328] bg-[#fffdf7] hover:bg-[#f4ecdc] text-[#231f1a] font-bold text-sm cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] px-5 rounded-lg border-2 border-[#231f1a] font-bold text-sm cursor-pointer shadow-[2px_2px_0_#231f1a] active:translate-y-0.5 transition-all ${
              danger
                ? 'bg-[#dc2626] hover:bg-[#b91c1c] text-white'
                : 'bg-[#f59e0b] hover:bg-[#d97706] text-[#1e1a15]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
