import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  T5I_DEFAULT_CONFIG,
  T5I_GAME_TYPE,
  T5I_WS_PATH,
  T5iClientMessage,
  T5iConfig,
  T5iDeviceMode,
  T5iPlayerPayload,
  T5iRoomState,
  T5iServerMessage,
} from '../types/top5Imposible';
import { normalizeT5iConfig } from '../data/top5Imposible/engine';
import { getGameWsUrl } from '../config/network';
import { createOnlineRoom, validateJoinOnlineRoom } from '../services/multiplayerRoomService';
import { sessionRecovery } from '../services/sessionRecovery';
import {
  connectWebSocketSafely,
  getBoundedBackoffDelay,
  safeCloseWebSocket,
  safeSendWebSocket,
} from '../utils/safeWebSocket';
import { createConnectionResilience, reportConnectionStatus } from '../utils/connectionResilience';

const PLAYER_ID_KEY = 'fam2play_t5i_player_id';
const CONFIG_PREFS_KEY = 'fam2play_t5i_config_prefs';
const RECONNECT_TOKEN_PREFIX = 'fam2play_t5i_token_';

function loadReconnectToken(code: string): string | undefined {
  if (typeof window === 'undefined' || !code) return undefined;
  try {
    return localStorage.getItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`) || undefined;
  } catch {
    return undefined;
  }
}

function saveReconnectToken(code: string, token: string): void {
  if (typeof window === 'undefined' || !code || !token) return;
  try {
    localStorage.setItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`, token);
  } catch {
    // ignore storage quota errors
  }
}

