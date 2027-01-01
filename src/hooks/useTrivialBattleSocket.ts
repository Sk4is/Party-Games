import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TRIVIAL_DEFAULT_CONFIG,
  TRIVIAL_GAME_TYPE,
  TRIVIAL_WS_PATH,
  type TrivialClientMessage,
  type TrivialConfig,
  type TrivialPlayerPayload,
  type TrivialRoomState,
  type TrivialServerMessage,
} from '../types/trivialBattle';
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

const PLAYER_ID_KEY = 'fam2play_trivial_player_id';
const PLAYER_NAME_KEY = 'fam2play_trivial_player_name';
const PLAYER_COLOR_KEY = 'fam2play_trivial_player_color';
const PLAYER_AVATAR_KEY = 'fam2play_trivial_player_avatar';
const RECONNECT_TOKEN_PREFIX = 'fam2play_trivial_token_';

export interface TrivialNotification {
  id: string;
  text: string;
  variant: 'info' | 'warning' | 'success';
}

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return `tb_${Date.now()}`;
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated = `tb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `tb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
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

export function loadSavedTrivialProfile(): { name: string; color: string; avatar: string } {
  if (typeof window === 'undefined') return { name: '', color: '#22d3ee', avatar: '⚡' };
  try {
    return {
      name: localStorage.getItem(PLAYER_NAME_KEY) || '',
      color: localStorage.getItem(PLAYER_COLOR_KEY) || '#22d3ee',
      avatar: localStorage.getItem(PLAYER_AVATAR_KEY) || '⚡',
    };
  } catch {
    return { name: '', color: '#22d3ee', avatar: '⚡' };
  }
}

export function saveTrivialProfile(name: string, color: string, avatar: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim());
    localStorage.setItem(PLAYER_COLOR_KEY, color);
    localStorage.setItem(PLAYER_AVATAR_KEY, avatar);
  } catch {
    // ignore
  }
}

