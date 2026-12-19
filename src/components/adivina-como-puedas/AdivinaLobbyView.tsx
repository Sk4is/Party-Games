import React, { useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Play,
  Plus,
  Settings2,
  Shuffle,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  ACP_CATEGORIES,
  ACP_DEFAULT_TURN_DURATIONS,
  ACP_MAX_TEAMS,
  ACP_MAX_TURN_DURATION,
  ACP_MIN_TEAMS,
  ACP_MIN_TURN_DURATION,
  ACP_TEAM_COLORS,
  AcpCategoryId,
  AcpClueModeConfig,
  AcpConfig,
  AcpRoomState,
} from '../../types/adivinaComoPuedas';
import { validateCanStartMatch } from '../../data/adivinaComoPuedas/engine';

interface AdivinaLobbyViewProps {
  room: AcpRoomState;
  playerId: string;
  isHost: boolean;
  onUpdateConfig: (patch: Partial<AcpConfig>) => void;
  onAddManualPlayer: (name: string, teamId?: string) => void;
  onRemovePlayer: (targetId: string) => void;
  onRenamePlayer: (targetId: string, name: string) => void;
  onAssignPlayerTeam: (targetId: string, teamId: string) => void;
  onCreateTeam: () => void;
  onDeleteTeam: (teamId: string) => void;
  onUpdateTeam: (teamId: string, patch: { name?: string; color?: string }) => void;
  onBalanceTeams: () => void;
  onStartGame: () => void;
  onPreviewBuzzer: () => Promise<boolean>;
}

const CLUE_MODE_OPTIONS: Array<{ id: AcpClueModeConfig; label: string; icon: string; desc: string }> = [
  { id: 'DESCRIBIR', label: 'Describir', icon: '🗣️', desc: 'Solo palabras' },
  { id: 'MIMICA', label: 'Mímica', icon: '🤸', desc: 'Solo gestos' },
  { id: 'ONOMATOPEYAS', label: 'Onomatopeyas', icon: '🔊', desc: 'Solo sonidos' },
  { id: 'ALEATORIO', label: 'Aleatorio', icon: '🎲', desc: 'Cambia cada palabra' },
];

