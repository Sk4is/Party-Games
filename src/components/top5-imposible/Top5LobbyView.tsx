import React, { useState } from 'react';
import {
  Copy,
  Check,
  Users,
  Smartphone,
  ShieldCheck,
  Shuffle,
  Trash2,
  UserPlus,
  Play,
  Crown,
  Plus,
  Minus,
} from 'lucide-react';
import {
  T5I_CATEGORIES,
  T5I_MAX_PLAYERS,
  T5I_MAX_ROUNDS,
  T5I_MAX_TEAMS,
  T5I_MIN_PLAYERS,
  T5I_MIN_ROUNDS,
  T5I_MIN_TEAMS,
  T5I_PRESET_ROUNDS,
  T5I_PRESET_TIMERS,
  T5iCategoryId,
  T5iConfig,
  T5iRoomState,
} from '../../types/top5Imposible';

interface Top5LobbyViewProps {
  roomState: T5iRoomState;
  playerId: string;
  isHost: boolean;
  actions: {
    updateConfig: (patch: Partial<T5iConfig>) => void;
    addManualPlayer: (name: string, teamId?: string) => void;
    removePlayer: (targetId: string) => void;
    assignPlayerTeam: (targetId: string, teamId: string | null) => void;
    createTeam: (name?: string) => void;
    deleteTeam: (teamId: string) => void;
    updateTeam: (teamId: string, patch: { name?: string }) => void;
    balanceTeams: () => void;
    startGame: () => void;
  };
}

