import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Play,
  Users,
  Clock,
  Layers,
  ShieldCheck,
  Settings2,
  ArrowLeft,
  HelpCircle,
} from 'lucide-react';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_CATEGORIES,
  RARISIMO_MAX_PLAYERS,
  RARISIMO_MIN_PLAYERS,
  RARISIMO_ROUND_PRESETS,
  RARISIMO_TIMER_PRESETS,
  type RarisimoCometStyle,
  type RarisimoConfig,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import { RarisimoCometCustomizer } from './RarisimoCometCustomizer';
import { RarisimoCometRenderer } from './RarisimoCometRenderer';

interface RarisimoLobbyViewProps {
  state: RarisimoRoomState;
  playerId: string;
  onUpdateComet: (comet: RarisimoCometStyle) => void;
  onUpdateConfig: (patch: Partial<RarisimoConfig>) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onOpenInfo: () => void;
  error: string | null;
}

export const RarisimoLobbyView: React.FC<RarisimoLobbyViewProps> = ({
  state,
  playerId,
  onUpdateComet,
  onUpdateConfig,
  onStartGame,
  onLeave,
  onOpenInfo,
  error,
}) => {
  const [copied, setCopied] = useState(false);
  const [customRounds, setCustomRounds] = useState(String(state.config.totalRounds));

  const isHost = state.hostId === playerId;
  const connectedCount = state.players.filter((p) => p.connected).length;
  const canStart = isHost && connectedCount >= RARISIMO_MIN_PLAYERS && state.availableQuestionCount >= 1;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleApplyCustomRounds = () => {
    const num = Math.round(Number(customRounds));
    if (!Number.isFinite(num)) return;
    const maxAllowed = Math.max(1, Math.min(30, state.availableQuestionCount));
    const clamped = Math.max(1, Math.min(maxAllowed, num));
    setCustomRounds(String(clamped));
    onUpdateConfig({ totalRounds: clamped });
  };

  const me = state.players.find((p) => p.id === playerId);

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col px-3.5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] max-w-6xl mx-auto w-full">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 mb-4 sm:mb-5">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-violet-100 text-sm font-semibold transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Salir
        </button>

        <button
          type="button"
          onClick={onOpenInfo}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl bg-indigo-500/18 hover:bg-indigo-500/28 border border-violet-300/30 text-violet-100 text-xs sm:text-sm font-semibold transition cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-cyan-300 shrink-0" /> Guía y rareza
        </button>
      </header>

      {/* Room Code Banner */}
      <section className="rounded-3xl border border-violet-300/30 bg-gradient-to-r from-[#0b1030]/88 via-[#15103a]/88 to-[#0a0f2c]/88 backdrop-blur-xl p-4 sm:p-6 mb-5 sm:mb-6 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-4 shadow-[0_0_50px_rgba(99,102,241,0.22)]">
        <div className="text-center sm:text-left min-w-0 max-w-full">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] sm:tracking-[0.2em] text-cyan-300 mb-1">
            Código de sala RARÍSIMO
          </div>
          <div className="font-mono text-3xl sm:text-5xl font-black tracking-[0.14em] sm:tracking-[0.22em] text-white break-all">
            {state.roomCode}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-cyan-300/35 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
          {copied ? '¡Código copiado!' : 'Copiar código'}
        </button>
      </section>

      {error && (
        <div className="mb-5 rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-sm text-rose-200 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        {/* Players & Comet Customizer Panel */}
        <section className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#080a22]/84 backdrop-blur-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-300" /> Cometas en sala
            </h2>
            <span className="text-xs font-bold text-violet-200 tabular-nums">
              {state.players.length}/{RARISIMO_MAX_PLAYERS}
            </span>
          </div>

          <div className="space-y-2 flex-1">
            {state.players.map((p) => {
              const isMe = p.id === playerId;
              const comet = p.comet ?? DEFAULT_COMET_STYLE;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition ${
                    isMe
                      ? 'bg-indigo-500/18 border-cyan-300/45'
                      : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <RarisimoCometRenderer comet={comet} size={28} />
                    <div className="min-w-0">
                      <div className="font-bold text-white text-sm truncate flex items-center gap-1.5">
                        {p.name}
                        {isMe && <span className="text-[11px] font-semibold text-cyan-300">(Tú)</span>}
                      </div>
                      <div className="text-[11px] text-violet-200/70 tabular-nums">
                        Carril {p.laneIndex + 1} · {p.connected ? 'Listo' : 'Reconectando…'}
                      </div>
                    </div>
                  </div>
                  {p.isHost && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-400/18 border border-amber-300/35 text-amber-200 text-[10px] font-black shrink-0">
                      <Crown className="w-3 h-3" /> HOST
                    </span>
                  )}
                </div>
              );
            })}

            {state.players.length === 1 && (
              <div className="rounded-2xl border border-dashed border-cyan-300/30 bg-indigo-500/[0.07] px-4 py-3 text-center text-xs text-violet-100/85 leading-relaxed">
                Puedes despegar <strong className="text-white">en solitario</strong> o compartir el código para competir con hasta 9 amigos.
              </div>
            )}
          </div>

          {me && (
            <div className="mt-5 pt-4 border-t border-white/10">
              <div className="text-[11px] font-bold uppercase tracking-wider text-violet-200/75 mb-2.5">
                Personaliza tu cometa
              </div>
              <RarisimoCometCustomizer
                value={me.comet ?? DEFAULT_COMET_STYLE}
                playerName={me.name}
                onChange={onUpdateComet}
                compact
              />
            </div>
          )}
        </section>

        {/* Host Config Panel */}
        <section className="lg:col-span-7 rounded-3xl border border-white/10 bg-[#080a22]/84 backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-violet-300" />
                {isHost ? 'Configuración de la carrera' : 'Ajustes del anfitrión'}
              </h2>
              <span className="text-xs font-semibold text-cyan-200/85 tabular-nums">
                {state.availableQuestionCount} preguntas disponibles
              </span>
            </div>

            {/* Rounds */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-violet-200/80 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Rondas
              </div>
              <div className="flex flex-wrap gap-2">
                {RARISIMO_ROUND_PRESETS.map((r) => {
                  const active = state.config.totalRounds === r;
                  const disabled = !isHost || r > state.availableQuestionCount;
                  return (
                    <button
                      key={r}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setCustomRounds(String(r));
                        onUpdateConfig({ totalRounds: r });
                      }}
                      className={`min-h-[42px] px-4 rounded-xl font-extrabold text-sm tabular-nums transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/35'
                          : 'bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-violet-100'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
                {isHost && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={Math.min(30, Math.max(1, state.availableQuestionCount))}
                      value={customRounds}
                      onChange={(e) => setCustomRounds(e.target.value)}
                      className="w-16 min-h-[42px] px-2.5 rounded-xl bg-black/40 border border-white/15 text-center text-white font-bold text-sm tabular-nums focus:border-cyan-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomRounds}
                      className="min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-violet-100 cursor-pointer"
                    >
                      Fijar
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Timer */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-violet-200/80 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Tiempo por pregunta (segundos)
              </div>
              <div className="flex flex-wrap gap-2">
                {RARISIMO_TIMER_PRESETS.map((s) => {
                  const active = state.config.timerSeconds === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateConfig({ timerSeconds: s })}
                      className={`min-h-[42px] px-4 rounded-xl font-extrabold text-sm tabular-nums transition cursor-pointer disabled:cursor-default ${
                        active
                          ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-400/35'
                          : 'bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-violet-100'
                      }`}
                    >
                      {s}s
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Randomized Categories */}
            <div className="rounded-2xl border border-indigo-300/20 bg-indigo-500/[0.08] px-4 py-3 flex items-start gap-3">
              <Layers className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-xs font-black uppercase tracking-wider text-cyan-200">
                  Mezcla aleatoria de {RARISIMO_CATEGORIES.length} categorías
                </div>
                <p className="text-xs text-violet-100/80 leading-relaxed">
                  Todas las categorías se mezclan automáticamente evitando repeticiones exactas o equivalentes en la misma carrera.
                </p>
              </div>
            </div>

            {/* Family friendly filter */}
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onUpdateConfig({ familyFriendlyOnly: !state.config.familyFriendlyOnly })}
              className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition cursor-pointer disabled:cursor-default ${
                state.config.familyFriendlyOnly
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                  : 'bg-white/[0.03] border-white/10 text-violet-200/75'
              }`}
            >
              <div className="flex items-center gap-2.5 text-left">
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Filtro familiar</div>
                  <div className="text-[11px] opacity-80">
                    Prioriza preguntas y referencias aptas para todas las edades
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                  state.config.familyFriendlyOnly
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/10 text-violet-200'
                }`}
              >
                {state.config.familyFriendlyOnly ? 'ACTIVO' : 'TODO'}
              </span>
            </button>
          </div>

          {/* Start button */}
          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-400 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-lg tracking-wide shadow-[0_12px_36px_rgba(99,102,241,0.45)] flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {connectedCount < RARISIMO_MIN_PLAYERS
                ? `Esperando jugadores (${connectedCount}/${RARISIMO_MIN_PLAYERS})`
                : connectedCount === 1
                ? '¡Despegar en solitario!'
                : '¡Iniciar carrera cósmica!'}
            </button>
          ) : (
            <div className="w-full min-h-[54px] rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-sm font-semibold text-violet-200">
              Esperando a que el anfitrión inicie la carrera…
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
