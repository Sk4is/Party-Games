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
  accentColor?: string;
  compact?: boolean;
}

export const RarisimoTypingInput: React.FC<RarisimoTypingInputProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
  validating = false,
  pulseSuccess = false,
  placeholder = 'Escribe tu respuesta rara...',
  accentColor,
  compact = false,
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
    const palette = accentColor ? [accentColor, ...PARTICLE_COLORS] : PARTICLE_COLORS;
    const count = Math.min(3, Math.max(2, Math.floor(Math.random() * 2) + 2));
    const anchorPct = Math.min(88, Math.max(10, 8 + charCount * 2.4));
    const nowBatch: TypingParticle[] = [];

    for (let i = 0; i < count; i++) {
      const id = nextIdRef.current++;
      const jitterX = (Math.random() - 0.5) * 14;
      const driftX = (Math.random() - 0.5) * 34;
      const driftY = -(32 + Math.random() * 34);
      const size = 4 + Math.random() * 5;
      const duration = 560 + Math.round(Math.random() * 300);
      const color = palette[Math.floor(Math.random() * palette.length)];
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
  }, [accentColor]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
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
      className={`relative flex items-center gap-1.5 sm:gap-2.5 w-full max-w-full ${
        pulseSuccess ? 'rarisimo-submit-pulse rounded-2xl' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 left-0 right-16 h-14 overflow-x-clip overflow-y-visible"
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
        inputMode="text"
        enterKeyHint="send"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="sentences"
        spellCheck={false}
        maxLength={80}
        disabled={disabled || validating}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className={`flex-1 min-w-0 px-3.5 sm:px-4 rounded-2xl bg-[#07091f]/95 border-2 border-indigo-300/45 focus:border-cyan-300 focus:outline-none disabled:opacity-60 text-white placeholder:text-violet-200/50 text-base font-bold sm:backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.45),0_0_20px_rgba(99,102,241,0.2)] transition ${
          compact ? 'min-h-[46px] sm:min-h-[54px]' : 'min-h-[48px] sm:min-h-[54px]'
        }`}
      />

      <button
        type="submit"
        disabled={!value.trim() || disabled || validating}
        aria-label="Enviar respuesta"
        className={`px-3 sm:px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-45 text-white font-black text-[13px] sm:text-base flex items-center justify-center gap-1.5 shadow-[0_8px_28px_rgba(99,102,241,0.45)] transition cursor-pointer shrink-0 ${
          compact ? 'min-h-[46px] sm:min-h-[54px]' : 'min-h-[48px] sm:min-h-[54px]'
        }`}
      >
        {validating ? (
          <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
        ) : (
          <>
            <Send className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>Enviar</span>
          </>
        )}
      </button>
    </form>
  );
};