export const Top5LobbyView: React.FC<Top5LobbyViewProps> = ({
  roomState,
  playerId,
  isHost,
  actions,
}) => {
  const [copied, setCopied] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [customRounds, setCustomRounds] = useState(String(roomState.config.totalRounds));

  const { config, players, teams, eligibleQuestionsCount } = roomState;
  const canStart = players.length >= T5I_MIN_PLAYERS && eligibleQuestionsCount > 0;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const toggleCategory = (catId: T5iCategoryId) => {
    if (!isHost) return;
    const exists = config.selectedCategories.includes(catId);
    if (exists && config.selectedCategories.length <= 1) return; // Always keep >=1 category
    const next = exists
      ? config.selectedCategories.filter((c) => c !== catId)
      : [...config.selectedCategories, catId];
    actions.updateConfig({ selectedCategories: next });
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayerName.trim();
    if (!clean) return;
    actions.addManualPlayer(clean);
    setNewPlayerName('');
  };

  const handleCustomRoundsBlur = () => {
    const num = Number(customRounds);
    if (Number.isFinite(num)) {
      const clamped = Math.max(T5I_MIN_ROUNDS, Math.min(T5I_MAX_ROUNDS, Math.round(num)));
      setCustomRounds(String(clamped));
      actions.updateConfig({ totalRounds: clamped });
    } else {
      setCustomRounds(String(config.totalRounds));
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pb-10 space-y-6">
      {/* Room code banner */}
      <section className="rounded-3xl bg-slate-900/90 border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Código de sala
          </span>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-3xl sm:text-4xl font-black tracking-[0.2em] text-cyan-300 tabular-nums font-display">
              {roomState.code}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1.5">
            {config.deviceMode === 'MULTI'
              ? 'Comparte este código para que cada jugador entre desde su móvil.'
              : 'Modo un solo dispositivo: añade aquí a todos los jugadores que van a participar.'}
          </p>
        </div>

        <div className="flex items-center gap-4 text-right shrink-0">
          <div>
            <div className="text-2xl font-black text-white tabular-nums">
              {players.length}/{T5I_MAX_PLAYERS}
            </div>
            <div className="text-[11px] font-semibold text-slate-400">Jugadores</div>
          </div>
          <div className="h-9 w-px bg-white/10" />
          <div>
            <div className="text-2xl font-black text-emerald-300 tabular-nums">
              {eligibleQuestionsCount}
            </div>
            <div className="text-[11px] font-semibold text-slate-400">Preguntas</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Players & Teams */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" />
                Jugadores ({players.length})
              </h2>
              {isHost && config.gameMode === 'TEAM' && (
                <button
                  type="button"
                  onClick={() => actions.balanceTeams()}
                  className="text-xs font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Equilibrar
                </button>
              )}
            </div>

            {isHost && (config.deviceMode === 'SHARED' || players.length < T5I_MAX_PLAYERS) && (
              <form onSubmit={handleAddManual} className="flex gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder={config.deviceMode === 'SHARED' ? 'Añadir jugador...' : 'Añadir jugador manual...'}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-950 border border-white/10 focus:border-cyan-400 focus:outline-none text-sm text-white placeholder-slate-500"
                />
                <button
                  type="submit"
                  disabled={!newPlayerName.trim() || players.length >= T5I_MAX_PLAYERS}
                  className="min-h-[44px] px-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-black text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Añadir
                </button>
              </form>
            )}

            <ul className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {players.map((p) => {
                const playerTeam = teams.find((t) => t.id === p.teamId);
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-950/75 border border-white/5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                        style={{ backgroundColor: `${p.color}22` }}
                      >
                        {p.avatar}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">
                            {p.name}
                          </span>
                          {p.id === playerId && (
                            <span className="text-[10px] font-bold text-cyan-300">(Tú)</span>
                          )}
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.isManual
                            ? 'Jugador local'
                            : p.isConnected
                            ? 'Conectado'
                            : 'Desconectado'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {config.gameMode === 'TEAM' && (
                        isHost || p.id === playerId ? (
                          <select
                            value={p.teamId || ''}
                            onChange={(e) => actions.assignPlayerTeam(p.id, e.target.value)}
                            className="min-h-[34px] px-2 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-white cursor-pointer"
                            aria-label={`Equipo de ${p.name}`}
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          playerTeam && (
                            <span
                              className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-950"
                              style={{ backgroundColor: playerTeam.color }}
                            >
                              {playerTeam.name}
                            </span>
                          )
                        )
                      )}

                      {isHost && p.id !== roomState.hostId && (
                        <button
                          type="button"
                          onClick={() => actions.removePlayer(p.id)}
                          className="w-8 h-8 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                          aria-label={`Quitar a ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Teams panel when TEAM mode */}
          {config.gameMode === 'TEAM' && (
            <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white">Equipos ({teams.length})</h3>
                {isHost && teams.length < T5I_MAX_TEAMS && (
                  <button
                    type="button"
                    onClick={() => actions.createTeam()}
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Añadir equipo
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {teams.map((t) => {
                  const count = players.filter((p) => p.teamId === t.id).length;
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/70 border border-white/5"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: t.color }}
                        />
                        {isHost ? (
                          <input
                            type="text"
                            maxLength={20}
                            defaultValue={t.name}
                            onBlur={(e) => {
                              const val = e.target.value.trim();
                              if (val && val !== t.name) actions.updateTeam(t.id, { name: val });
                            }}
                            className="bg-transparent text-sm font-bold text-white focus:outline-none focus:border-b border-cyan-400 w-full"
                          />
                        ) : (
                          <span className="text-sm font-bold text-white truncate">{t.name}</span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                        {count} jug.
                      </span>
                      {isHost && teams.length > T5I_MIN_TEAMS && (
                        <button
                          type="button"
                          onClick={() => actions.deleteTeam(t.id)}
                          className="w-7 h-7 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                          aria-label={`Eliminar ${t.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-amber-200/80 leading-snug">
                Ojo: si dos compañeros de equipo eligen la misma respuesta, también se anulan entre sí y ambos suman 0 puntos.
              </p>
            </div>
          )}
        </section>

        {/* Right: Host configuration */}
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white">Configuración de la partida</h2>
              {!isHost && (
                <span className="text-xs font-semibold text-slate-400">
                  Solo el anfitrión puede editar
                </span>
              )}
            </div>

            {/* Game mode & Device mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Modo de juego
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/5">
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => actions.updateConfig({ gameMode: 'INDIVIDUAL' })}
                    className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      config.gameMode === 'INDIVIDUAL'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => actions.updateConfig({ gameMode: 'TEAM' })}
                    className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      config.gameMode === 'TEAM'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    Equipos
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Dispositivos
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/5">
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => actions.updateConfig({ deviceMode: 'MULTI' })}
                    className={`min-h-[42px] rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                      config.deviceMode === 'MULTI'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Varios
                  </button>
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => actions.updateConfig({ deviceMode: 'SHARED' })}
                    className={`min-h-[42px] rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                      config.deviceMode === 'SHARED'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Uno solo
                  </button>
                </div>
              </div>
            </div>

            {/* Rounds & Timer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Rondas ({config.totalRounds})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {T5I_PRESET_ROUNDS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        setCustomRounds(String(r));
                        actions.updateConfig({ totalRounds: r });
                      }}
                      className={`min-h-[40px] min-w-[44px] px-2.5 rounded-xl text-xs font-black tabular-nums border transition-colors ${
                        config.totalRounds === r
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {r}
                    </button>
                  ))}
                  {isHost && (
                    <input
                      type="number"
                      min={T5I_MIN_ROUNDS}
                      max={T5I_MAX_ROUNDS}
                      value={customRounds}
                      onChange={(e) => setCustomRounds(e.target.value)}
                      onBlur={handleCustomRoundsBlur}
                      aria-label="Rondas personalizadas"
                      className="w-16 min-h-[40px] px-2 rounded-xl bg-slate-950 border border-white/10 text-center text-xs font-black text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Tiempo por respuesta ({config.answerTimerSeconds} s)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {T5I_PRESET_TIMERS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() => actions.updateConfig({ answerTimerSeconds: sec })}
                      className={`min-h-[40px] min-w-[48px] px-2.5 rounded-xl text-xs font-black tabular-nums border transition-colors ${
                        config.answerTimerSeconds === sec
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Categories */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Categorías ({config.selectedCategories.length}/{T5I_CATEGORIES.length})
                </span>
                {isHost && (
                  <button
                    type="button"
                    onClick={() =>
                      actions.updateConfig({ selectedCategories: T5I_CATEGORIES.map((c) => c.id) })
                    }
                    className="text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    Seleccionar todas
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {T5I_CATEGORIES.map((cat) => {
                  const active = config.selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => toggleCategory(cat.id)}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400/60 text-white'
                          : 'bg-slate-950/60 border-white/5 text-slate-500 hover:text-slate-300'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <span className="text-lg shrink-0">{cat.emoji}</span>
                      <span className="text-xs font-bold leading-tight truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Family friendly toggle */}
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950/70 border border-white/5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">Filtro familiar</div>
                  <div className="text-xs text-slate-400">
                    Mantiene solo preguntas aptas para todas las edades.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.familyFriendlyOnly}
                disabled={!isHost}
                onClick={() =>
                  actions.updateConfig({ familyFriendlyOnly: !config.familyFriendlyOnly })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  config.familyFriendlyOnly ? 'bg-emerald-500' : 'bg-slate-700'
                } ${isHost ? 'cursor-pointer' : 'opacity-70 cursor-default'}`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                    config.familyFriendlyOnly ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Start CTA */}
            {isHost ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => actions.startGame()}
                  disabled={!canStart}
                  className="w-full min-h-[54px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-colors cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Empezar partida
                </button>
                {players.length < T5I_MIN_PLAYERS && (
                  <p className="text-xs text-center text-amber-300">
                    Añade o espera al menos a {T5I_MIN_PLAYERS} jugadores para empezar.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-4 text-center text-sm text-slate-300">
                Esperando a que el anfitrión inicie la partida...
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
