import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  QD_DEFAULT_CONFIG,
  QD_GAME_TYPE,
  QD_WS_PATH,
  type QdClientMessage,
  type QdConfig,
  type QdPlayerPayload,
  type QdRoomState,
  type QdServerMessage,
} from '../types/queDirias';
import { getGameWsUrl } from '../config/network';
import { createOnlineRoom, validateJoinOnlineRoom } from '../services/multiplayerRoomService';
import { sessionRecovery } from '../services/sessionRecovery';
import {
  connectWebSocketSafely,
  getBoundedBackoffDelay,
  safeCloseWebSocket,
  safeSendWebSocket,
} from '../utils/safeWebSocket';
import { reportConnectionStatus } from '../utils/connectionResilience';

const PLAYER_ID_KEY = 'fam2play_qd_player_id';
const PLAYER_NAME_KEY = 'fam2play_qd_player_name';
const PLAYER_COLOR_KEY = 'fam2play_qd_player_color';
const PLAYER_AVATAR_KEY = 'fam2play_qd_player_avatar';
const RECONNECT_TOKEN_PREFIX = 'fam2play_qd_token_';

export interface QdNotification {
  id: string;
  text: string;
  variant: 'info' | 'warning' | 'success';
}

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return `qd_${Date.now()}`;
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated = `qd_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `qd_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadToken(code: string): string | undefined {
  if (typeof window === 'undefined' || !code) return undefined;
  try {
    return localStorage.getItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`) || undefined;
  } catch {
    return undefined;
  }
}

function saveToken(code: string, token: string): void {
  if (typeof window === 'undefined' || !code || !token) return;
  try {
    localStorage.setItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`, token);
  } catch {
    // ignore
  }
}

export function loadSavedQdProfile(): { name: string; color: string; avatar: string } {
  if (typeof window === 'undefined') return { name: '', color: '#a855f7', avatar: '⚡' };
  try {
    return {
      name: localStorage.getItem(PLAYER_NAME_KEY) || '',
      color: localStorage.getItem(PLAYER_COLOR_KEY) || '#a855f7',
      avatar: localStorage.getItem(PLAYER_AVATAR_KEY) || '⚡',
    };
  } catch {
    return { name: '', color: '#a855f7', avatar: '⚡' };
  }
}

export function saveQdProfile(name: string, color: string, avatar: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim());
    localStorage.setItem(PLAYER_COLOR_KEY, color);
    localStorage.setItem(PLAYER_AVATAR_KEY, avatar);
  } catch {
    // ignore
  }
}