export function useTrivialBattleSocket(initialRoomCode?: string | null) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomState, setRoomState] = useState<TrivialRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notification, setNotification] = useState<TrivialNotification | null>(null);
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
  const activeSessionRef = useRef<{ code: string; player: TrivialPlayerPayload } | null>(null);
  const lastRoundRef = useRef<number>(0);

  const makeReqId = useCallback((prefix: string) => {
    reqSeqRef.current += 1;
    return `${prefix}_${Date.now()}_${reqSeqRef.current}`;
  }, []);

  const showNotification = useCallback((notif: TrivialNotification) => {
    setNotification(notif);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => {
      setNotification((prev) => (prev?.id === notif.id ? null : prev));
    }, 4200);
  }, []);

  const sendMessage = useCallback((msg: TrivialClientMessage): boolean => {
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
    (code: string, player: TrivialPlayerPayload, isReconnect = false) => {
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

      const wsUrl = getGameWsUrl(TRIVIAL_WS_PATH, 'VITE_TRIVIAL_WS_URL');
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
          let msg: TrivialServerMessage;
          try {
            msg = JSON.parse(String(event.data)) as TrivialServerMessage;
          } catch {
            return;
          }

          if (msg.type === 'STATE_SYNC') {
            if (msg.reconnectToken) saveToken(msg.state.code, msg.reconnectToken);
            if (typeof msg.state.serverTime === 'number') {
              setServerOffsetMs(msg.state.serverTime - Date.now());
            }
            sessionRecovery.saveActiveSession({
              gameType: TRIVIAL_GAME_TYPE as any,
              roomCode: msg.state.code,
              playerId,
            });
            setIsConnecting(false);

            if (msg.state.phase === 'QUESTION') {
              if (lastRoundRef.current !== msg.state.currentRound) {
                lastRoundRef.current = msg.state.currentRound;
                setPendingChoice(msg.state.mySubmittedChoice);
                setIsSubmittingAnswer(false);
              } else if (msg.state.mySubmittedChoice !== null) {
                setPendingChoice(msg.state.mySubmittedChoice);
                setIsSubmittingAnswer(false);
              }
            } else {
              lastRoundRef.current = msg.state.currentRound;
              setPendingChoice(null);
              setIsSubmittingAnswer(false);
            }

            setRoomState(msg.state);
          } else if (msg.type === 'ANSWER_ACK') {
            setPendingChoice(msg.optionIndex);
            setIsSubmittingAnswer(false);
          } else if (msg.type === 'PONG') {
            const now = Date.now();
            const rtt = typeof msg.ts === 'number' ? now - msg.ts : 0;
            const estServerNow = msg.serverTime + rtt / 2;
            setServerOffsetMs(estServerNow - now);
          } else if (msg.type === 'NOTIFICATION') {
            showNotification({ id: msg.id, text: msg.text, variant: msg.variant });
          } else if (msg.type === 'ERROR') {
            setIsConnecting(false);
            setIsSubmittingAnswer(false);
            setErrorMsg(msg.message);
          }
        },
        onPostOpenClose: () => {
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
          reportConnectionStatus('connected');

          safeSendWebSocket(ws, {
            type: 'JOIN_ROOM',
            code,
            player,
            reconnectToken: loadToken(code),
            requestId: makeReqId('tb_join'),
          });

          if (pingTimerRef.current) clearInterval(pingTimerRef.current);
          pingTimerRef.current = setInterval(() => {
            safeSendWebSocket(socketRef.current, { type: 'PING', ts: Date.now() });
          }, 12000);
        })
        .catch(() => {
          if (abortCtrl.signal.aborted || unmountedRef.current || manualLeaveRef.current) return;
          setIsConnecting(false);
          if (!isReconnect) {
            setErrorMsg('No se pudo conectar con la sala. Comprueba tu conexión e inténtalo de nuevo.');
          }
          scheduleReconnect();
        });
    },
    [makeReqId, playerId, showNotification]
  );

  // Attempt auto-reconnect if initialRoomCode is provided and we have a saved profile
  useEffect(() => {
    unmountedRef.current = false;
    if (initialRoomCode && !activeSessionRef.current) {
      const saved = loadSavedTrivialProfile();
      if (saved.name.trim()) {
        const cleanCode = initialRoomCode.trim().toUpperCase();
        connectSocket(
          cleanCode,
          { id: playerId, name: saved.name.trim(), avatar: saved.avatar, color: saved.color },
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
  }, [clearTimers, connectSocket, initialRoomCode, playerId]);

  const createRoom = useCallback(
    async (
      name: string,
      color: string,
      avatar: string,
      initialConfig: Partial<TrivialConfig> = TRIVIAL_DEFAULT_CONFIG
    ) => {
      setErrorMsg(null);
      setIsConnecting(true);
      const cleanName = name.trim();
      if (!cleanName) {
        setIsConnecting(false);
        setErrorMsg('Escribe tu nombre antes de crear una sala.');
        return;
      }
      saveTrivialProfile(cleanName, color, avatar);
      const player = { id: playerId, name: cleanName, color, avatar };

      try {
        const res = await createOnlineRoom(TRIVIAL_GAME_TYPE, player, initialConfig);
        connectSocket(res.roomCode, player, false);
      } catch (err: any) {
        setIsConnecting(false);
        setErrorMsg(err?.message || 'No se pudo crear la sala. Inténtalo de nuevo.');
      }
    },
    [connectSocket, playerId]
  );

  const joinRoom = useCallback(
    async (rawCode: string, name: string, color: string, avatar: string) => {
      setErrorMsg(null);
      setIsConnecting(true);
      const code = rawCode.trim().toUpperCase();
      const cleanName = name.trim();
      if (!code || code.length < 4) {
        setIsConnecting(false);
        setErrorMsg('Introduce un código de sala válido.');
        return;
      }
      if (!cleanName) {
        setIsConnecting(false);
        setErrorMsg('Escribe tu nombre para unirte.');
        return;
      }
      saveTrivialProfile(cleanName, color, avatar);
      const player = { id: playerId, name: cleanName, color, avatar };

      try {
        const check = await validateJoinOnlineRoom(code, TRIVIAL_GAME_TYPE, player);
        if (!check.valid) {
          setIsConnecting(false);
          setErrorMsg(check.message || 'No se pudo acceder a esa sala.');
          return;
        }
        connectSocket(code, player, false);
      } catch (err: any) {
        setIsConnecting(false);
        setErrorMsg(err?.message || 'No se pudo comprobar el código de sala.');
      }
    },
    [connectSocket, playerId]
  );

  const updateConfig = useCallback(
    (patch: Partial<TrivialConfig>) => {
      sendMessage({
        type: 'UPDATE_CONFIG',
        config: patch,
        requestId: makeReqId('tb_cfg'),
      });
    },
    [makeReqId, sendMessage]
  );

  const startGame = useCallback(() => {
    setErrorMsg(null);
    sendMessage({
      type: 'START_GAME',
      requestId: makeReqId('tb_start'),
    });
  }, [makeReqId, sendMessage]);

  const submitAnswer = useCallback(
    (optionIndex: number) => {
      if (!roomState || roomState.phase !== 'QUESTION') return;
      if (roomState.mySubmittedChoice !== null || pendingChoice !== null || isSubmittingAnswer) return;
      setIsSubmittingAnswer(true);
      setPendingChoice(optionIndex);
      const ok = sendMessage({
        type: 'SUBMIT_ANSWER',
        roundNumber: roomState.currentRound,
        optionIndex,
        requestId: makeReqId('tb_ans'),
      });
      if (!ok) {
        setIsSubmittingAnswer(false);
        setPendingChoice(null);
        setErrorMsg('Sin conexión momentánea. Intenta enviar tu respuesta de nuevo.');
      }
    },
    [isSubmittingAnswer, makeReqId, pendingChoice, roomState, sendMessage]
  );

  const nextQuestion = useCallback(() => {
    if (!roomState || roomState.phase !== 'REVEAL') return;
    sendMessage({
      type: 'NEXT_QUESTION',
      roundNumber: roomState.currentRound,
      requestId: makeReqId('tb_next'),
    });
  }, [makeReqId, roomState, sendMessage]);

  const restartMatch = useCallback(() => {
    setErrorMsg(null);
    sendMessage({
      type: 'RESTART_MATCH',
      requestId: makeReqId('tb_restart'),
    });
  }, [makeReqId, sendMessage]);

  const returnToLobby = useCallback(() => {
    setErrorMsg(null);
    sendMessage({
      type: 'RETURN_TO_LOBBY',
      requestId: makeReqId('tb_lobby'),
    });
  }, [makeReqId, sendMessage]);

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
    [playerId, roomState]
  );
  const isHost = !!roomState && roomState.hostId === playerId;

  return {
    playerId,
    roomState,
    me,
    isHost,
    errorMsg,
    clearError: () => setErrorMsg(null),
    notification,
    isConnecting,
    isSubmittingAnswer,
    effectiveSubmittedChoice: roomState?.mySubmittedChoice ?? pendingChoice,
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
