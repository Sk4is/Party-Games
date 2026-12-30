import { useCallback, useEffect, useRef, useState } from 'react';
import { getGameWsUrl } from '../config/network';
import { sessionRecovery } from '../services/sessionRecovery';
import {
  createOnlineRoom,
  validateJoinOnlineRoom,
} from '../services/multiplayerRoomService';
import {
  DEFAULT_COMET_STYLE,
  RARISIMO_AVATARS,
  RARISIMO_GAME_TYPE,
  RARISIMO_WS_PATH,
  getDefaultCometForIndex,
  sanitizeCometStyle,
  type RarisimoClientMessage,
  type RarisimoCometStyle,
  type RarisimoConfig,
  type RarisimoRoomState,
  type RarisimoServerMessage,
  type RarisimoTierId,
} from '../types/rarisimo';

import { getBoundedBackoffDelay } from '../utils/safeWebSocket';
import { createConnectionResilience, reportConnectionStatus } from '../utils/connectionResilience';

const PLAYER_ID_KEY = 'fam2play_rarisimo_player_id';
const PLAYER_NAME_KEY = 'fam2play_rarisimo_player_name';
const PLAYER_AVATAR_KEY = 'fam2play_rarisimo_player_avatar';
const PLAYER_COMET_KEY = 'fam2play_rarisimo_player_comet';
const RECONNECT_TOKEN_PREFIX = 'fam2play_rarisimo_token_';

function loadRarisimoToken(code: string): string | undefined {
  if (typeof window === 'undefined' || !code) return undefined;
  try {
    return localStorage.getItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`) || undefined;
  } catch {
    return undefined;
  }
}

function saveRarisimoToken(code: string, token: string): void {
  if (typeof window === 'undefined' || !code || !token) return;
  try {
    localStorage.setItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`, token);
  } catch {
    // ignore
  }
}

function clearRarisimoToken(code?: string | null): void {
  if (typeof window === 'undefined' || !code) return;
  try {
    localStorage.removeItem(`${RECONNECT_TOKEN_PREFIX}${code.toUpperCase()}`);
  } catch {
    // ignore
  }
}

function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `rar_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `rar_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function makeRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface UseRarisimoSocketOptions {
  initialRoomCode?: string;
}