export const AdivinaLobbyView: React.FC<AdivinaLobbyViewProps> = ({
  room,
  playerId,
  isHost,
  onUpdateConfig,
  onAddManualPlayer,
  onRemovePlayer,
  onRenamePlayer,
  onAssignPlayerTeam,
  onCreateTeam,
  onDeleteTeam,
  onUpdateTeam,
  onBalanceTeams,
  onStartGame,
  onPreviewBuzzer,
}) => {
  const [activeTab, setActiveTab] = useState<'teams' | 'settings'>('teams');
  const [copied, setCopied] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerTeamId, setNewPlayerTeamId] = useState<string>(room.teams[0]?.id ?? '');
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingPlayerName, setEditingPlayerName] = useState('');
  const [customRounds, setCustomRounds] = useState<string>(String(room.config.totalRounds));
  const [customDuration, setCustomDuration] = useState<string>(String(room.config.turnDurationSeconds));

  const startCheck = validateCanStartMatch(room.players, room.teams, room.config);

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayerName.trim();
    if (!clean) return;
    const targetTeam = room.teams.some((t) => t.id === newPlayerTeamId)
      ? newPlayerTeamId
      : room.teams[0]?.id;
    onAddManualPlayer(clean, targetTeam);
    setNewPlayerName('');
  };

  const toggleCategory = (catId: AcpCategoryId) => {
    if (!isHost) return;
    const current = room.config.selectedCategories;
    if (current.includes(catId)) {
      if (current.length <= 1) return; // Keep at least 1 category
      onUpdateConfig({ selectedCategories: current.filter((c) => c !== catId) });
    } else {
      onUpdateConfig({ selectedCategories: [...current, catId] });
    }
  };

  const applyRounds = (raw: string) => {
    setCustomRounds(raw);
    const num = Math.round(Number(raw));
    if (Number.isFinite(num) && num >= 1 && num <= 100) {
      onUpdateConfig({ totalRounds: num });
    }
  };

  const applyDuration = (raw: string) => {
    setCustomDuration(raw);
    const num = Math.round(Number(raw));
    if (Number.isFinite(num) && num >= ACP_MIN_TURN_DURATION && num <= ACP_MAX_TURN_DURATION) {
      onUpdateConfig({ turnDurationSeconds: num });
    }
  };

  return (
    <div className="flex-1 flex flex-col px-4 pt-3 pb-28 max-w-5xl mx-auto w-full gap-4">
      {/* Room Code + Device Mode Header */}
      <div className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Código de sala
            </p>
            <div className="flex items-center gap-2.5 mt-0.5">
              <span className="font-display text-3xl sm:text-4xl tracking-[0.16em] text-amber-300 tabular-nums">
                {room.code}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label="Copiar código"
                className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>
        </div>

        {/* Device Mode Switch */}
        <div className="flex flex-col sm:items-end gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Modo de juego
          </span>
          <div className="inline-flex p-1 rounded-2xl bg-slate-950/75 border border-white/10">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onUpdateConfig({ deviceMode: 'SHARED' })}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-default whitespace-nowrap ${
                room.config.deviceMode === 'SHARED'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mismo dispositivo
            </button>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onUpdateConfig({ deviceMode: 'MULTI' })}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-default whitespace-nowrap ${
                room.config.deviceMode === 'MULTI'
                  ? 'bg-violet-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              Varios dispositivos
            </button>
          </div>
        </div>
      </div>

      {/* Summary line */}
      <div className="flex items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm text-slate-300 px-1 flex-wrap">
        <span>{room.players.length} jugadores</span>
        <span>·</span>
        <span>{room.teams.length} equipos</span>
        <span>·</span>
        <span>{room.config.totalRounds} rondas</span>
        <span>·</span>
        <span>{room.config.turnDurationSeconds}s por turno</span>
        <span>·</span>
        <span>{room.config.selectedCategories.length} categorías</span>
      </div>

      {/* Section Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/80 border border-white/10 max-w-md">
        <button
          type="button"
          onClick={() => setActiveTab('teams')}
          className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'teams' ? 'bg-white text-slate-950 shadow' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          Equipos y jugadores
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'settings' ? 'bg-white text-slate-950 shadow' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          Ajustes
        </button>
      </div>

      {/* TAB 1: TEAMS & PLAYERS */}
      {activeTab === 'teams' && (
        <div className="space-y-4">
          {isHost && (
            <div className="rounded-3xl bg-slate-900/75 border border-white/10 p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              {/* Add Manual Player (useful in SHARED mode or mixed play) */}
              <form onSubmit={handleAddManual} className="flex flex-1 flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder="Añadir jugador por nombre..."
                  className="flex-1 min-w-[160px] min-h-[44px] px-3.5 rounded-xl bg-slate-950/80 border border-white/10 focus:border-amber-400 focus:outline-none text-sm text-white placeholder-slate-500 font-medium"
                />
                <select
                  value={newPlayerTeamId || room.teams[0]?.id || ''}
                  onChange={(e) => setNewPlayerTeamId(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-slate-200 font-semibold focus:outline-none"
                >
                  {room.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!newPlayerName.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  Añadir
                </button>
              </form>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onBalanceTeams}
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Equilibrar
                </button>
                <button
                  type="button"
                  disabled={room.teams.length >= ACP_MAX_TEAMS}
                  onClick={onCreateTeam}
                  className="min-h-[44px] px-3.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 disabled:opacity-40 text-violet-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Equipo
                </button>
              </div>
            </div>
          )}

          {/* Teams Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {room.teams.map((team) => {
              const members = room.players.filter((p) => p.teamId === team.id);
              const isEditingThis = editingTeamId === team.id;

              return (
                <div
                  key={team.id}
                  className="rounded-3xl bg-slate-900/80 border border-white/10 overflow-hidden flex flex-col"
                >
                  {/* Team Header */}
                  <div
                    className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/10"
                    style={{ backgroundColor: `${team.color}18` }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                      {isEditingThis ? (
                        <form
                          className="flex items-center gap-1.5 flex-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (editingTeamName.trim()) {
                              onUpdateTeam(team.id, { name: editingTeamName.trim() });
                            }
                            setEditingTeamId(null);
                          }}
                        >
                          <input
                            type="text"
                            maxLength={24}
                            value={editingTeamName}
                            autoFocus
                            onChange={(e) => setEditingTeamName(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-slate-950 border border-white/25 text-sm text-white font-bold"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            OK
                          </button>
                        </form>
                      ) : (
                        <h3 className="font-extrabold text-white truncate">
                          {team.name}
                          <span className="ml-2 text-xs font-semibold text-slate-400 tabular-nums">
                            ({members.length})
                          </span>
                        </h3>
                      )}
                    </div>

                    {isHost && !isEditingThis && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTeamId(team.id);
                            setEditingTeamName(team.name);
                          }}
                          aria-label={`Renombrar ${team.name}`}
                          className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {room.teams.length > ACP_MIN_TEAMS && (
                          <button
                            type="button"
                            onClick={() => onDeleteTeam(team.id)}
                            aria-label={`Eliminar ${team.name}`}
                            className="p-2 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick team color dots for host */}
                  {isHost && (
                    <div className="px-4 py-2 flex items-center gap-1.5 border-b border-white/5 bg-slate-950/35">
                      {ACP_TEAM_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onUpdateTeam(team.id, { color: c.hex })}
                          aria-label={`Color ${c.name}`}
                          className={`w-5 h-5 rounded-full cursor-pointer transition ${
                            team.color === c.hex ? 'ring-2 ring-white scale-110' : 'opacity-65 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Roster */}
                  <div className="p-3 space-y-2 flex-1">
                    {members.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">
                        Sin jugadores asignados todavía
                      </p>
                    ) : (
                      members.map((player) => {
                        const isMe = player.id === playerId;
                        const isRenamingThis = editingPlayerId === player.id;
                        return (
                          <div
                            key={player.id}
                            className="flex items-center justify-between gap-2 rounded-2xl bg-slate-950/60 border border-white/5 px-3 py-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="text-lg shrink-0">{player.avatar}</span>
                              {isRenamingThis ? (
                                <form
                                  className="flex items-center gap-1.5 flex-1"
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    if (editingPlayerName.trim()) {
                                      onRenamePlayer(player.id, editingPlayerName.trim());
                                    }
                                    setEditingPlayerId(null);
                                  }}
                                >
                                  <input
                                    type="text"
                                    maxLength={24}
                                    value={editingPlayerName}
                                    autoFocus
                                    onChange={(e) => setEditingPlayerName(e.target.value)}
                                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-900 border border-white/25 text-xs text-white"
                                  />
                                  <button
                                    type="submit"
                                    className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                                  >
                                    OK
                                  </button>
                                </form>
                              ) : (
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {player.name}
                                    {isMe && <span className="ml-1.5 text-[11px] text-amber-300">(tú)</span>}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {player.isHost ? 'Anfitrión' : player.isManual ? 'Dispositivo compartido' : player.isConnected ? 'Conectado' : 'Desconectado'}
                                  </p>
                                </div>
                              )}
                            </div>

                            {!isRenamingThis && (isHost || isMe) && (
                              <div className="flex items-center gap-1 shrink-0">
                                {isHost && room.teams.length > 1 && (
                                  <select
                                    value={player.teamId ?? ''}
                                    onChange={(e) => onAssignPlayerTeam(player.id, e.target.value)}
                                    aria-label={`Mover a ${player.name}`}
                                    className="h-8 px-1.5 rounded-lg bg-slate-900 border border-white/10 text-[11px] text-slate-200 max-w-[95px]"
                                  >
                                    {room.teams.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPlayerId(player.id);
                                    setEditingPlayerName(player.name);
                                  }}
                                  aria-label={`Renombrar a ${player.name}`}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {isHost && !player.isHost && (
                                  <button
                                    type="button"
                                    onClick={() => onRemovePlayer(player.id)}
                                    aria-label={`Eliminar a ${player.name}`}
                                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: GAME SETTINGS */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          {/* Clue Mode */}
          <section className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-3">
              Modo de pista
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CLUE_MODE_OPTIONS.map((opt) => {
                const selected = room.config.clueMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateConfig({ clueMode: opt.id })}
                    className={`rounded-2xl p-3 text-left border transition cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xl block mb-1">{opt.icon}</span>
                    <span className="font-bold text-sm block">{opt.label}</span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Categories */}
          <section className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                Categorías ({room.config.selectedCategories.length}/{ACP_CATEGORIES.length})
              </h3>
              {isHost && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig({ selectedCategories: ACP_CATEGORIES.map((c) => c.id) })
                  }
                  className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  Seleccionar todas
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ACP_CATEGORIES.map((cat) => {
                const selected = room.config.selectedCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => toggleCategory(cat.id)}
                    className={`min-h-[54px] rounded-2xl px-3.5 py-2.5 border text-left flex items-center gap-2.5 transition cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                        : 'bg-slate-950/60 border-white/10 text-slate-400 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xl shrink-0">{cat.emoji}</span>
                    <div className="min-w-0">
                      <span className="font-bold text-sm block truncate">{cat.label}</span>
                      <span className="text-[10px] text-slate-400 block truncate">{cat.description}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rounds, Timer & Scoring */}
          <section className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-2.5">
                Rondas totales (cada equipo juega 1 turno/ronda)
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {[3, 5, 7, 10].map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={!isHost}
                    onClick={() => applyRounds(String(r))}
                    className={`min-h-[42px] px-3.5 rounded-xl text-sm font-bold border tabular-nums cursor-pointer disabled:cursor-default ${
                      room.config.totalRounds === r
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950/70 text-slate-300 border-white/10'
                    }`}
                  >
                    {r}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!isHost}
                  value={customRounds}
                  onChange={(e) => applyRounds(e.target.value)}
                  className="w-20 min-h-[42px] px-3 rounded-xl bg-slate-950/80 border border-white/15 text-sm font-bold text-white text-center tabular-nums"
                />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-2.5">
                Duración del turno (segundos)
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {ACP_DEFAULT_TURN_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => applyDuration(String(sec))}
                    className={`min-h-[42px] px-3 rounded-xl text-sm font-bold border tabular-nums cursor-pointer disabled:cursor-default ${
                      room.config.turnDurationSeconds === sec
                        ? 'bg-violet-500 text-white border-violet-400'
                        : 'bg-slate-950/70 text-slate-300 border-white/10'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
                <input
                  type="number"
                  min={ACP_MIN_TURN_DURATION}
                  max={ACP_MAX_TURN_DURATION}
                  disabled={!isHost}
                  value={customDuration}
                  onChange={(e) => applyDuration(e.target.value)}
                  className="w-20 min-h-[42px] px-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm font-bold text-white text-center tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-2">
                Puntos por acierto
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                step={10}
                disabled={!isHost}
                value={room.config.pointsPerCorrect}
                onChange={(e) => onUpdateConfig({ pointsPerCorrect: Number(e.target.value) })}
                className="w-full max-w-[160px] min-h-[44px] px-3.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm font-bold text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.18em] text-slate-400 mb-2">
                Penalización por pasar (0 = sin castigo)
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                step={10}
                disabled={!isHost}
                value={room.config.skipPenalty}
                onChange={(e) => onUpdateConfig({ skipPenalty: Number(e.target.value) })}
                className="w-full max-w-[160px] min-h-[44px] px-3.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm font-bold text-white tabular-nums"
              />
            </div>
          </section>

          {/* Buzzer & Sound Settings */}
          <section className="rounded-3xl bg-slate-900/80 border border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                Sonido y bocina final
              </h3>
              <button
                type="button"
                onClick={() => void onPreviewBuzzer()}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Probar bocina
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <button
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateConfig({ soundEnabled: !room.config.soundEnabled })}
                className={`min-h-[46px] px-4 rounded-xl border font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default ${
                  room.config.soundEnabled
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-950/70 border-white/10 text-slate-400'
                }`}
              >
                {room.config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                {room.config.soundEnabled ? 'Sonidos activados' : 'Sonidos desactivados'}
              </button>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>Volumen bocina</span>
                  <span className="tabular-nums">{Math.round(room.config.buzzerVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!isHost}
                  value={room.config.buzzerVolume}
                  onChange={(e) => onUpdateConfig({ buzzerVolume: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <select
                  disabled={!isHost || room.config.deviceMode === 'SHARED'}
                  value={room.config.buzzerTarget}
                  onChange={(e) =>
                    onUpdateConfig({
                      buzzerTarget: e.target.value === 'CLUE_GIVER_ONLY' ? 'CLUE_GIVER_ONLY' : 'ALL_DEVICES',
                    })
                  }
                  className="w-full min-h-[46px] px-3 rounded-xl bg-slate-950/80 border border-white/15 text-xs font-bold text-slate-200 disabled:opacity-50"
                >
                  <option value="ALL_DEVICES">Bocina en todos los dispositivos</option>
                  <option value="CLUE_GIVER_ONLY">Bocina solo en el narrador</option>
                </select>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Sticky Bottom Start Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#070b14]/90 backdrop-blur-xl border-t border-white/10 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
          {!startCheck.ok ? (
            <p className="text-xs sm:text-sm font-semibold text-amber-300 text-center sm:text-left">
              {startCheck.reason}
            </p>
          ) : (
            <p className="text-xs sm:text-sm font-medium text-slate-300 text-center sm:text-left">
              {isHost
                ? 'Todo listo para empezar la partida.'
                : 'Esperando a que el anfitrión inicie la partida...'}
            </p>
          )}

          {isHost && (
            <button
              type="button"
              disabled={!startCheck.ok}
              onClick={onStartGame}
              className="w-full sm:w-auto min-h-[50px] px-8 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-black text-base tracking-wide inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              Empezar partida
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
