import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Crown,
  Layers,
  Play,
  Users,
} from 'lucide-react';
import {
  TRIVIAL_AUTO_ADVANCE_OPTIONS,
  TRIVIAL_CATEGORIES,
  TRIVIAL_DIFFICULTY_LABELS,
  TRIVIAL_MAX_CUSTOM_QUESTIONS,
  TRIVIAL_MAX_CUSTOM_TIME,
  TRIVIAL_MAX_PLAYERS,
  TRIVIAL_MIN_CUSTOM_QUESTIONS,
  TRIVIAL_MIN_CUSTOM_TIME,
  TRIVIAL_QUESTION_PRESETS,
  TRIVIAL_TIME_PRESETS,
  type TrivialConcreteCategoryId,
  type TrivialConfig,
  type TrivialDifficultyConfig,
  type TrivialRoomState,
} from '../../types/trivialBattle';

interface TrivialBattleLobbyViewProps {
  roomState: TrivialRoomState;
  isHost: boolean;
  onUpdateConfig: (patch: Partial<TrivialConfig>) => void;
  onStartGame: () => void;
}

export const TrivialBattleLobbyView: React.FC<TrivialBattleLobbyViewProps> = ({
  roomState,
  isHost,
  onUpdateConfig,
  onStartGame,
}) => {
  const [copied, setCopied] = useState(false);
  const [customQuestions, setCustomQuestions] = useState(String(roomState.config.totalQuestions));
  const [customTime, setCustomTime] = useState(String(roomState.config.timePerQuestionSec));

  const { config, poolInfo, players, canStart, startBlockedReason } = roomState;
  const isSolo = players.length === 1;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const toggleCategory = (catId: TrivialConcreteCategoryId) => {
    if (!isHost) return;
    if (config.useAllCategories) {
      onUpdateConfig({ useAllCategories: false, categories: [catId] });
      return;
    }
    const exists = config.categories.includes(catId);
    if (exists) {
      const next = config.categories.filter((c) => c !== catId);
      if (next.length === 0) {
        onUpdateConfig({
          useAllCategories: true,
          categories: TRIVIAL_CATEGORIES.map((c) => c.id),
        });
      } else {
        onUpdateConfig({ useAllCategories: false, categories: next });
      }
    } else {
      const next = [...config.categories, catId];
      if (next.length === TRIVIAL_CATEGORIES.length) {
        onUpdateConfig({ useAllCategories: true, categories: next });
      } else {
        onUpdateConfig({ useAllCategories: false, categories: next });
      }
    }
  };

  const applyCustomQuestions = () => {
    const n = Math.floor(Number(customQuestions));
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(TRIVIAL_MIN_CUSTOM_QUESTIONS, Math.min(TRIVIAL_MAX_CUSTOM_QUESTIONS, n));
    setCustomQuestions(String(clamped));
    onUpdateConfig({ totalQuestions: clamped });
  };

  const applyCustomTime = () => {
    const n = Math.floor(Number(customTime));
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(TRIVIAL_MIN_CUSTOM_TIME, Math.min(TRIVIAL_MAX_CUSTOM_TIME, n));
    setCustomTime(String(clamped));
    onUpdateConfig({ timePerQuestionSec: clamped });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:py-6 space-y-5 trivial-pop-in">
      {/* Room Code Banner */}
      <div className="trivial-glass rounded-3xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300/90">
            Código de sala
          </span>
          <div className="mt-1 flex items-center gap-3">
            <span className="font-mono text-4xl sm:text-5xl font-extrabold tracking-[0.2em] text-white tabular-nums">
              {roomState.code}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-950/90 border border-violet-400/35 px-3 py-2 text-xs font-bold text-cyan-200 hover:border-cyan-300 transition-colors"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <p className="mt-1 text-xs text-indigo-200/75">
            {isSolo
              ? 'Puedes empezar en solitario ahora mismo o compartir este código para que se unan hasta 10 personas.'
              : 'Comparte este código para que se unan desde sus propios dispositivos.'}
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-100 tabular-nums">
            <Users className="h-4 w-4 text-cyan-300" />
            {players.length} / {TRIVIAL_MAX_PLAYERS} {players.length === 1 ? 'jugador' : 'jugadores'}
            {isSolo && (
              <span className="text-xs font-semibold text-cyan-300/90">· Modo solitario</span>
            )}
          </div>
          {isHost ? (
            <button
              type="button"
              onClick={onStartGame}
              disabled={!canStart}
              className="inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm sm:text-base font-extrabold text-white transition-all bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed shadow-lg shadow-violet-950/60"
            >
              <Play className="h-5 w-5 fill-current" />
              {isSolo ? 'Empezar en solitario' : 'Empezar partida'}
            </button>
          ) : (
            <span className="text-xs font-semibold text-indigo-200/80">
              Esperando a que quien dirige la sala empiece…
            </span>
          )}
          {isHost && startBlockedReason && (
            <span className="text-xs text-amber-300">{startBlockedReason}</span>
          )}
        </div>
      </div>

      {/* Shortage notice (transparent, never hidden) */}
      {poolInfo.shortageNotice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-100"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300 mt-0.5" />
          <span>{poolInfo.shortageNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Players Column */}
        <section className="lg:col-span-4 trivial-glass rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-100">
              Jugadores en sala
            </h2>
            <span className="text-xs font-bold text-cyan-300 tabular-nums">
              {players.length} / {TRIVIAL_MAX_PLAYERS}
            </span>
          </div>
          <ul
            className={
              isSolo
                ? 'grid grid-cols-1 gap-2'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2'
            }
          >
            {players.map((p) => (
              <li
                key={p.id}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${
                  p.isConnected
                    ? 'border-violet-400/25 bg-indigo-950/65'
                    : 'border-slate-600/30 bg-slate-900/50 opacity-60'
                }`}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg shadow-inner"
                  style={{ backgroundColor: `${p.color}33`, border: `1.5px solid ${p.color}` }}
                >
                  {p.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-bold text-white text-sm">{p.name}</span>
                    {p.isHost && (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Anfitrión" />
                    )}
                  </div>
                  {!p.isConnected && (
                    <span className="text-[11px] text-amber-300">Reconectando…</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {isSolo && (
            <p className="mt-3 text-xs text-indigo-200/70 leading-relaxed">
              ¿Juegas con más gente? Comparte el código{' '}
              <strong className="font-mono text-cyan-300">{roomState.code}</strong> antes de
              empezar.
            </p>
          )}
        </section>

        {/* Host Config Column */}
        <section className="lg:col-span-8 trivial-glass rounded-3xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-100">
              Configuración de la partida
            </h2>
            <span className="text-xs font-semibold text-indigo-200/80 tabular-nums">
              Banco disponible: <strong className="text-cyan-300">{poolInfo.eligibleCount}</strong> preguntas únicas
            </span>
          </div>

          {/* Question count + Timer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-200/85">
                <Layers className="h-4 w-4 text-fuchsia-300" />
                Número de preguntas
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TRIVIAL_QUESTION_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      setCustomQuestions(String(n));
                      onUpdateConfig({ totalQuestions: n });
                    }}
                    className={`rounded-xl px-3.5 py-2 text-sm font-bold tabular-nums transition-colors border ${
                      config.totalQuestions === n
                        ? 'bg-fuchsia-600 border-fuchsia-300 text-white'
                        : 'bg-indigo-950/75 border-violet-400/20 text-indigo-100 hover:border-violet-300/60 disabled:opacity-60'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                {isHost && (
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={TRIVIAL_MIN_CUSTOM_QUESTIONS}
                      max={TRIVIAL_MAX_CUSTOM_QUESTIONS}
                      value={customQuestions}
                      onChange={(e) => setCustomQuestions(e.target.value)}
                      onBlur={applyCustomQuestions}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') applyCustomQuestions();
                      }}
                      aria-label="Cantidad personalizada de preguntas"
                      className="w-16 rounded-xl bg-indigo-950/90 border border-violet-400/30 px-2 py-2 text-center text-sm font-bold text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-200/85">
                <Clock className="h-4 w-4 text-cyan-300" />
                Tiempo por pregunta (s)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TRIVIAL_TIME_PRESETS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      setCustomTime(String(s));
                      onUpdateConfig({ timePerQuestionSec: s });
                    }}
                    className={`rounded-xl px-3 py-2 text-sm font-bold tabular-nums transition-colors border ${
                      config.timePerQuestionSec === s
                        ? 'bg-cyan-600 border-cyan-300 text-white'
                        : 'bg-indigo-950/75 border-violet-400/20 text-indigo-100 hover:border-cyan-300/60 disabled:opacity-60'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
                {isHost && (
                  <input
                    type="number"
                    min={TRIVIAL_MIN_CUSTOM_TIME}
                    max={TRIVIAL_MAX_CUSTOM_TIME}
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    onBlur={applyCustomTime}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomTime();
                    }}
                    aria-label="Tiempo personalizado en segundos"
                    className="w-16 rounded-xl bg-indigo-950/90 border border-violet-400/30 px-2 py-2 text-center text-sm font-bold text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Difficulty + Auto-advance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-indigo-200/85">
                Dificultad
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['easy', 'normal', 'hard', 'mixed'] as TrivialDifficultyConfig[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ difficulty: diff })}
                    className={`rounded-xl py-2 px-1 text-xs sm:text-sm font-bold transition-colors border ${
                      config.difficulty === diff
                        ? 'bg-violet-600 border-violet-300 text-white'
                        : 'bg-indigo-950/75 border-violet-400/20 text-indigo-100 hover:border-violet-300/60 disabled:opacity-60'
                    }`}
                  >
                    {TRIVIAL_DIFFICULTY_LABELS[diff]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-indigo-200/85">
                Avance tras revelar
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TRIVIAL_AUTO_ADVANCE_OPTIONS.map((opt) => (
                  <button
                    key={opt === null ? 'manual' : opt}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ autoAdvanceSec: opt })}
                    className={`rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors border tabular-nums ${
                      config.autoAdvanceSec === opt
                        ? 'bg-indigo-600 border-cyan-300 text-white'
                        : 'bg-indigo-950/75 border-violet-400/20 text-indigo-100 hover:border-cyan-300/60 disabled:opacity-60'
                    }`}
                  >
                    {opt === null ? 'Manual' : `${opt}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-200/85">
                Categorías ({config.useAllCategories ? 'Todas · General' : `${config.categories.length} elegidas`})
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig({
                      useAllCategories: true,
                      categories: TRIVIAL_CATEGORIES.map((c) => c.id),
                    })
                  }
                  className={`rounded-lg px-3 py-1 text-xs font-bold border transition-colors ${
                    config.useAllCategories
                      ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
                      : 'bg-indigo-950/75 border-violet-400/25 text-indigo-200 hover:text-white'
                  }`}
                >
                  Todas (General)
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {TRIVIAL_CATEGORIES.map((cat) => {
                const selected = config.useAllCategories || config.categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => toggleCategory(cat.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all disabled:opacity-75 ${
                      selected
                        ? 'bg-indigo-900/80 border-violet-300/60 text-white'
                        : 'bg-indigo-950/45 border-violet-400/15 text-indigo-300/60 hover:text-indigo-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: selected ? cat.accentColor : '#475569' }}
                    />
                    <span className="truncate">{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
