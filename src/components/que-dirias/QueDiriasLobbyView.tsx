import React, { useState } from 'react';
import { Check, Copy, Crown, LogOut, Play, Users } from 'lucide-react';
import {
  QD_DIFFICULTY_LABELS,
  QD_MAX_CUSTOM_QUESTIONS,
  QD_MIN_CUSTOM_QUESTIONS,
  QD_QUESTION_PRESETS,
  QD_TIME_PRESETS,
  QD_TYPE_LABELS,
  type QdConfig,
  type QdDifficultyConfig,
  type QdQuestionTypeConfig,
  type QdRoomState,
} from '../../types/queDirias';

interface QueDiriasLobbyViewProps {
  roomState: QdRoomState;
  isHost: boolean;
  onUpdateConfig: (patch: Partial<QdConfig>) => void;
  onStart: () => void;
  onLeave: () => void;
}

export const QueDiriasLobbyView: React.FC<QueDiriasLobbyViewProps> = ({
  roomState,
  isHost,
  onUpdateConfig,
  onStart,
  onLeave,
}) => {
  const [copied, setCopied] = useState(false);
  const [customQ, setCustomQ] = useState(String(roomState.config.totalQuestions));
  const { config, poolInfo } = roomState;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const applyCustomQuestions = () => {
    const num = Math.floor(Number(customQ));
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(QD_MIN_CUSTOM_QUESTIONS, Math.min(QD_MAX_CUSTOM_QUESTIONS, num));
    setCustomQ(String(clamped));
    onUpdateConfig({ totalQuestions: clamped });
  };

  return (
    <div className="qd-shell qd-arena-bg text-white flex flex-col px-4 qd-safe-top qd-safe-bottom">
      <header className="w-full max-w-4xl mx-auto flex items-center justify-between py-2 gap-3">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm font-semibold text-slate-200 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Salir
        </button>

        <button
          type="button"
          onClick={copyCode}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/50 cursor-pointer transition-colors"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200">Sala</span>
          <span className="font-display font-black tracking-[0.2em] text-white text-base tabular-nums">
            {roomState.code}
          </span>
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4 text-violet-200" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto py-4 grid gap-5 lg:grid-cols-12 items-start">
        {/* Players panel */}
        <section className="lg:col-span-5 qd-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-black text-xl tracking-wide flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-300" />
              Jugadores
            </h2>
            <span className="text-sm font-bold text-violet-200 tabular-nums">
              {roomState.players.length}/10
            </span>
          </div>

          <div className="space-y-2">
            {roomState.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.05] border border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 font-bold"
                    style={{ backgroundColor: `${p.color}33`, border: `1px solid ${p.color}` }}
                  >
                    {p.avatar}
                  </div>
                  <span className="font-bold text-white truncate">{p.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {p.isHost && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                      <Crown className="w-3.5 h-3.5" />
                      Host
                    </span>
                  )}
                  {!p.isConnected && (
                    <span className="text-xs font-semibold text-slate-400">Reconectando</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-violet-200/75 leading-relaxed">
            {roomState.players.length === 1
              ? 'Puedes jugar en solitario ahora mismo o compartir el código de sala para que entren hasta 10 jugadores.'
              : 'Comparte el código para que se unan más amigos antes de empezar.'}
          </p>
        </section>

        {/* Configuration panel */}
        <section className="lg:col-span-7 qd-glass rounded-3xl p-5 space-y-5">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h2 className="font-display font-black text-xl tracking-wide">Configuración</h2>
            <span className="text-xs font-semibold text-violet-200/80 tabular-nums">
              {poolInfo.eligibleCount.toLocaleString('es-ES')} disponibles
            </span>
          </div>

          {/* Total Questions */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-200/80">
              Preguntas
            </span>
            <div className="flex flex-wrap gap-2">
              {QD_QUESTION_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!isHost}
                  onClick={() => {
                    setCustomQ(String(n));
                    onUpdateConfig({ totalQuestions: n });
                  }}
                  className={`min-h-[44px] min-w-[52px] px-3.5 rounded-xl font-bold text-sm tabular-nums transition-all cursor-pointer disabled:cursor-default ${
                    config.totalQuestions === n
                      ? 'bg-violet-600 text-white border border-violet-300 shadow-lg'
                      : 'bg-white/[0.06] text-slate-200 border border-white/10 hover:bg-white/[0.12]'
                  }`}
                >
                  {n}
                </button>
              ))}
              {isHost && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={QD_MIN_CUSTOM_QUESTIONS}
                    max={QD_MAX_CUSTOM_QUESTIONS}
                    value={customQ}
                    onChange={(e) => setCustomQ(e.target.value)}
                    aria-label="Número personalizado de preguntas"
                    className="w-16 min-h-[44px] px-2 rounded-xl bg-black/40 border border-white/15 text-center text-sm font-bold text-white tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={applyCustomQuestions}
                    className="min-h-[44px] px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-bold text-violet-100 cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Time per question */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-200/80">
              Tiempo por pregunta
            </span>
            <div className="flex flex-wrap gap-2">
              {QD_TIME_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig({ timePerQuestionSec: sec })}
                  className={`min-h-[44px] min-w-[56px] px-3.5 rounded-xl font-bold text-sm tabular-nums transition-all cursor-pointer disabled:cursor-default ${
                    config.timePerQuestionSec === sec
                      ? 'bg-indigo-600 text-white border border-indigo-300 shadow-lg'
                      : 'bg-white/[0.06] text-slate-200 border border-white/10 hover:bg-white/[0.12]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-200/80">
              Dificultad
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['easy', 'normal', 'hard', 'mixed'] as QdDifficultyConfig[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig({ difficulty: diff })}
                  className={`min-h-[44px] px-3 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:cursor-default ${
                    config.difficulty === diff
                      ? 'bg-fuchsia-600 text-white border border-fuchsia-300 shadow-lg'
                      : 'bg-white/[0.06] text-slate-200 border border-white/10 hover:bg-white/[0.12]'
                  }`}
                >
                  {QD_DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          </div>

          {/* Question Type */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-200/80">
              Formato de preguntas
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['mixed', 'yes_no', 'higher_lower'] as QdQuestionTypeConfig[]).map((qt) => (
                <button
                  key={qt}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig({ questionType: qt })}
                  className={`min-h-[44px] px-3 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:cursor-default ${
                    config.questionType === qt
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white border border-violet-200 shadow-lg'
                      : 'bg-white/[0.06] text-slate-200 border border-white/10 hover:bg-white/[0.12]'
                  }`}
                >
                  {QD_TYPE_LABELS[qt]}
                </button>
              ))}
            </div>
          </div>

          {poolInfo.shortageNotice && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-3.5 py-2.5 text-xs font-semibold text-amber-200">
              {poolInfo.shortageNotice}
            </div>
          )}

          {isHost ? (
            <button
              type="button"
              disabled={!roomState.canStart}
              onClick={onStart}
              className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-violet-500 via-purple-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 text-white font-display font-black text-xl tracking-wide shadow-xl shadow-purple-900/50 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
            >
              <Play className="w-5 h-5 fill-current" />
              {roomState.players.length === 1 ? 'EMPEZAR EN SOLITARIO' : 'EMPEZAR PARTIDA'}
            </button>
          ) : (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3.5 text-center text-sm font-semibold text-violet-100">
              Esperando a que el anfitrión inicie la partida...
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
