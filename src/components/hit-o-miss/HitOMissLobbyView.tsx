import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  Plus,
  Shuffle,
  Trash2,
  AlertTriangle,
  Users,
  Smartphone,
} from 'lucide-react';
import {
  HOM_DECADES,
  HOM_EXCERPT_MAX_SECONDS,
  HOM_PRESET_ROUNDS,
  HOM_PRESET_SKIP_PENALTIES,
  HOM_PRESET_TIMERS,
  HomConfig,
  HomDecadeId,
  HomMatchSessionMode,
  HomRoomState,
} from '../../types/hitOMiss';

interface HitOMissLobbyViewProps {
  roomState: HomRoomState;
  playerId: string;
  isHost: boolean;
  onLeave: () => void;
  onUpdateConfig: (patch: Partial<HomConfig>) => void;
  onAddManualPlayer: (name: string) => void;
  onRemovePlayer: (targetId: string) => void;
  onAssignTeam: (targetId: string, teamId: string | null) => void;
  onCreateTeam: (name?: string) => void;
  onDeleteTeam: (teamId: string) => void;
  onBalanceTeams: () => void;
  onStartGame: (mode?: HomMatchSessionMode) => void;
}

export const HitOMissLobbyView: React.FC<HitOMissLobbyViewProps> = ({
  roomState,
  playerId,
  isHost,
  onLeave,
  onUpdateConfig,
  onAddManualPlayer,
  onRemovePlayer,
  onAssignTeam,
  onCreateTeam,
  onDeleteTeam,
  onBalanceTeams,
  onStartGame,
}) => {
  const [copied, setCopied] = useState(false);
  const [manualName, setManualName] = useState('');

  const { config, catalogStatus, players, teams } = roomState;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const toggleDecade = (decadeId: HomDecadeId) => {
    if (!isHost) return;
    const isEnabled = config.enabledDecades.includes(decadeId);
    if (isEnabled && config.enabledDecades.length === 1) return;
    const next = isEnabled
      ? config.enabledDecades.filter((d) => d !== decadeId)
      : [...config.enabledDecades, decadeId];
    onUpdateConfig({ enabledDecades: next });
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    onAddManualPlayer(manualName.trim());
    setManualName('');
  };

  const canStartStandard =
    catalogStatus.hasAuthorizedAudio &&
    (config.gameMode === 'INDIVIDUAL' ? players.length >= 1 : players.length >= 2);
  const canStartDemo =
    config.gameMode === 'INDIVIDUAL' ? players.length >= 1 : players.length >= 2;

  return (
    <div className="relative z-10 min-h-screen w-full max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-7 flex flex-col gap-6">
      {/* Top header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[44px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Salir</span>
        </button>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs text-slate-400">Código de sala</p>
            <p className="font-mono text-2xl font-black tracking-widest text-cyan-300 leading-none tabular-nums">
              {roomState.code}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            aria-label="Copiar código de sala"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-300/35 text-cyan-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Transparent legal audio provider banner */}
      {!catalogStatus.hasAuthorizedAudio ? (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-amber-200 tabular-nums">
                {catalogStatus.commercialMetadataSongsCount} canciones en metadatos · {catalogStatus.playableSongsCount} con audio autorizado · {catalogStatus.unavailableSongsCount} no disponibles
              </p>
              <p className="text-amber-100/80 text-xs sm:text-sm mt-0.5">
                Para audio real legal, configura <code className="font-mono text-amber-200">HITOMISS_AUDIO_MANIFEST_URL</code>, <code className="font-mono text-amber-200">HITOMISS_LOCAL_AUDIO_DIR</code> o <code className="font-mono text-amber-200">JAMENDO_CLIENT_ID</code> en el servidor. Mientras tanto, puedes probar toda la mecánica en <strong>Modo demostración sin audio</strong>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-cyan-500/10 border border-cyan-400/30 p-3.5 text-xs sm:text-sm text-cyan-100 tabular-nums flex flex-wrap gap-x-4 gap-y-1">
          <span>Catálogo comercial: <strong>{catalogStatus.commercialMetadataSongsCount}</strong></span>
          <span>Audio comercial autorizado: <strong>{catalogStatus.commercialPlayableCount}</strong></span>
          <span>No disponibles: <strong>{catalogStatus.unavailableSongsCount}</strong></span>
          {catalogStatus.freePlayableCatalogCount > 0 && (
            <span>Catálogo libre CC: <strong>{catalogStatus.freePlayableCatalogCount}</strong></span>
          )}
        </div>
      )}

      {/* Main 2-column responsive lobby */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration */}
        <section className="lg:col-span-7 rounded-3xl bg-slate-950/65 backdrop-blur-md border border-white/10 p-5 sm:p-7 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-black text-white">Configuración</h2>
            <span className="text-xs font-semibold text-cyan-200 tabular-nums">
              Fragmento fijo: máx. {HOM_EXCERPT_MAX_SECONDS} s
            </span>
          </div>

          {/* Competition & device mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Formato</p>
              <div className="grid grid-cols-2 gap-2">
                {(['INDIVIDUAL', 'TEAM'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ gameMode: mode })}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      config.gameMode === mode
                        ? 'bg-cyan-400/20 border-cyan-300 text-cyan-100'
                        : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                    } ${!isHost ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                  >
                    {mode === 'INDIVIDUAL' ? 'Individual' : 'Equipos'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Dispositivos</p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: 'MULTI', label: 'Varios', Icon: Users },
                  { id: 'SHARED', label: 'Compartido', Icon: Smartphone },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ deviceMode: id })}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      config.deviceMode === id
                        ? 'bg-violet-500/25 border-violet-300 text-violet-100'
                        : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                    } ${!isHost ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Rounds */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Número de rondas</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {HOM_PRESET_ROUNDS.map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig({ totalRounds: count })}
                  className={`min-h-[44px] rounded-xl border text-sm font-bold tabular-nums transition-colors ${
                    config.totalRounds === count
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08]'
                  } ${!isHost ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {/* Timer & skip penalty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tiempo para responder
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {HOM_PRESET_TIMERS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ answerTimerSeconds: sec })}
                    className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold tabular-nums transition-colors ${
                      config.answerTimerSeconds === sec
                        ? 'bg-violet-500 text-white border-violet-300'
                        : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08]'
                    } ${!isHost ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Penalización por saltar
              </p>
              <div className="grid grid-cols-3 gap-2">
                {HOM_PRESET_SKIP_PENALTIES.map((penalty) => (
                  <button
                    key={penalty}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ skipPenalty: penalty })}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold tabular-nums transition-colors ${
                      config.skipPenalty === penalty
                        ? 'bg-rose-500/25 border-rose-300 text-rose-100'
                        : 'bg-white/[0.04] border-white/10 text-slate-200 hover:bg-white/[0.08]'
                    } ${!isHost ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
                  >
                    {penalty}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Music periods */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Épocas musicales
              </p>
              <span className="text-xs text-slate-400 tabular-nums">
                {config.enabledDecades.length} / {HOM_DECADES.length} activas
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {HOM_DECADES.map((decade) => {
                const active = config.enabledDecades.includes(decade.id);
                const metaCount = catalogStatus.byDecadeMetadata[decade.id] || 0;
                const playCount = catalogStatus.byDecadePlayable[decade.id] || 0;
                return (
                  <button
                    key={decade.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => toggleDecade(decade.id)}
                    className={`min-h-[58px] px-2 py-2 rounded-xl border text-center transition-all ${
                      active
                        ? 'bg-gradient-to-br from-cyan-500/20 to-violet-500/25 border-cyan-300/60 text-white'
                        : 'bg-white/[0.02] border-white/10 text-slate-500'
                    } ${!isHost ? 'cursor-default' : 'cursor-pointer hover:border-white/30'}`}
                  >
                    <p className="text-xs font-black tabular-nums">{decade.label}</p>
                    <p className="text-[11px] text-slate-300/80 tabular-nums mt-0.5">
                      {catalogStatus.hasAuthorizedAudio ? `${playCount} audio` : `${metaCount} pistas`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Host Start Controls */}
          {isHost ? (
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              {catalogStatus.hasAuthorizedAudio ? (
                <button
                  type="button"
                  disabled={!canStartStandard}
                  onClick={() => onStartGame('AUTHORIZED_AUDIO')}
                  className="flex-1 min-h-[54px] rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-base shadow-[0_10px_28px_rgba(34,211,238,0.28)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Empezar partida</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canStartDemo}
                  onClick={() => onStartGame('DEMO_NO_AUDIO')}
                  className="flex-1 min-h-[54px] rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-base shadow-[0_10px_28px_rgba(34,211,238,0.24)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Iniciar modo demostración (sin audio)</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-center text-violet-200/85 font-medium py-2">
              Esperando a que el anfitrión inicie la partida...
            </p>
          )}
        </section>

        {/* Right: Players & teams */}
        <section className="lg:col-span-5 rounded-3xl bg-slate-950/65 backdrop-blur-md border border-white/10 p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-black text-white">
              Jugadores ({players.length}/10)
            </h2>
            {isHost && config.gameMode === 'TEAM' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onBalanceTeams}
                  className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Equilibrar</span>
                </button>
                {teams.length < 5 && (
                  <button
                    type="button"
                    onClick={() => onCreateTeam()}
                    aria-label="Añadir equipo"
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-200 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <ul className="divide-y divide-white/[0.07]">
            {players.map((p) => {
              const isMe = p.id === playerId;
              return (
                <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border border-white/15 shrink-0"
                      style={{ backgroundColor: `${p.color}22` }}
                    >
                      {p.avatar}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {p.name}
                        {isMe ? ' (tú)' : ''}
                      </p>
                      <p className="text-xs text-slate-400">
                        {p.isHost ? 'Anfitrión' : p.isManual ? 'Añadido manualmente' : p.isConnected ? 'Conectado' : 'Reconectando'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {config.gameMode === 'TEAM' && (
                      <select
                        disabled={!isHost}
                        value={p.teamId || ''}
                        onChange={(e) => onAssignTeam(p.id, e.target.value || null)}
                        aria-label={`Equipo de ${p.name}`}
                        className="min-h-[38px] px-2 rounded-lg bg-slate-900 border border-white/15 text-xs font-semibold text-white"
                      >
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    )}

                    {isHost && !p.isHost && (
                      <button
                        type="button"
                        onClick={() => onRemovePlayer(p.id)}
                        aria-label={`Eliminar a ${p.name}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {config.gameMode === 'TEAM' && (
            <div className="flex flex-wrap gap-3 pt-1">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="inline-flex items-center gap-2 text-xs font-bold text-slate-200"
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                  <span>{t.name}</span>
                  {isHost && teams.length > 2 && (
                    <button
                      type="button"
                      onClick={() => onDeleteTeam(t.id)}
                      aria-label={`Eliminar ${t.name}`}
                      className="text-slate-500 hover:text-rose-300 cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Add manual players for SHARED device mode */}
          {isHost && config.deviceMode === 'SHARED' && players.length < 10 && (
            <form onSubmit={handleAddPlayer} className="pt-2 flex gap-2">
              <input
                type="text"
                maxLength={24}
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Añadir jugador..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/40 text-cyan-100 text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                Añadir
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
