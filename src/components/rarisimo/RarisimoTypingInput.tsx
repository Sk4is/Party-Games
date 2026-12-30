import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Loader2 } from 'lucide-react';

interface TypingParticle {
  id: number;
  xPct: number;
  dx: string;
  dy: string;
  size: number;
  color: string;
  duration: number;
}

const PARTICLE_COLORS = ['#c084fc', '#38bdf8', '#f472b6', '#fde047', '#e879f9'];

interface RarisimoTypingInputProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  disabled?: boolean;
  validating?: boolean;
  pulseSuccess?: boolean;
  placeholder?: string;
}

export const RarisimoTypingInput: React.FC<RarisimoTypingInputProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
  validating = false,
  pulseSuccess = false,
  placeholder = 'Escribe tu respuesta rara...',
}) => {
  const [particles, setParticles] = useState<TypingParticle[]>([]);
  const prevLenRef = useRef(value.length);
  const nextIdRef = useRef(1);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  }, []);

  const spawnParticles = useCallback((charCount: number) => {
    if (reducedMotionRef.current) return;
    const count = Math.min(3, Math.max(2, Math.floor(Math.random() * 2) + 2));
    // Anchor gently across input width following approximate typing cursor position
    const anchorPct = Math.min(88, Math.max(10, 8 + charCount * 2.4));
    const nowBatch: TypingParticle[] = [];

    for (let i = 0; i < count; i++) {
      const id = nextIdRef.current++;
      const jitterX = (Math.random() - 0.5) * 14;
      const driftX = (Math.random() - 0.5) * 34;
      const driftY = -(32 + Math.random() * 34);
      const size = 4 + Math.random() * 5;
      const duration = 560 + Math.round(Math.random() * 300);
      const color = PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)];
      nowBatch.push({
        id,
        xPct: Math.max(6, Math.min(94, anchorPct + jitterX)),
        dx: `${Math.round(driftX)}px`,
        dy: `${Math.round(driftY)}px`,
        size,
        color,
        duration,
      });
    }

    setParticles((prev) => {
      const trimmed = prev.length > 16 ? prev.slice(prev.length - 16) : prev;
      return [...trimmed, ...nowBatch];
    });

    const ids = new Set(nowBatch.map((p) => p.id));
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 920);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    // Only emit particles when ADDING characters (never on delete/backspace!)
    if (nextVal.length > prevLenRef.current) {
      spawnParticles(nextVal.length);
    }
    prevLenRef.current = nextVal.length;
    onChange(nextVal);
  };

  useEffect(() => {
    prevLenRef.current = value.length;
  }, [value.length]);

  return (
    <form
      onSubmit={onSubmit}
      className={`relative flex items-center gap-2 sm:gap-2.5 ${
        pulseSuccess ? 'rarisimo-submit-pulse rounded-2xl' : ''
      }`}
    >
      {/* Magical upward-floating typing particle layer (above border, never blocks text!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 left-0 right-20 h-14 overflow-visible"
      >
        {particles.map((p) => (
          <span
            key={p.id}
            className="absolute bottom-2 rounded-full rarisimo-type-particle"
            style={
              {
                left: `${p.xPct}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 10px ${p.color}`,
                '--px': p.dx,
                '--py': p.dy,
                '--pd': `${p.duration}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <input
        type="text"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={80}
        disabled={disabled || validating}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className="flex-1 min-w-0 min-h-[50px] sm:min-h-[54px] px-4 rounded-2xl bg-[#0d0622]/90 border-2 border-violet-300/50 focus:border-fuchsia-400 focus:outline-none disabled:opacity-60 text-white placeholder:text-violet-200/45 text-base font-bold backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.45),0_0_20px_rgba(168,85,247,0.2)] transition"
      />

      <button
        type="submit"
        disabled={!value.trim() || disabled || validating}
        className="min-h-[50px] sm:min-h-[54px] px-4 sm:px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-sm sm:text-base flex items-center justify-center gap-1.5 shadow-[0_8px_28px_rgba(168,85,247,0.45)] transition cursor-pointer shrink-0"
      >
        {validating ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <>
            <Send className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Enviar</span>
          </>
        )}
      </button>
    </form>
  );
};
