import React from 'react';
import { EyeOff, Play, RefreshCw, Smartphone, Users, AlertTriangle, Trophy, SlidersHorizontal } from 'lucide-react';
import { AcpRoomState } from '../../types/adivinaComoPuedas';

interface AdivinaPreparationViewProps {
  room: AcpRoomState;
  isHost: boolean;
  onStartTurn: (turnId: string) => void;
  onReplaceClueGiver: (turnId: string) => void;
  onEndMatch?: () => void;
  onReturnToLobby?: () => void;
}

export const AdivinaPreparationView: React.FC<AdivinaPreparationViewProps> = ({
  room,
  isHost,
  onStartTurn,
  onReplaceClueGiver,
  onEndMatch,
  onReturnToLobby,
}) => {
  const turn = room.currentTurn;
  if (!turn) return null;

  const team = room.teams.find((t) => t.id === turn.teamId);
  const teamColor = team?.color ?? '#3b82f6';
  const teamName = team?.name ?? 'Equipo';
  const isShared = room.config.deviceMode === 'SHARED';
  const isAuthorized = Boolean(turn.isAuthorizedClueGiver);
  const formattedSeconds = `${turn.durationSeconds}s`;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-2xl mx-auto w-full">
      {/* Round & turn progress metadata */}
      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-slate-300 mb-5 flex-wrap">
        <span>Ronda {turn.roundNumber} de {room.config.totalRounds}</span>
        <span>·</span>
        <span className="tabular-nums">Turno {turn.turnNumberInMatch} de {turn.totalTurnsInMatch}</span>
        <span>·</span>
        <span className="tabular-nums">{formattedSeconds}</span>
      </div>

      {/* Main Preparation Card */}
      <div
        className="w-full rounded-3xl bg-slate-900/85 border border-white/10 backdrop-blur-xl p-6 sm:p-8 text-center shadow-2xl relative overflow-hidden"
        style={{
          boxShadow: `0 25px 60px -15px ${teamColor}35`,
        }}
      >
        <div
          className="h-1.5 w-full absolute top-0 left-0"
          style={{ backgroundColor: teamColor }}
        />

        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">
          Preparación del turno
        </p>

        <h2
          className="font-display text-3xl sm:text-4xl tracking-wide leading-tight mb-3"
          style={{ color: teamColor }}
        >
          Turno del {teamName}
        </h2>

        {/* Clue giver spotlight */}
        <div className="my-6 inline-flex flex-col items-center">
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl border-2 mb-3 shadow-lg"
            style={{
              backgroundColor: `${teamColor}22`,
              borderColor: `${teamColor}88`,
            }}
          >
            {turn.clueGiverAvatar}
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-white">
            Le toca a {turn.clueGiverName}
          </p>
          {isShared ? (
            <p className="mt-1.5 text-sm sm:text-base text-amber-200 inline-flex items-center gap-1.5 font-medium">
              <Smartphone className="w-4 h-4 shrink-0" />
              Entrega el dispositivo a {turn.clueGiverName}.
            </p>
          ) : isAuthorized ? (
            <p className="mt-1.5 text-sm sm:text-base text-emerald-300 font-medium">
              Eres quien da las pistas. Cuando tu equipo esté listo, pulsa Continuar.
            </p>
          ) : (
            <p className="mt-1.5 text-sm sm:text-base text-slate-300 font-medium">
              Esperando a que {turn.clueGiverName} pulse Continuar para empezar.
            </p>
          )}
        </div>

        {/* Disconnected clue giver warning in MULTI mode */}
        {!isShared && turn.clueGiverDisconnected && (
          <div className="mb-5 rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-amber-100 text-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              {turn.clueGiverName} está desconectado ahora mismo.
            </span>
            {isHost && (
              <button
                type="button"
                onClick={() => onReplaceClueGiver(turn.turnId)}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Cambiar narrador
              </button>
            )}
          </div>
        )}

        {/* Hidden Secret Word Preview */}
        <div className="mx-auto max-w-sm rounded-2xl bg-slate-950/75 border border-dashed border-white/15 py-5 px-4 mb-6">
          <EyeOff className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-200">
            Palabra secreta oculta
          </p>
          <p className="text-xs text-slate-400 mt-1">
            El reloj ({formattedSeconds}) empezará al pulsar Continuar.
          </p>
        </div>

        {/* Primary Action or Graceful Pool Exhaustion Notice */}
        {room.poolExhausted ? (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 p-5 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-400/20 text-amber-300 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <p className="text-base sm:text-lg font-extrabold text-amber-100">
                No quedan palabras nuevas compatibles
              </p>
              <p className="text-xs sm:text-sm text-amber-100/85 max-w-md mx-auto leading-relaxed">
                {room.poolExhaustedMessage ??
                  'Todas las palabras compatibles con la configuración actual ya han salido en esta partida. Para garantizar que no se repita ninguna respuesta, no se volverán a reutilizar.'}
              </p>
            </div>

            {isHost ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                {onEndMatch && (
                  <button
                    type="button"
                    onClick={onEndMatch}
                    className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Trophy className="w-4 h-4" />
                    Finalizar partida
                  </button>
                )}
                {onReturnToLobby && (
                  <button
                    type="button"
                    onClick={onReturnToLobby}
                    className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Cambiar configuración
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs font-semibold text-amber-200/90">
                Esperando a que el anfitrión finalice la partida o ajuste las categorías.
              </p>
            )}
          </div>
        ) : isAuthorized ? (
          <button
            type="button"
            onClick={() => onStartTurn(turn.turnId)}
            className="w-full max-w-sm mx-auto min-h-[58px] rounded-2xl text-slate-950 font-black text-lg tracking-wide inline-flex items-center justify-center gap-2.5 shadow-xl transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
            style={{ backgroundColor: teamColor === '#3b82f6' ? '#60a5fa' : teamColor }}
          >
            <Play className="w-5 h-5 fill-current" />
            Continuar
          </button>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 font-semibold text-sm">
              <Users className="w-4 h-4" />
              Prepárate para adivinar con tu equipo
            </div>
            {isHost && !isShared && !turn.clueGiverDisconnected && (
              <button
                type="button"
                onClick={() => onReplaceClueGiver(turn.turnId)}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Cambiar narrador
              </button>
            )}
          </div>
        )}
      </div>

      {/* Upcoming Team & Quick Scoreboard */}
      <div className="w-full mt-5 flex flex-col gap-3">
        {turn.nextTeamName && (
          <p className="text-center text-xs sm:text-sm text-slate-400">
            Después jugará: <span className="font-bold text-slate-200">{turn.nextTeamName}</span>
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {room.teams.map((t) => {
            const isCurrent = t.id === turn.teamId;
            return (
              <div
                key={t.id}
                className={`rounded-2xl px-3 py-2.5 border transition ${
                  isCurrent
                    ? 'bg-slate-900/95 border-white/25'
                    : 'bg-slate-900/50 border-white/5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                  <span className="text-xs font-bold text-slate-200 truncate">{t.name}</span>
                </div>
                <p className="text-lg font-black text-white tabular-nums mt-0.5">{t.score}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