function clearReconnectToken(code?: string): void {
  if (typeof window === 'undefined' || !code) return;
  try {
    localStorage.removeItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`);
  } catch {
    // ignore
  }
}

export type T5iConnectionStatus = 'IDLE' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';

export interface T5iNotification {
  id: string;
  text: string;
  variant: 'info' | 'warning' | 'success';
}

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return `t5i_${Date.now()}`;
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated = `t5i_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `t5i_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadSavedConfigPrefs(): T5iConfig {
  if (typeof window === 'undefined') return T5I_DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(CONFIG_PREFS_KEY);
    if (!raw) return T5I_DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<T5iConfig>;
    return normalizeT5iConfig(T5I_DEFAULT_CONFIG, parsed).config;
  } catch {
    return T5I_DEFAULT_CONFIG;
  }
}

function saveConfigPrefs(config: T5iConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONFIG_PREFS_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function useTop5ImposibleSocket(initialRoomCode?: string | null) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomState, setRoomState] = useState<T5iRoomState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<T5iConnectionStatus>('IDLE');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notification, setNotification] = useState<T5iNotification | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnswerPending, setIsAnswerPending] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [savedConfigPrefs] = useState<T5iConfig>(() => loadSavedConfigPrefs());

  const socketRef = useRef<WebSocket | null>(null);
  const connectAbortRef = useRef<AbortController | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const manualLeaveRef = useRef(false);
  const unmountedRef = useRef(false);
  const inFlightEntryActionRef = useRef(false);
  const hasJoinedRoomRef = useRef(false);
  const reqSeqRef = useRef(0);

  const serverClockOffsetRef = useRef(0);
  const lastActivityRef = useRef(Date.now());
  const activeSessionRef = useRef<{ code: string; player?: T5iPlayerPayload; isReconnect: boolean } | null>(null);

  const showNotification = useCallback((notif: T5iNotification) => {
    setNotification(notif);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => {
      setNotification((prev) => (prev?.id === notif.id ? null : prev));
    }, 4200);
  }, []);

  const nextRequestId = useCallback(() => {
    reqSeqRef.current += 1;
    return `t5i_req_${Date.now()}_${reqSeqRef.current}`;
  }, []);

  const sendMessage = useCallback((msg: T5iClientMessage): boolean => {
    return safeSendWebSocket(socketRef.current, msg as unknown as Record<string, unknown>);
  }, []);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  }, []);

  const handleServerMessage = useCallback(
    (msg: T5iServerMessage) => {
      lastActivityRef.current = Date.now();
      switch (msg.type) {
        case 'SESSION_TOKEN': {
          saveReconnectToken(msg.code, msg.token);
          break;
        }
        case 'PONG': {
          if (typeof msg.clientSentAt === 'number') {
            const rtt = Math.max(0, Date.now() - msg.clientSentAt);
            const estimatedServerNow = msg.serverNow + rtt / 2;
            serverClockOffsetRef.current = estimatedServerNow - Date.now();
          } else {
            serverClockOffsetRef.current = msg.serverNow - Date.now();
          }
          break;
        }
        case 'ROOM_STATE': {
          const next = msg.state;
          if (typeof msg.serverNow === 'number') {
            const newOffset = msg.serverNow - Date.now();
            if (Math.abs(newOffset - serverClockOffsetRef.current) > 400 || serverClockOffsetRef.current === 0) {
              serverClockOffsetRef.current = newOffset;
            } else {
              serverClockOffsetRef.current = serverClockOffsetRef.current * 0.7 + newOffset * 0.3;
            }
          }
          if (next.hostId === playerId) {
            saveConfigPrefs(next.config);
          }
          hasJoinedRoomRef.current = true;
          setIsAnswerPending(false);
          setRoomState(next);
          setErrorMsg(null);
          sessionRecovery.saveActiveSession({
            gameType: T5I_GAME_TYPE,
            roomCode: next.code,
            playerId,
          });
          break;
        }
        case 'ANSWER_ACK': {
          setIsAnswerPending(false);
          if (!msg.accepted && msg.reason) {
            setErrorMsg(msg.reason);
          }
          break;
        }
        case 'NOTIFICATION': {
          showNotification({ id: msg.id, text: msg.text, variant: msg.variant });
          break;
        }
        case 'ERROR': {
          setIsAnswerPending(false);
          if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'PLAYER_NOT_FOUND' || msg.code === 'INVALID_RECONNECT_TOKEN') {
            clearReconnectToken(activeSessionRef.current?.code);
            activeSessionRef.current = null;
            sessionRecovery.clearActiveSession();
            clearTimers();
            setRoomState(null);
            setConnectionStatus('ERROR');
            reportConnectionStatus('idle');
          }
          setErrorMsg(msg.message);
          break;
        }
      }
    },
    [clearTimers, playerId, showNotification]
  );

  const openSocket = useCallback(
    async (session: { code: string; player?: T5iPlayerPayload; isReconnect: boolean }) => {
      if (unmountedRef.current || manualLeaveRef.current) return;

      activeSessionRef.current = session;
      clearTimers();
      connectAbortRef.current?.abort();
      const abortCtrl = new AbortController();
      connectAbortRef.current = abortCtrl;

      safeCloseWebSocket(socketRef.current, 'Reconnecting');
      socketRef.current = null;

      setConnectionStatus(reconnectAttemptRef.current > 0 ? 'RECONNECTING' : 'CONNECTING');
      const wsUrl = getGameWsUrl(T5I_WS_PATH, 'VITE_T5I_WS_URL');

      const scheduleReconnect = () => {
        if (unmountedRef.current || manualLeaveRef.current || !activeSessionRef.current) return;
        const delay = getBoundedBackoffDelay(reconnectAttemptRef.current);
        reconnectAttemptRef.current += 1;
        setConnectionStatus('RECONNECTING');
        reportConnectionStatus('reconnecting');
        if (reconnectAttemptRef.current >= 2) {
          setErrorMsg('Reconectando a la partida...');
        }
        reconnectTimerRef.current = setTimeout(() => {
          if (!unmountedRef.current && !manualLeaveRef.current && activeSessionRef.current) {
            const shouldReconnect =
              hasJoinedRoomRef.current ||
              activeSessionRef.current.isReconnect ||
              !activeSessionRef.current.player;
            void openSocket({ ...activeSessionRef.current, isReconnect: shouldReconnect });
          }
        }, delay);
      };

      try {
        const ws = await connectWebSocketSafely({
          url: wsUrl,
          signal: abortCtrl.signal,
          timeoutMs: 12000,
          onMessage: (event) => {
            try {
              const parsed = JSON.parse(String(event.data)) as T5iServerMessage;
              handleServerMessage(parsed);
            } catch {
              // Ignore malformed message
            }
          },
          onPostOpenClose: () => {
            if (socketRef.current === ws) {
              socketRef.current = null;
            }
            if (!manualLeaveRef.current && !unmountedRef.current && activeSessionRef.current) {
              scheduleReconnect();
            }
          },
        });

        if (abortCtrl.signal.aborted || unmountedRef.current) {
          safeCloseWebSocket(ws, 'Aborted after open');
          return;
        }

        socketRef.current = ws;
        reconnectAttemptRef.current = 0;
        lastActivityRef.current = Date.now();
        setConnectionStatus('CONNECTED');
        reportConnectionStatus('connected');
        setErrorMsg(null);

        if (session.isReconnect || !session.player) {
          safeSendWebSocket(ws, {
            type: 'RECONNECT',
            code: session.code,
            playerId,
            reconnectToken: loadReconnectToken(session.code),
          });
        } else {
          safeSendWebSocket(ws, {
            type: 'JOIN_ROOM',
            code: session.code,
            player: session.player,
          });
        }

        safeSendWebSocket(ws, { type: 'PING', clientSentAt: Date.now() });
        pingTimerRef.current = setInterval(() => {
          safeSendWebSocket(socketRef.current, { type: 'PING', clientSentAt: Date.now() });
        }, 12_000);
      } catch {
        if (!abortCtrl.signal.aborted && !manualLeaveRef.current && !unmountedRef.current) {
          scheduleReconnect();
        }
      }
    },
    [clearTimers, handleServerMessage, playerId]
  );

  // Synchronized countdown timer loop
  useEffect(() => {
    const endsAt =
      roomState?.phase === 'QUESTION_ACTIVE' ? roomState.activeRound?.endsAt ?? null : null;

    if (!endsAt) {
      setRemainingMs(0);
      return;
    }

    const updateTick = () => {
      const estimatedServerNow = Date.now() + serverClockOffsetRef.current;
      setRemainingMs(Math.max(0, endsAt - estimatedServerNow));
    };

    updateTick();
    const interval = setInterval(updateTick, 100);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        safeSendWebSocket(socketRef.current, { type: 'PING', clientSentAt: Date.now() });
        updateTick();
      }
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', updateTick);

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', updateTick);
    };
  }, [roomState?.phase, roomState?.activeRound?.endsAt, roomState?.activeRound?.roundId]);

  // Auto-reconnect on mount (React 19 StrictMode safe)
  useEffect(() => {
    unmountedRef.current = false;

    const candidateCode = initialRoomCode?.trim().toUpperCase();
    const savedSession = sessionRecovery.get(T5I_GAME_TYPE);
    const codeToResume = candidateCode || savedSession?.code;

    if (codeToResume) {
      manualLeaveRef.current = false;
      void openSocket({ code: codeToResume, isReconnect: true });
    }

    const cleanupResilience = createConnectionResilience({
      getSocket: () => socketRef.current,
      sendPing: () => {
        safeSendWebSocket(socketRef.current, { type: 'PING', clientSentAt: Date.now() });
      },
      getLastActivityTime: () => lastActivityRef.current,
      onReconnect: () => {
        if (!unmountedRef.current && !manualLeaveRef.current && activeSessionRef.current) {
          void openSocket({ ...activeSessionRef.current, isReconnect: true });
        }
      },
      logTag: '[RespuestaPopular]',
    });

    return () => {
      unmountedRef.current = true;
      cleanupResilience();
      clearTimers();
      connectAbortRef.current?.abort();
      if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
      safeCloseWebSocket(socketRef.current, 'Component unmounted');
      socketRef.current = null;
      reportConnectionStatus('idle');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = useCallback(
    async (profile: { name: string; avatar: string; color: string; deviceMode?: T5iDeviceMode }) => {
      if (inFlightEntryActionRef.current) return;
      inFlightEntryActionRef.current = true;
      setIsSubmitting(true);
      setErrorMsg(null);
      manualLeaveRef.current = false;
      unmountedRef.current = false;
      hasJoinedRoomRef.current = false;

      try {
        const player: T5iPlayerPayload = {
          id: playerId,
          name: profile.name.trim() || 'Anfitrión',
          avatar: profile.avatar || '🧠',
          color: profile.color || '#06b6d4',
        };
        const initialConfig: T5iConfig = profile.deviceMode
          ? { ...savedConfigPrefs, deviceMode: profile.deviceMode }
          : savedConfigPrefs;

        const created = await createOnlineRoom(T5I_GAME_TYPE, player, initialConfig);
        const roomCode = (created?.code || created?.roomCode || '').trim().toUpperCase();
        if (!roomCode) {
          throw new Error('El servidor no devolvió un código de sala válido.');
        }
        saveConfigPrefs(initialConfig);
        sessionRecovery.saveActiveSession({
          gameType: T5I_GAME_TYPE,
          roomCode,
          playerId,
        });
        await openSocket({ code: roomCode, player, isReconnect: false });
      } catch (err: any) {
        if (err?.name === 'AbortError' || err?.message === 'OPERATION_CANCELLED') {
          setErrorMsg('Conexión cancelada. Pulsa "Crear sala" para reintentar.');
        } else {
          setErrorMsg(err?.message || 'No se pudo crear la sala. Inténtalo de nuevo.');
        }
        setConnectionStatus('ERROR');
      } finally {
        inFlightEntryActionRef.current = false;
        setIsSubmitting(false);
      }
    },
    [openSocket, playerId, savedConfigPrefs]
  );

  const joinRoom = useCallback(
    async (roomCodeInput: string, profile: { name: string; avatar: string; color: string }) => {
      const cleanCode = roomCodeInput.trim().toUpperCase();
      if (!cleanCode) {
        setErrorMsg('Introduce un código de sala válido.');
        return;
      }
      if (inFlightEntryActionRef.current) return;
      inFlightEntryActionRef.current = true;
      setIsSubmitting(true);
      setErrorMsg(null);
      manualLeaveRef.current = false;
      unmountedRef.current = false;
      hasJoinedRoomRef.current = false;

      try {
        const player: T5iPlayerPayload = {
          id: playerId,
          name: profile.name.trim() || 'Jugador',
          avatar: profile.avatar || '⚡',
          color: profile.color || '#34d399',
        };
        const check = await validateJoinOnlineRoom(cleanCode, T5I_GAME_TYPE, player);
        if (!check.valid) {
          setErrorMsg(check.message || 'No se pudo acceder a la sala.');
          return;
        }
        sessionRecovery.saveActiveSession({
          gameType: T5I_GAME_TYPE,
          roomCode: cleanCode,
          playerId,
        });
        await openSocket({ code: cleanCode, player, isReconnect: false });
      } catch (err: any) {
        setErrorMsg(err?.message || 'Error al unirse a la sala.');
      } finally {
        inFlightEntryActionRef.current = false;
        setIsSubmitting(false);
      }
    },
    [openSocket, playerId]
  );

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    hasJoinedRoomRef.current = false;
    clearReconnectToken(activeSessionRef.current?.code);
    activeSessionRef.current = null;
    clearTimers();
    connectAbortRef.current?.abort();
    safeSendWebSocket(socketRef.current, { type: 'LEAVE_ROOM' });
    safeCloseWebSocket(socketRef.current, 'User left room');
    socketRef.current = null;
    sessionRecovery.clearActiveSession();
    setRoomState(null);
    setConnectionStatus('IDLE');
    reportConnectionStatus('idle');
    setErrorMsg(null);
    setIsAnswerPending(false);
  }, [clearTimers]);

  const actions = useMemo(
    () => ({
      updateConfig: (config: Partial<T5iConfig>) =>
        sendMessage({ type: 'UPDATE_CONFIG', config, requestId: nextRequestId() }),
      addManualPlayer: (name: string, teamId?: string, avatar?: string) =>
        sendMessage({ type: 'ADD_MANUAL_PLAYER', name, teamId, avatar, requestId: nextRequestId() }),
      removePlayer: (targetId: string) =>
        sendMessage({ type: 'REMOVE_PLAYER', playerId: targetId, requestId: nextRequestId() }),
      renamePlayer: (targetId: string, name: string) =>
        sendMessage({ type: 'RENAME_PLAYER', playerId: targetId, name, requestId: nextRequestId() }),
      assignPlayerTeam: (targetId: string, teamId: string | null) =>
        sendMessage({ type: 'ASSIGN_PLAYER_TEAM', playerId: targetId, teamId, requestId: nextRequestId() }),
      createTeam: (name?: string, color?: string) =>
        sendMessage({ type: 'CREATE_TEAM', name, color, requestId: nextRequestId() }),
      deleteTeam: (teamId: string) =>
        sendMessage({ type: 'DELETE_TEAM', teamId, requestId: nextRequestId() }),
      updateTeam: (teamId: string, patch: { name?: string; color?: string }) =>
        sendMessage({ type: 'UPDATE_TEAM', teamId, ...patch, requestId: nextRequestId() }),
      balanceTeams: () => sendMessage({ type: 'BALANCE_TEAMS', requestId: nextRequestId() }),
      transferHost: (targetPlayerId: string) =>
        sendMessage({ type: 'TRANSFER_HOST', targetPlayerId, requestId: nextRequestId() }),
      startGame: () => sendMessage({ type: 'START_GAME', requestId: nextRequestId() }),
      beginSharedTurn: (roundId: string, targetPlayerId: string) =>
        sendMessage({ type: 'BEGIN_SHARED_TURN', roundId, playerId: targetPlayerId, requestId: nextRequestId() }),
      submitAnswer: (roundId: string, text: string, forPlayerId?: string) => {
        setIsAnswerPending(true);
        const sent = sendMessage({
          type: 'SUBMIT_ANSWER',
          roundId,
          text,
          forPlayerId,
          requestId: nextRequestId(),
        });
        if (!sent) setIsAnswerPending(false);
        return sent;
      },
      skipRevealAnimation: (roundId: string) =>
        sendMessage({ type: 'SKIP_REVEAL_ANIMATION', roundId, requestId: nextRequestId() }),
      nextRound: () => sendMessage({ type: 'NEXT_ROUND', requestId: nextRequestId() }),
      endMatch: () => sendMessage({ type: 'END_MATCH', requestId: nextRequestId() }),
      playAgain: () => sendMessage({ type: 'PLAY_AGAIN', requestId: nextRequestId() }),
      returnToLobby: () => sendMessage({ type: 'RETURN_TO_LOBBY', requestId: nextRequestId() }),
    }),
    [nextRequestId, sendMessage]
  );

  const isHost = Boolean(roomState && roomState.hostId === playerId);
  const currentPlayer = useMemo(
    () => roomState?.players.find((p) => p.id === playerId) ?? null,
    [roomState?.players, playerId]
  );

  return {
    playerId,
    currentPlayer,
    isHost,
    roomState,
    connectionStatus,
    errorMsg,
    clearError: () => setErrorMsg(null),
    notification,
    clearNotification: () => setNotification(null),
    isSubmitting,
    isAnswerPending,
    remainingMs,
    savedConfigPrefs,
    createRoom,
    joinRoom,
    leaveRoom,
    actions,
  };
}