export function useRarisimoSocket(options: UseRarisimoSocketOptions = {}) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [playerName, setPlayerNameState] = useState<string>(() => {
    try {
      return localStorage.getItem(PLAYER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [playerAvatar, setPlayerAvatarState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(PLAYER_AVATAR_KEY);
      if (saved) return saved;
      return RARISIMO_AVATARS[0];
    } catch {
      return RARISIMO_AVATARS[0];
    }
  });
  const [playerComet, setPlayerCometState] = useState<RarisimoCometStyle>(() => {
    try {
      const raw = localStorage.getItem(PLAYER_COMET_KEY);
      if (raw) {
        return sanitizeCometStyle(JSON.parse(raw), DEFAULT_COMET_STYLE);
      }
      return getDefaultCometForIndex(Math.floor(Math.random() * 9));
    } catch {
      return DEFAULT_COMET_STYLE;
    }
  });

  const [roomState, setRoomState] = useState<RarisimoRoomState | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [entryBusy, setEntryBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const unmountedRef = useRef(false);
  const activeRoomCodeRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const hasJoinedRoomRef = useRef(false);
  const inFlightEntryActionRef = useRef(false);
  const manualLeaveRef = useRef(false);
  const lastActivityRef = useRef(Date.now());
  const playerNameRef = useRef(playerName);
  const playerAvatarRef = useRef(playerAvatar);
  const playerCometRef = useRef(playerComet);

  playerNameRef.current = playerName;
  playerAvatarRef.current = playerAvatar;
  playerCometRef.current = playerComet;

  const setPlayerName = useCallback((name: string) => {
    setPlayerNameState(name);
    try {
      localStorage.setItem(PLAYER_NAME_KEY, name);
    } catch {
      // ignore
    }
  }, []);

  const setPlayerAvatar = useCallback((avatar: string) => {
    setPlayerAvatarState(avatar);
    try {
      localStorage.setItem(PLAYER_AVATAR_KEY, avatar);
    } catch {
      // ignore
    }
  }, []);

  const setPlayerComet = useCallback((comet: RarisimoCometStyle) => {
    const clean = sanitizeCometStyle(comet, playerCometRef.current);
    setPlayerCometState(clean);
    try {
      localStorage.setItem(PLAYER_COMET_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const sendRaw = useCallback((msg: RarisimoClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }, []);

  const connectSocket = useCallback(
    (roomCode: string, explicitName?: string, explicitComet?: RarisimoCometStyle) => {
      const cleanCode = roomCode.trim().toUpperCase();
      if (!cleanCode) return;

      clearReconnectTimer();
      activeRoomCodeRef.current = cleanCode;
      setConnecting(true);
      setError(null);

      // Close previous socket cleanly without triggering retry
      if (wsRef.current) {
        const old = wsRef.current;
        wsRef.current = null;
        old.onclose = null;
        old.onmessage = null;
        old.onerror = null;
        try {
          old.close();
        } catch {
          // ignore
        }
      }

      const wsUrl = getGameWsUrl(RARISIMO_WS_PATH);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      manualLeaveRef.current = false;
      ws.onopen = () => {
        if (unmountedRef.current || wsRef.current !== ws) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        lastActivityRef.current = Date.now();
        setConnected(true);
        setConnecting(false);
        reportConnectionStatus('connected');
        const nameToSend = (explicitName ?? playerNameRef.current).trim() || 'Jugador';
        const cometToSend = explicitComet ?? playerCometRef.current;
        ws.send(
          JSON.stringify({
            type: 'JOIN_ROOM',
            roomCode: cleanCode,
            playerId,
            name: nameToSend,
            avatar: 'COMET',
            comet: cometToSend,
            reconnectToken: loadRarisimoToken(cleanCode),
            requestId: makeRequestId(),
          } satisfies RarisimoClientMessage),
        );
      };

      ws.onmessage = (event) => {
        if (unmountedRef.current || wsRef.current !== ws) return;
        lastActivityRef.current = Date.now();
        let msg: RarisimoServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as RarisimoServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'SESSION_TOKEN') {
          saveRarisimoToken(msg.roomCode, msg.token);
        } else if (msg.type === 'ROOM_STATE') {
          hasJoinedRoomRef.current = true;
          const serverNow = msg.state.serverNow;
          if (typeof serverNow === 'number') {
            setClockOffsetMs(serverNow - Date.now());
          }
          setRoomState(msg.state);
          setError(null);
          sessionRecovery.saveActiveSession({
            gameType: RARISIMO_GAME_TYPE,
            roomCode: msg.state.roomCode,
            playerId,
          });
        } else if (msg.type === 'ERROR') {
          setError(msg.message);
          if (
            msg.code === 'ROOM_FULL' ||
            msg.code === 'ROOM_NOT_FOUND' ||
            msg.code === 'INVALID_RECONNECT_TOKEN'
          ) {
            clearRarisimoToken(activeRoomCodeRef.current);
            activeRoomCodeRef.current = null;
            hasJoinedRoomRef.current = false;
            clearReconnectTimer();
            reportConnectionStatus('idle');
          }
        } else if (msg.type === 'PONG') {
          setClockOffsetMs(msg.serverNow - Date.now());
        }
      };

      ws.onerror = () => {
        if (unmountedRef.current || wsRef.current !== ws) return;
        setConnecting(false);
      };

      ws.onclose = () => {
        if (unmountedRef.current || wsRef.current !== ws) return;
        wsRef.current = null;
        setConnected(false);
        setConnecting(false);

        if (!manualLeaveRef.current && activeRoomCodeRef.current && hasJoinedRoomRef.current) {
          const delay = getBoundedBackoffDelay(reconnectAttemptRef.current);
          reconnectAttemptRef.current += 1;
          reportConnectionStatus('reconnecting');
          reconnectTimerRef.current = setTimeout(() => {
            if (!unmountedRef.current && !manualLeaveRef.current && activeRoomCodeRef.current) {
              connectSocket(activeRoomCodeRef.current);
            }
          }, delay);
        }
      };
    },
    [clearReconnectTimer, playerId],
  );

  const createRoom = useCallback(
    async (name: string, comet?: RarisimoCometStyle) => {
      if (inFlightEntryActionRef.current) return;
      inFlightEntryActionRef.current = true;
      setEntryBusy(true);
      setError(null);

      const cleanName = name.trim() || 'Anfitrión';
      const cometToUse = comet ? sanitizeCometStyle(comet, playerCometRef.current) : playerCometRef.current;
      setPlayerName(cleanName);
      setPlayerComet(cometToUse);

      try {
        const room = await createOnlineRoom(RARISIMO_GAME_TYPE, {
          id: playerId,
          name: cleanName,
          avatar: 'COMET',
          color: cometToUse.color,
          comet: cometToUse,
        } as any);
        connectSocket(room.roomCode || room.code, cleanName, cometToUse);
      } catch (err: any) {
        setError(err?.message || 'No se pudo crear la sala.');
      } finally {
        inFlightEntryActionRef.current = false;
        setEntryBusy(false);
      }
    },
    [connectSocket, playerId, setPlayerComet, setPlayerName],
  );

  const joinRoom = useCallback(
    async (code: string, name: string, comet?: RarisimoCometStyle) => {
      if (inFlightEntryActionRef.current) return;
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) {
        setError('Introduce un código de sala válido.');
        return;
      }

      inFlightEntryActionRef.current = true;
      setEntryBusy(true);
      setError(null);

      const cleanName = name.trim() || 'Jugador';
      const cometToUse = comet ? sanitizeCometStyle(comet, playerCometRef.current) : playerCometRef.current;
      setPlayerName(cleanName);
      setPlayerComet(cometToUse);

      try {
        const validation = await validateJoinOnlineRoom(cleanCode, RARISIMO_GAME_TYPE, {
          id: playerId,
          name: cleanName,
          avatar: 'COMET',
          color: cometToUse.color,
        });
        if (!validation.valid) {
          setError(validation.message || 'No se pudo entrar en la sala.');
          return;
        }
        connectSocket(cleanCode, cleanName, cometToUse);
      } catch (err: any) {
        setError(err?.message || 'Error de conexión con el servidor.');
      } finally {
        inFlightEntryActionRef.current = false;
        setEntryBusy(false);
      }
    },
    [connectSocket, playerId, setPlayerComet, setPlayerName],
  );

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    clearReconnectTimer();
    clearRarisimoToken(activeRoomCodeRef.current);
    activeRoomCodeRef.current = null;
    hasJoinedRoomRef.current = false;
    sendRaw({ type: 'LEAVE_ROOM', requestId: makeRequestId() });
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
    sessionRecovery.clearActiveSession();
    setRoomState(null);
    setConnected(false);
    setConnecting(false);
    reportConnectionStatus('idle');
    setError(null);
  }, [clearReconnectTimer, sendRaw]);

  // Actions
  const updateAvatar = useCallback(
    (avatar: string) => {
      setPlayerAvatar(avatar);
      sendRaw({ type: 'UPDATE_AVATAR', avatar, requestId: makeRequestId() });
    },
    [sendRaw, setPlayerAvatar],
  );

  const updateComet = useCallback(
    (comet: RarisimoCometStyle) => {
      const clean = sanitizeCometStyle(comet, playerCometRef.current);
      setPlayerComet(clean);
      sendRaw({ type: 'UPDATE_COMET', comet: clean, requestId: makeRequestId() });
    },
    [sendRaw, setPlayerComet],
  );

  const updateConfig = useCallback(
    (config: Partial<RarisimoConfig>) => {
      sendRaw({ type: 'UPDATE_CONFIG', config, requestId: makeRequestId() });
    },
    [sendRaw],
  );

  const startGame = useCallback(() => {
    setError(null);
    sendRaw({ type: 'START_GAME', requestId: makeRequestId() });
  }, [sendRaw]);

  const submitAnswer = useCallback(
    (text: string) => {
      setError(null);
      sendRaw({ type: 'SUBMIT_ANSWER', text, requestId: makeRequestId() });
    },
    [sendRaw],
  );

  const submitProvisional = useCallback(
    (text: string) => {
      setError(null);
      sendRaw({ type: 'SUBMIT_PROVISIONAL', text, requestId: makeRequestId() });
    },
    [sendRaw],
  );

  const hostReviewAnswer = useCallback(
    (
      round: number,
      targetPlayerId: string,
      decision: 'APPROVE' | 'REJECT',
      tier?: RarisimoTierId,
      note?: string,
    ) => {
      sendRaw({
        type: 'HOST_REVIEW_ANSWER',
        round,
        targetPlayerId,
        decision,
        tier,
        note,
        requestId: makeRequestId(),
      });
    },
    [sendRaw],
  );

  const confirmClarification = useCallback(
    (answerId: string) => {
      sendRaw({ type: 'CONFIRM_CLARIFICATION', answerId, requestId: makeRequestId() });
    },
    [sendRaw],
  );

  const cancelClarification = useCallback(() => {
    sendRaw({ type: 'CANCEL_CLARIFICATION', requestId: makeRequestId() });
  }, [sendRaw]);

  const reportMissingAnswer = useCallback(
    (text: string, note?: string) => {
      sendRaw({ type: 'REPORT_MISSING_ANSWER', text, note, requestId: makeRequestId() });
    },
    [sendRaw],
  );

  const nextRound = useCallback(() => {
    sendRaw({ type: 'NEXT_ROUND', requestId: makeRequestId() });
  }, [sendRaw]);

  const skipReveal = useCallback(() => {
    sendRaw({ type: 'NEXT_ROUND', requestId: makeRequestId() });
  }, [sendRaw]);

  const skipImpact = useCallback(() => {
    sendRaw({ type: 'SKIP_IMPACT', requestId: makeRequestId() });
  }, [sendRaw]);

  const playAgain = useCallback(() => {
    setError(null);
    sendRaw({ type: 'PLAY_AGAIN', requestId: makeRequestId() });
  }, [sendRaw]);

  const returnToLobby = useCallback(() => {
    sendRaw({ type: 'RETURN_TO_LOBBY', requestId: makeRequestId() });
  }, [sendRaw]);

  const clearError = useCallback(() => setError(null), []);

  // Auto-reconnect if initialRoomCode is provided (StrictMode-safe!)
  useEffect(() => {
    unmountedRef.current = false;
    const initialCode = options.initialRoomCode?.trim().toUpperCase();
    if (initialCode && !activeRoomCodeRef.current) {
      connectSocket(initialCode);
    }

    const pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'PING' }));
      }
    }, 15_000);

    const cleanupResilience = createConnectionResilience({
      getSocket: () => wsRef.current,
      sendPing: () => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'PING' }));
        }
      },
      getLastActivityTime: () => lastActivityRef.current,
      onReconnect: () => {
        if (!unmountedRef.current && !manualLeaveRef.current && activeRoomCodeRef.current) {
          connectSocket(activeRoomCodeRef.current);
        }
      },
      logTag: '[Rarisimo]',
    });

    return () => {
      unmountedRef.current = true;
      cleanupResilience();
      clearInterval(pingInterval);
      clearReconnectTimer();
      reportConnectionStatus('idle');
      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [clearReconnectTimer, connectSocket, options.initialRoomCode]);

  return {
    playerId,
    playerName,
    playerAvatar,
    playerComet,
    setPlayerName,
    setPlayerAvatar,
    setPlayerComet,
    roomState,
    connected,
    connecting,
    entryBusy,
    error,
    clearError,
    clockOffsetMs,
    createRoom,
    joinRoom,
    leaveRoom,
    updateAvatar,
    updateComet,
    updateConfig,
    startGame,
    submitAnswer,
    submitProvisional,
    hostReviewAnswer,
    confirmClarification,
    cancelClarification,
    reportMissingAnswer,
    nextRound,
    skipReveal,
    skipImpact,
    playAgain,
    returnToLobby,
  };
}
