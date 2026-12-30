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
  RARISIMO_CATEGORIES,
  RARISIMO_MAX_PLAYERS,
  RARISIMO_MIN_PLAYERS,
  RARISIMO_ROUND_PRESETS,
  RARISIMO_TIMER_PRESETS,
  type RarisimoCategoryId,
  type RarisimoConfig,
  type RarisimoRoomState,
} from '../../types/rarisimo';
import { RarisimoEmojiPicker } from './RarisimoEmojiPicker';

interface RarisimoLobbyViewProps {
  state: RarisimoRoomState;
  playerId: string;
  onUpdateAvatar: (avatar: string) => void;
  onUpdateConfig: (patch: Partial<RarisimoConfig>) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onOpenInfo: () => void;
  error: string | null;
}

export const RarisimoLobbyView: React.FC<RarisimoLobbyViewProps> = ({
  state,
  playerId,
  onUpdateAvatar,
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

  const toggleCategory = (catId: RarisimoCategoryId) => {
    if (!isHost) return;
    const current = state.config.categories;
    if (current.includes(catId)) {
      if (current.length <= 1) return; // Keep at least 1 category
      onUpdateConfig({ categories: current.filter((c) => c !== catId) });
    } else {
      onUpdateConfig({ categories: [...current, catId] });
    }
  };

  const selectAllCategories = () => {
    if (!isHost) return;
    onUpdateConfig({ categories: RARISIMO_CATEGORIES.map((c) => c.id) });
  };

  const handleApplyCustomRounds = () => {
    const num = Math.round(Number(customRounds));
    if (!Number.isFinite(num)) return;
    const maxAllowed = Math.max(1, Math.min(30, state.availableQuestionCount));
    const clamped = Math.max(1, Math.min(maxAllowed, num));
    setCustomRounds(String(clamped));
    onUpdateConfig({ totalRounds: clamped });
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col px-4 sm:px-8 py-5 max-w-6xl mx-auto w-full">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-violet-100 text-sm font-semibold transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Salir
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenInfo}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-violet-100 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-fuchsia-300" /> Guía y rareza
          </button>
        </div>
      </header>

      {/* Room Code Banner */}
      <section className="rounded-3xl border border-violet-400/40 bg-gradient-to-r from-[#170933]/90 via-[#1b0c3b]/90 to-[#14072b]/90 backdrop-blur-xl p-5 sm:p-6 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_50px_rgba(139,92,246,0.22)]">
        <div className="text-center sm:text-left">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-300 mb-1">
            Código de sala RARÍSIMO
          </div>
          <div className="font-mono text-4xl sm:text-5xl font-black tracking-[0.22em] text-white">
            {state.roomCode}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className="min-h-[46px] px-5 rounded-2xl bg-violet-500/25 hover:bg-violet-500/40 border border-violet-300/40 text-white font-bold text-sm flex items-center gap-2 transition cursor-pointer"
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
        {/* Players Panel */}
        <section className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#100720]/85 backdrop-blur-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-300" /> Jugadores
            </h2>
            <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/35 text-violet-200 text-xs font-bold tabular-nums">
              {state.players.length}/{RARISIMO_MAX_PLAYERS}
            </span>
          </div>

          <div className="space-y-2.5 flex-1">
            {state.players.map((p) => {
              const isMe = p.id === playerId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition ${
                    isMe
                      ? 'bg-violet-500/18 border-violet-400/50'
                      : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600/60 to-fuchsia-600/60 border border-white/15 flex items-center justify-center text-xl shrink-0">
                      {p.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate flex items-center gap-1.5">
                        {p.name}
                        {isMe && <span className="text-[11px] font-semibold text-fuchsia-300">(Tú)</span>}
                      </div>
                      <div className="text-[11px] text-violet-200/70">
                        {p.connected ? 'Listo en la sala' : 'Reconectando...'}
                      </div>
                    </div>
                  </div>
                  {p.isHost && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-black">
                      <Crown className="w-3.5 h-3.5" /> HOST
                    </span>
                  )}
                </div>
              );
            })}

            {state.players.length === 1 && (
              <div className="rounded-2xl border border-dashed border-violet-400/35 bg-violet-500/[0.06] px-4 py-3 text-center text-xs text-violet-200/85 leading-relaxed">
                Puedes empezar <strong className="text-white">en solitario</strong> o compartir el código para invitar hasta 9 amigos más.
              </div>
            )}
          </div>

          {/* Lobby Emoji Customizer (saved to room profile & persists across reconnect) */}
          {(() => {
            const me = state.players.find((p) => p.id === playerId);
            if (!me) return null;
            return (
              <div className="mt-5 pt-4 border-t border-white/10">
                <RarisimoEmojiPicker
                  selected={me.avatar}
                  playerName={me.name}
                  onSelect={onUpdateAvatar}
                  compact
                />
              </div>
            );
          })()}
        </section>

        {/* Host Config Panel */}
        <section className="lg:col-span-7 rounded-3xl border border-white/10 bg-[#100720]/85 backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-fuchsia-300" />
                {isHost ? 'Configuración de la partida' : 'Ajustes del anfitrión'}
              </h2>
              <span className="text-xs font-semibold text-violet-300 tabular-nums">
                {state.availableQuestionCount} preguntas disponibles
              </span>
            </div>

            {/* Rounds */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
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
                          ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-600/35'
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
                      className="w-16 min-h-[42px] px-2.5 rounded-xl bg-black/40 border border-white/15 text-center text-white font-bold text-sm tabular-nums focus:border-fuchsia-400 focus:outline-none"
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
              <div className="text-xs font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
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
                          ? 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/35'
                          : 'bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-violet-100'
                      }`}
                    >
                      {s}s
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Categories */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  Categorías ({state.config.categories.length}/{RARISIMO_CATEGORIES.length})
                </span>
                {isHost && (
                  <button
                    type="button"
                    onClick={selectAllCategories}
                    className="text-xs font-bold text-fuchsia-300 hover:text-fuchsia-200 cursor-pointer"
                  >
                    Seleccionar todas
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {RARISIMO_CATEGORIES.map((cat) => {
                  const active = state.config.categories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => toggleCategory(cat.id)}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition cursor-pointer disabled:cursor-default flex items-center justify-between gap-1 ${
                        active
                          ? 'bg-violet-500/22 border-violet-300/60 text-white'
                          : 'bg-white/[0.02] border-white/[0.07] text-violet-300/45 hover:text-violet-200/80'
                      }`}
                    >
                      <span className="truncate">{cat.shortLabel}</span>
                      <span className="text-[10px] opacity-75 tabular-nums">
                        {state.catalogStats.categoryCounts[cat.id] ?? 0}
                      </span>
                    </button>
                  );
                })}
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
              className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-lg tracking-wide shadow-[0_12px_36px_rgba(168,85,247,0.45)] flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {connectedCount < RARISIMO_MIN_PLAYERS
                ? `Esperando jugadores (${connectedCount}/${RARISIMO_MIN_PLAYERS})`
                : connectedCount === 1
                ? '¡Jugar en solitario!'
                : '¡Empezar partida!'}
            </button>
          ) : (
            <div className="w-full min-h-[54px] rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-sm font-semibold text-violet-200">
              Esperando a que el anfitrión inicie la partida…
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
