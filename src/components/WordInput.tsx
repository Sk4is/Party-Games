import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Send,
  History,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Keyboard,
} from 'lucide-react';
import { UsedWord } from '../types';

interface WordInputProps {
  onWordSubmit: (word: string) => void;
  disabled: boolean;
  isValidating: boolean;
  activePlayerName: string;
  requiredSequence: string;
  feedback: {
    type: 'success' | 'error' | null;
    message: string;
    canonicalWord?: string;
  };
  usedWords: UsedWord[];
  currentTypingWord: string;
  onTypingChange: (word: string) => void;
  /** Unique identifier for the current turn so focus runs once per turn transition */
  turnKey?: string | number;
  /** True when the mobile virtual keyboard is open or screen height is constrained */
  isKeyboardOpen?: boolean;
  /** Notifies parent when the input itself gains or loses DOM focus */
  onInputFocusChange?: (focused: boolean) => void;
}

export const WordInput: React.FC<WordInputProps> = ({
  onWordSubmit,
  disabled,
  isValidating,
  requiredSequence,
  feedback,
  usedWords,
  currentTypingWord,
  onTypingChange,
  turnKey,
  isKeyboardOpen = false,
  onInputFocusChange,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [showTapFallback, setShowTapFallback] = useState(false);
  const submittingLockRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFocusedTurnRef = useRef<string | number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  const focusInputSafely = useCallback(() => {
    const el = inputRef.current;
    if (!el || el.disabled) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }, []);

  // Turn transition focus / blur lifecycle (no focus loops, no page scroll jumps)
  useEffect(() => {
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    if (disabled) {
      lastFocusedTurnRef.current = null;
      setShowTapFallback(false);
      if (inputRef.current && document.activeElement === inputRef.current) {
        inputRef.current.blur();
      }
      return;
    }

    if (isValidating || isSubmitting) return;

    const currentKey = turnKey ?? '__active__';
    if (lastFocusedTurnRef.current !== currentKey) {
      lastFocusedTurnRef.current = currentKey;
      // Attempt immediate programmatic focus (works on Android Chrome / desktop when allowed)
      focusInputSafely();

      // If mobile browser blocked programmatic focus/keyboard opening, expose a clear 1-tap fallback
      fallbackTimerRef.current = window.setTimeout(() => {
        const el = inputRef.current;
        if (!el || el.disabled) return;
        const focused = document.activeElement === el;
        if (!focused) {
          setShowTapFallback(true);
        } else {
          setShowTapFallback(false);
        }
      }, 140);
    }

    return () => {
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [disabled, isValidating, isSubmitting, turnKey, focusInputSafely]);

  // Also show 1-tap button on mobile/touch if player is active, keyboard is closed, and input isn't focused
  const isTouchLike =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
  const shouldShowTapButton =
    !disabled && !isValidating && !isSubmitting && isTouchLike && !isKeyboardOpen && (showTapFallback || !isInputFocused);

  // Unlock submission when validation state finishes or feedback changes
  useEffect(() => {
    if (!isValidating) {
      setIsSubmitting(false);
      submittingLockRef.current = false;
    }
  }, [isValidating, feedback]);

  // Collapse history drawer automatically when mobile keyboard opens so letters stay visible
  useEffect(() => {
    if (isKeyboardOpen && showHistory) {
      setShowHistory(false);
    }
  }, [isKeyboardOpen, showHistory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isValidating || isSubmitting || submittingLockRef.current) return;

    const trimmed = currentTypingWord.trim();
    if (!trimmed) return;

    submittingLockRef.current = true;
    setIsSubmitting(true);
    onWordSubmit(trimmed);
  };

  const handleTapToType = () => {
    setShowTapFallback(false);
    focusInputSafely();
    // Ensure cursor is ready at end of existing text if retrying after error
    const el = inputRef.current;
    if (el) {
      try {
        const len = el.value.length;
        el.setSelectionRange(len, len);
      } catch {
        // ignore selection errors
      }
    }
  };

  return (
    <div
      className={`relative z-30 w-full max-w-2xl lg:max-w-[700px] xl:max-w-[760px] mx-auto flex flex-col items-center ${
        isKeyboardOpen ? 'px-2.5 sm:px-4' : 'px-3 sm:px-4'
      }`}
    >
      {/* 
        DEDICATED FIXED VALIDATION MESSAGE AREA IMMEDIATELY ABOVE THE INPUT
        Maintains fixed height so messages NEVER push the input or surrounding UI around.
      */}
      <div
        className={`w-full flex items-center justify-center pointer-events-none ${
          isKeyboardOpen
            ? 'h-8 min-h-[32px] mb-1.5'
            : 'h-9 min-h-[36px] md:h-11 md:min-h-[44px] mb-1.5 md:mb-2.5'
        }`}
      >
        <AnimatePresence mode="wait">
          {isValidating ? (
            <motion.div
              key="validating"
              initial={{ opacity: 0, y: 4, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="px-3.5 py-1 rounded-full text-xs sm:text-sm font-black shadow-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-2"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-amber-400" />
              <span>Comprobando...</span>
            </motion.div>
          ) : feedback.type ? (
            <motion.div
              key={feedback.type + feedback.message}
              initial={{ opacity: 0, y: 5, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.16 }}
              className={`px-4 py-1 rounded-2xl text-xs sm:text-sm font-black shadow-xl flex items-center gap-2 max-w-full truncate ${
                feedback.type === 'success'
                  ? 'bg-emerald-500 text-slate-950 border border-emerald-300'
                  : 'bg-rose-600 text-white border-2 border-rose-400'
              }`}
            >
              {feedback.type === 'success' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">✓ {feedback.canonicalWord?.toUpperCase() || 'VÁLIDA'}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{feedback.message}</span>
                </>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* One-tap fallback when mobile browsers block automatic software keyboard opening */}
      {shouldShowTapButton && (
        <button
          id="tap-to-type-button"
          type="button"
          onClick={handleTapToType}
          className="md:hidden w-full min-h-[50px] mb-2.5 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-black text-base tracking-wide shadow-lg shadow-amber-500/35 flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Keyboard className="w-5 h-5 shrink-0" />
          <span>Escribir respuesta</span>
        </button>
      )}

      {/* Main Input Form — horizontal compact row while mobile keyboard is open so letters + input + send stay visible */}
      <form
        onSubmit={handleSubmit}
        className={`w-full flex items-center justify-center ${
          isKeyboardOpen
            ? 'flex-row gap-2'
            : 'flex-col sm:flex-row gap-2.5 sm:gap-3 md:gap-3.5 xl:gap-4'
        }`}
      >
        <input
          id="word-input-field"
          ref={inputRef}
          type="text"
          inputMode="text"
          enterKeyHint="send"
          disabled={disabled || isValidating || isSubmitting}
          value={currentTypingWord}
          onChange={(e) => onTypingChange(e.target.value)}
          onFocus={() => {
            setIsInputFocused(true);
            setShowTapFallback(false);
            onInputFocusChange?.(true);
          }}
          onBlur={() => {
            setIsInputFocused(false);
            onInputFocusChange?.(false);
          }}
          placeholder={
            disabled
              ? 'Esperando...'
              : isValidating || isSubmitting
              ? 'Comprobando...'
              : isKeyboardOpen
              ? `Con «${requiredSequence}»...`
              : `Escribe una palabra con «${requiredSequence}»...`
          }
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck="false"
          className={`min-w-0 rounded-2xl bg-slate-900/95 border-2 font-bold text-slate-100 placeholder:text-slate-500 shadow-2xl focus:outline-none transition-colors disabled:opacity-50 disabled:bg-slate-950 ${
            isKeyboardOpen
              ? 'flex-1 h-12 px-4 text-base text-left border-amber-400 ring-2 ring-amber-400/25'
              : 'w-full sm:flex-1 h-13 sm:h-14 md:h-[58px] lg:h-[62px] xl:h-16 px-5 sm:px-6 md:px-7 xl:px-8 text-base sm:text-lg md:text-lg lg:text-xl text-center sm:text-left border-amber-400/70 focus:border-amber-300 focus:ring-4 focus:ring-amber-500/20'
          }`}
        />

        <button
          id="submit-word-button"
          type="submit"
          disabled={disabled || isValidating || isSubmitting || !currentTypingWord.trim()}
          aria-label="Enviar palabra"
          className={`rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-black tracking-wider shadow-xl shadow-amber-500/25 active:scale-95 transition-all inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 ${
            isKeyboardOpen
              ? 'h-12 px-4 text-sm min-w-[84px]'
              : 'w-full sm:w-auto h-13 sm:h-14 md:h-[58px] lg:h-[62px] xl:h-16 px-8 md:px-9 xl:px-10 text-base md:text-base lg:text-lg'
          }`}
        >
          <span>ENVIAR</span>
          <Send className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
        </button>
      </form>

      {/* Collapsible Secondary History Panel (temporarily hidden when mobile keyboard is open) */}
      {!isKeyboardOpen && (
      <div className="mt-3.5 md:mt-5 xl:mt-6 flex flex-col items-center w-full">
        <button
          id="toggle-word-history-button"
          type="button"
          onClick={() => setShowHistory(!showHistory)}
          className="inline-flex items-center gap-2 px-4 py-1.5 md:px-5 md:py-2 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-400 hover:text-slate-200 text-xs lg:text-[13px] font-bold transition-all cursor-pointer shadow-md"
        >
          <History className="w-3.5 h-3.5 md:w-4 md:h-4 text-amber-400" />
          <span>Palabras usadas ({usedWords.length})</span>
          {showHistory ? (
            <ChevronUp className="w-3.5 h-3.5 md:w-4 md:h-4" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 md:w-4 md:h-4" />
          )}
        </button>

        {/* Used Words Drawer */}
        <AnimatePresence>
          {showHistory && (
            <motion.div
              id="used-words-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-xl mt-3 p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800 shadow-2xl backdrop-blur-md overflow-hidden"
            >
              {usedWords.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-1.5">
                  Aún no se ha dicho ninguna palabra en esta ronda.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
                  {usedWords.map((item, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.playerColor }}
                      />
                      <span>{item.canonicalWord || item.word}</span>
                      <span className="text-[10px] text-slate-500 font-normal">
                        ({item.playerName})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      )}
    </div>
  );
};