export function useQueDiriasSocket(initialRoomCode?: string | null) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomState, setRoomState] = useState<QdRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notification, setNotification] = useState<QdNotification | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<number | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const connectAbortRef = useRef<AbortController | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const manualLeaveRef = useRef(false);
  const unmountedRef = useRef(false);
  const reqSeqRef = useRef(0);
  const activeSessionRef = useRef<{ code: string; player: QdPlayerPayload } | null>(null);
  const lastRoundRef = useRef<number>(0);

  const makeReqId = useCallback((prefix: string) => {
    reqSeqRef.current += 1;
    return `${prefix}_${Date.now()}_${reqSeqRef.current}`;
  }, []);

  const showNotification = useCallback((notif: QdNotification) => {
    setNotification(notif);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => {
      setNotification((prev) => (prev?.id === notif.id ? null : prev));
    }, 4200);
  }, []);

  const sendMessage = useCallback((msg: QdClientMessage): boolean => {
    return safeSendWebSocket(socketRef.current, msg);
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

  const connectSocket = useCallback(
    (code: string, player: QdPlayerPayload, isReconnect = false) => {
      if (unmountedRef.current) return;
      manualLeaveRef.current = false;
      activeSessionRef.current = { code, player };
      if (connectAbortRef.current) connectAbortRef.current.abort();
      const abortCtrl = new AbortController();
      connectAbortRef.current = abortCtrl;
      if (socketRef.current) {
        safeCloseWebSocket(socketRef.current);
        socketRef.current = null;
      }

      const wsUrl = getGameWsUrl(QD_WS_PATH, 'VITE_QD_WS_URL');
      if (isReconnect) {
        reportConnectionStatus('reconnecting');
      } else {
        setIsConnecting(true);
      }

      const scheduleReconnect = () => {
        if (unmountedRef.current || manualLeaveRef.current || abortCtrl.signal.aborted) return;
        const sess = activeSessionRef.current;
        if (!sess) return;
        reportConnectionStatus('reconnecting');
        reconnectAttemptRef.current += 1;
        const delay = getBoundedBackoffDelay(reconnectAttemptRef.current);
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          if (!unmountedRef.current && !manualLeaveRef.current && activeSessionRef.current) {
            connectSocket(sess.code, sess.player, true);
          }
        }, delay);
      };

      void connectWebSocketSafely({
        url: wsUrl,
        signal: abortCtrl.signal,
        onMessage: (event) => {
          let msg: QdServerMessage;
          try {
            msg = JSON.parse(String(event.data));
          } catch {
            return;
          }

          if (msg.type === 'PONG') {
            const now = Date.now();
            const rtt = typeof msg.ts === 'number' ? Math.max(0, now - msg.ts) : 0;
            setServerOffsetMs(msg.serverTime + rtt / 2 - now);
            return;
          }

          if (msg.type === 'STATE_SYNC') {
            if (msg.reconnectToken) saveToken(msg.state.code, msg.reconnectToken);
            if (msg.state.serverTime) {
              setServerOffsetMs(msg.state.serverTime - Date.now());
            }
            if (msg.state.currentRound !== lastRoundRef.current || msg.state.phase !== 'QUESTION') {
              lastRoundRef.current = msg.state.currentRound;
              if (msg.state.phase !== 'QUESTION' || msg.state.mySubmittedChoice === null) {
                setPendingChoice(null);
              }
              setIsSubmittingAnswer(false);
            }
            if (msg.state.mySubmittedChoice !== null) {
              setPendingChoice(msg.state.mySubmittedChoice);
              setIsSubmittingAnswer(false);
            }
            setRoomState(msg.state);
            sessionRecovery.saveActiveSession({
              gameType: QD_GAME_TYPE,
              roomCode: msg.state.code,
              playerId: player.id,
            });
            return;
          }

          if (msg.type === 'ANSWER_ACK') {
            setPendingChoice(msg.optionIndex);
            setIsSubmittingAnswer(false);
            return;
          }

          if (msg.type === 'NOTIFICATION') {
            showNotification({ id: msg.id, text: msg.text, variant: msg.variant });
            return;
          }

          if (msg.type === 'ERROR') {
            setIsConnecting(false);
            setIsSubmittingAnswer(false);
            if (msg.code === 'ROOM_NOT_FOUND') {
              sessionRecovery.clearActiveSession();
              manualLeaveRef.current = true;
              setRoomState(null);
            }
            setErrorMsg(msg.message);
          }
        },
        onPostOpenClose: () => {
          socketRef.current = null;
          if (pingTimerRef.current) {
            clearInterval(pingTimerRef.current);
            pingTimerRef.current = null;
          }
          scheduleReconnect();
        },
      })
        .then((ws) => {
          if (abortCtrl.signal.aborted || unmountedRef.current || manualLeaveRef.current) {
            safeCloseWebSocket(ws);
            return;
          }
          socketRef.current = ws;
          reconnectAttemptRef.current = 0;
          setIsConnecting(false);
          setErrorMsg(null);
          reportConnectionStatus('connected');

          safeSendWebSocket(ws, {
            type: 'JOIN_ROOM',
            code,
            player,
            reconnectToken: loadToken(code),
            requestId: makeReqId('join'),
          });

          if (pingTimerRef.current) clearInterval(pingTimerRef.current);
          pingTimerRef.current = setInterval(() => {
            safeSendWebSocket(socketRef.current, { type: 'PING', ts: Date.now() });
          }, 15000);
        })
        .catch(() => {
          if (abortCtrl.signal.aborted || unmountedRef.current || manualLeaveRef.current) return;
          setIsConnecting(false);
          if (!isReconnect) {
            setErrorMsg('No se pudo conectar con la sala. Comprueba tu conexión.');
          }
          scheduleReconnect();
        });
    },
    [makeReqId, showNotification]
  );

  // Auto-rejoin when restored from URL/session recovery
  useEffect(() => {
    unmountedRef.current = false;
    if (initialRoomCode) {
      const saved = loadSavedQdProfile();
      if (saved.name.trim()) {
        connectSocket(
          initialRoomCode.toUpperCase().trim(),
          { id: playerId, name: saved.name.trim(), color: saved.color, avatar: saved.avatar },
          true
        );
      }
    }
    return () => {
      unmountedRef.current = true;
      clearTimers();
      if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
      if (connectAbortRef.current) connectAbortRef.current.abort();
      if (socketRef.current) {
        safeCloseWebSocket(socketRef.current);
        socketRef.current = null;
      }
    };
  }, [initialRoomCode, playerId, connectSocket, clearTimers]);

  const createRoom = useCallback(
    async (profile: { name: string; color: string; avatar: string }, initialConfig?: Partial<QdConfig>) => {
      setErrorMsg(null);
      setIsConnecting(true);
      const cleanName = profile.name.trim() || 'Anfitrión';
      saveQdProfile(cleanName, profile.color, profile.avatar);
      const player = { id: playerId, name: cleanName, color: profile.color, avatar: profile.avatar };

      try {
        const res = await createOnlineRoom(QD_GAME_TYPE, player, initialConfig ?? QD_DEFAULT_CONFIG);
        const code = res.roomCode || res.code;
        if (!code) {
          setIsConnecting(false);
          setErrorMsg('No se pudo crear la sala.');
          return false;
        }
        connectSocket(code, player, false);
        return true;
      } catch (err: any) {
        setIsConnecting(false);
        setErrorMsg(err?.message || 'No se pudo crear la sala.');
        return false;
      }
    },
    [playerId, connectSocket]
  );

  const joinRoom = useCallback(
    async (rawCode: string, profile: { name: string; color: string; avatar: string }) => {
      const code = rawCode.toUpperCase().trim();
      if (!code) {
        setErrorMsg('Introduce un código de sala.');
        return false;
      }
      setErrorMsg(null);
      setIsConnecting(true);
      const cleanName = profile.name.trim() || 'Jugador';
      saveQdProfile(cleanName, profile.color, profile.avatar);
      const player = { id: playerId, name: cleanName, color: profile.color, avatar: profile.avatar };

      try {
        const check = await validateJoinOnlineRoom(code, QD_GAME_TYPE, player);
        if (!check.valid) {
          setIsConnecting(false);
          setErrorMsg(check.message || 'No se pudo entrar a la sala.');
          return false;
        }
        connectSocket(code, player, false);
        return true;
      } catch (err: any) {
        setIsConnecting(false);
        setErrorMsg(err?.message || 'No se pudo verificar el código de sala.');
        return false;
      }
    },
    [playerId, connectSocket]
  );

  const updateConfig = useCallback(
    (patch: Partial<QdConfig>) => {
      sendMessage({ type: 'UPDATE_CONFIG', config: patch, requestId: makeReqId('cfg') });
    },
    [sendMessage, makeReqId]
  );

  const startGame = useCallback(() => {
    setErrorMsg(null);
    sendMessage({ type: 'START_GAME', requestId: makeReqId('start') });
  }, [sendMessage, makeReqId]);

  const submitAnswer = useCallback(
    (optionIndex: 0 | 1) => {
      if (!roomState || roomState.phase !== 'QUESTION') return;
      if (pendingChoice !== null || roomState.mySubmittedChoice !== null || isSubmittingAnswer) return;
      setPendingChoice(optionIndex);
      setIsSubmittingAnswer(true);
      const ok = sendMessage({
        type: 'SUBMIT_ANSWER',
        roundNumber: roomState.currentRound,
        optionIndex,
        requestId: makeReqId('ans'),
      });
      if (!ok) {
        setIsSubmittingAnswer(false);
        setPendingChoice(null);
      }
    },
    [roomState, pendingChoice, isSubmittingAnswer, sendMessage, makeReqId]
  );

  const nextQuestion = useCallback(() => {
    if (!roomState || roomState.phase !== 'REVEAL') return;
    sendMessage({ type: 'NEXT_QUESTION', roundNumber: roomState.currentRound, requestId: makeReqId('next') });
  }, [roomState, sendMessage, makeReqId]);

  const restartMatch = useCallback(() => {
    sendMessage({ type: 'RESTART_MATCH', requestId: makeReqId('restart') });
  }, [sendMessage, makeReqId]);

  const returnToLobby = useCallback(() => {
    sendMessage({ type: 'RETURN_TO_LOBBY', requestId: makeReqId('lobby') });
  }, [sendMessage, makeReqId]);

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    clearTimers();
    if (connectAbortRef.current) connectAbortRef.current.abort();
    if (socketRef.current) {
      safeSendWebSocket(socketRef.current, { type: 'LEAVE_ROOM' });
      safeCloseWebSocket(socketRef.current);
      socketRef.current = null;
    }
    activeSessionRef.current = null;
    sessionRecovery.clearActiveSession();
    setRoomState(null);
    setPendingChoice(null);
    setIsSubmittingAnswer(false);
    setErrorMsg(null);
  }, [clearTimers]);

  const me = useMemo(
    () => roomState?.players.find((p) => p.id === playerId) ?? null,
    [roomState, playerId]
  );

  const isHost = Boolean(roomState && roomState.hostId === playerId);

  return {
    playerId,
    roomState,
    me,
    isHost,
    errorMsg,
    clearError: useCallback(() => setErrorMsg(null), []),
    notification,
    isConnecting,
    isSubmittingAnswer,
    pendingChoice,
    serverOffsetMs,
    createRoom,
    joinRoom,
    updateConfig,
    startGame,
    submitAnswer,
    nextQuestion,
    restartMatch,
    returnToLobby,
    leaveRoom,
  };
}
