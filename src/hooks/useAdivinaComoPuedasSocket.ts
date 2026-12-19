import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACP_DEFAULT_CONFIG,
  ACP_GAME_TYPE,
  ACP_WS_PATH,
  AcpClientMessage,
  AcpConfig,
  AcpDeviceMode,
  AcpPlayerPayload,
  AcpRoomState,
  AcpServerMessage,
} from '../types/adivinaComoPuedas';
import { normalizeAcpConfig } from '../data/adivinaComoPuedas/engine';
import { getGameWsUrl } from '../config/network';
import { createOnlineRoom, validateJoinOnlineRoom } from '../services/multiplayerRoomService';
import { sessionRecovery } from '../services/sessionRecovery';
import {
  connectWebSocketSafely,
  getBoundedBackoffDelay,
  safeCloseWebSocket,
  safeSendWebSocket,
} from '../utils/safeWebSocket';
import { adivinaBuzzer } from '../utils/adivinaBuzzer';

const PLAYER_ID_KEY = 'fam2play_acp_player_id';
const CONFIG_PREFS_KEY = 'fam2play_acp_config_prefs';
const LOCAL_MUTE_KEY = 'fam2play_acp_local_mute';

export type AcpConnectionStatus = 'IDLE' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';

export interface AcpNotification {
  id: string;
  text: string;
  variant: 'info' | 'warning' | 'success';
}

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return `acp_${Date.now()}`;
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated = `acp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `acp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadSavedConfigPrefs(): AcpConfig {
  if (typeof window === 'undefined') return ACP_DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(CONFIG_PREFS_KEY);
    if (!raw) return ACP_DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AcpConfig>;
    return normalizeAcpConfig(ACP_DEFAULT_CONFIG, parsed).config;
  } catch {
    return ACP_DEFAULT_CONFIG;
  }
}

function saveConfigPrefs(config: AcpConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONFIG_PREFS_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalMute(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(LOCAL_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function useAdivinaComoPuedasSocket(initialRoomCode?: string | null) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomState, setRoomState] = useState<AcpRoomState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<AcpConnectionStatus>('IDLE');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notification, setNotification] = useState<AcpNotification | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(() => adivinaBuzzer.isAudioBlocked());
  const [localMuted, setLocalMuted] = useState<boolean>(() => loadLocalMute());
  const [timeUpFlashTurnId, setTimeUpFlashTurnId] = useState<string | null>(null);
  const [savedConfigPrefs] = useState<AcpConfig>(() => loadSavedConfigPrefs());

  const socketRef = useRef<WebSocket | null>(null);
  const connectAbortRef = useRef<AbortController | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const manualLeaveRef = useRef(false);
  const unmountedRef = useRef(false);
  const inFlightEntryActionRef = useRef(false);
  const hasJoinedRoomRef = useRef(false);
  const reqSeqRef = useRef(0);

  const serverClockOffsetRef = useRef(0);
  const activeSessionRef = useRef<{ code: string; player?: AcpPlayerPayload; isReconnect: boolean } | null>(null);
  const lastFeedbackIdRef = useRef<string | null>(null);
  const lastWarnedSecondRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<AcpRoomState['phase'] | null>(null);
  const roomStateRef = useRef<AcpRoomState | null>(null);
  const localMutedRef = useRef<boolean>(localMuted);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  useEffect(() => {
    localMutedRef.current = localMuted;
    try {
      localStorage.setItem(LOCAL_MUTE_KEY, localMuted ? '1' : '0');
    } catch {
      // Ignore
    }
  }, [localMuted]);

  useEffect(() => {
    return adivinaBuzzer.subscribeBlocked((blocked) => {
      setAudioBlocked(blocked);
    });
  }, []);

  const showNotification = useCallback((notif: AcpNotification) => {
    setNotification(notif);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => {
      setNotification((prev) => (prev?.id === notif.id ? null : prev));
    }, 4000);
  }, []);

  const nextRequestId = useCallback(() => {
    reqSeqRef.current += 1;
    return `req_${Date.now()}_${reqSeqRef.current}`;
  }, []);

  const sendMessage = useCallback((msg: AcpClientMessage): boolean => {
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

  const triggerTimeUpOverlay = useCallback((turnId: string) => {
    setTimeUpFlashTurnId(turnId);
    if (timeUpTimerRef.current) clearTimeout(timeUpTimerRef.current);
    timeUpTimerRef.current = setTimeout(() => {
      setTimeUpFlashTurnId((prev) => (prev === turnId ? null : prev));
    }, 2600);
  }, []);

  const handleServerMessage = useCallback(
    (msg: AcpServerMessage) => {
      switch (msg.type) {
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
          const prevPhase = prevPhaseRef.current;
          prevPhaseRef.current = next.phase;

          // Sync clock offset conservatively when state arrives
          if (typeof msg.serverNow === 'number') {
            const newOffset = msg.serverNow - Date.now();
            // Smooth small adjustments, snap on large drift (>400ms)
            if (Math.abs(newOffset - serverClockOffsetRef.current) > 400 || serverClockOffsetRef.current === 0) {
              serverClockOffsetRef.current = newOffset;
            } else {
              serverClockOffsetRef.current = serverClockOffsetRef.current * 0.7 + newOffset * 0.3;
            }
          }

          // Save preferences for host / local recall
          if (next.hostId === playerId) {
            saveConfigPrefs(next.config);
          }

          // Subtle turn start ping
          if (
            prevPhase === 'TURN_PREPARATION' &&
            next.phase === 'TURN_ACTIVE' &&
            next.config.soundEnabled &&
            !localMutedRef.current
          ) {
            adivinaBuzzer.playTurnStartPing(next.config.buzzerVolume);
          }

          // Subtle correct/skip feedback sound for authorized device
          const fb = next.currentTurn?.lastActionFeedback;
          if (
            fb &&
            fb.id !== lastFeedbackIdRef.current &&
            next.phase === 'TURN_ACTIVE' &&
            next.currentTurn?.isAuthorizedClueGiver &&
            next.config.soundEnabled &&
            !localMutedRef.current
          ) {
            lastFeedbackIdRef.current = fb.id;
            if (fb.outcome === 'CORRECT') {
              adivinaBuzzer.playCorrectChime(next.config.buzzerVolume);
            } else {
              adivinaBuzzer.playSkipSound(next.config.buzzerVolume);
            }
          }

          hasJoinedRoomRef.current = true;
          setRoomState(next);
          setErrorMsg(null);
          sessionRecovery.saveActiveSession({
            gameType: ACP_GAME_TYPE,
            roomCode: next.code,
            playerId,
          });
          break;
        }
        case 'TURN_ENDED': {
          triggerTimeUpOverlay(msg.turnId);
          const shouldPlayHere =
            msg.soundEnabled &&
            !localMutedRef.current &&
            (msg.deviceMode === 'SHARED' ||
              msg.buzzerTarget === 'ALL_DEVICES' ||
              msg.clueGiverId === playerId);

          if (shouldPlayHere) {
            adivinaBuzzer.playEndOfTurnBuzzer({
              turnId: msg.turnId,
              volume: msg.buzzerVolume,
            });
          } else {
            // Still mark played so it won't fire late on refresh
            adivinaBuzzer.markTurnBuzzerPlayed(msg.turnId);
          }
          break;
        }
        case 'NOTIFICATION': {
          showNotification({ id: msg.id, text: msg.text, variant: msg.variant });
          break;
        }
        case 'ERROR': {
          if (
            msg.code === 'ROOM_NOT_FOUND' ||
            msg.code === 'PLAYER_NOT_FOUND'
          ) {
            // Fatal room error — stop auto-reconnecting and clear stale session
            activeSessionRef.current = null;
            sessionRecovery.clearActiveSession();
            clearTimers();
            setRoomState(null);
            setConnectionStatus('ERROR');
          }
          setErrorMsg(msg.message);
          break;
        }
      }
    },
    [clearTimers, playerId, showNotification, triggerTimeUpOverlay]
  );

  const openSocket = useCallback(
    async (session: { code: string; player?: AcpPlayerPayload; isReconnect: boolean }) => {
      if (unmountedRef.current || manualLeaveRef.current) return;

      activeSessionRef.current = session;
      clearTimers();
      connectAbortRef.current?.abort();
      const abortCtrl = new AbortController();
      connectAbortRef.current = abortCtrl;

      safeCloseWebSocket(socketRef.current, 'Reconnecting');
      socketRef.current = null;

      setConnectionStatus(reconnectAttemptRef.current > 0 ? 'RECONNECTING' : 'CONNECTING');

      const wsUrl = getGameWsUrl(ACP_WS_PATH, 'VITE_ACP_WS_URL');

      const scheduleReconnect = () => {
        if (unmountedRef.current || manualLeaveRef.current || !activeSessionRef.current) return;
        const delay = getBoundedBackoffDelay(reconnectAttemptRef.current);
        reconnectAttemptRef.current += 1;
        setConnectionStatus('RECONNECTING');
        if (reconnectAttemptRef.current >= 2) {
          setErrorMsg('No se pudo conectar en tiempo real con la sala. Reintentando...');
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
              const parsed = JSON.parse(String(event.data)) as AcpServerMessage;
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
        setConnectionStatus('CONNECTED');
        setErrorMsg(null);

        if (session.isReconnect || !session.player) {
          safeSendWebSocket(ws, {
            type: 'RECONNECT',
            code: session.code,
            playerId,
          });
        } else {
          safeSendWebSocket(ws, {
            type: 'JOIN_ROOM',
            code: session.code,
            player: session.player,
          });
        }

        // Immediate clock sync ping + periodic heartbeat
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

  // Accurate synchronized countdown loop + tab visibility recovery
  useEffect(() => {
    const endsAt = roomState?.phase === 'TURN_ACTIVE' ? roomState.currentTurn?.endsAt ?? null : null;
    const activeTurnId = roomState?.currentTurn?.turnId ?? '';

    if (!endsAt) {
      setRemainingMs(0);
      return;
    }

    const updateTick = () => {
      const estimatedServerNow = Date.now() + serverClockOffsetRef.current;
      const ms = Math.max(0, endsAt - estimatedServerNow);
      setRemainingMs(ms);

      const secondsCeil = Math.ceil(ms / 1000);
      const current = roomStateRef.current;
      if (
        secondsCeil > 0 &&
        secondsCeil <= 5 &&
        current?.config.soundEnabled &&
        !localMutedRef.current
      ) {
        const key = `${activeTurnId}_${secondsCeil}`;
        if (lastWarnedSecondRef.current !== key) {
          lastWarnedSecondRef.current = key;
          adivinaBuzzer.playWarningTick(secondsCeil, current.config.buzzerVolume);
        }
      }
    };

    updateTick();
    const interval = setInterval(updateTick, 80);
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
  }, [roomState?.phase, roomState?.currentTurn?.endsAt, roomState?.currentTurn?.turnId]);

  // Auto-reconnect on mount when resuming an active session
  useEffect(() => {
    // CRITICAL: Reset unmountedRef on mount so React 19 StrictMode remounts do not
    // silently abort openSocket() when creating or joining a room.
    unmountedRef.current = false;

    const candidateCode = initialRoomCode?.trim().toUpperCase();
    const savedSession = sessionRecovery.get(ACP_GAME_TYPE);
    const codeToResume = candidateCode || savedSession?.code;

    if (codeToResume) {
      manualLeaveRef.current = false;
      void openSocket({ code: codeToResume, isReconnect: true });
    }

    return () => {
      unmountedRef.current = true;
      clearTimers();
      connectAbortRef.current?.abort();
      if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
      if (timeUpTimerRef.current) clearTimeout(timeUpTimerRef.current);
      safeCloseWebSocket(socketRef.current, 'Component unmounted');
      socketRef.current = null;
    };
    // Run strictly once on mount to keep socket stable across phase transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = useCallback(
    async (profile: { name: string; avatar: string; color: string; deviceMode?: AcpDeviceMode }) => {
      if (inFlightEntryActionRef.current) return;
      inFlightEntryActionRef.current = true;
      setIsSubmitting(true);
      setErrorMsg(null);
      manualLeaveRef.current = false;
      unmountedRef.current = false;
      hasJoinedRoomRef.current = false;
      void adivinaBuzzer.unlock();

      try {
        const player: AcpPlayerPayload = {
          id: playerId,
          name: profile.name.trim() || 'Anfitrión',
          avatar: profile.avatar || '🎭',
          color: profile.color || '#3b82f6',
        };
        const initialConfig: AcpConfig = profile.deviceMode
          ? { ...savedConfigPrefs, deviceMode: profile.deviceMode }
          : savedConfigPrefs;
        const created = await createOnlineRoom(ACP_GAME_TYPE, player, initialConfig);
        const roomCode = (created?.code || created?.roomCode || '').trim().toUpperCase();
        if (!roomCode) {
          throw new Error('El servidor no devolvió un código de sala válido.');
        }
        saveConfigPrefs(initialConfig);
        sessionRecovery.saveActiveSession({
          gameType: ACP_GAME_TYPE,
          roomCode,
          playerId,
        });
        await openSocket({ code: roomCode, player, isReconnect: false });
      } catch (err: any) {
        if (err?.name === 'AbortError' || err?.message === 'OPERATION_CANCELLED') {
          setErrorMsg('Conexión cancelada. Pulsa "Crear nueva sala" para reintentar.');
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
      void adivinaBuzzer.unlock();

      try {
        const player: AcpPlayerPayload = {
          id: playerId,
          name: profile.name.trim() || 'Jugador',
          avatar: profile.avatar || '😄',
          color: profile.color || '#10b981',
        };
        const check = await validateJoinOnlineRoom(cleanCode, ACP_GAME_TYPE, player);
        if (!check.valid) {
          setErrorMsg(check.message || 'No se pudo acceder a la sala.');
          return;
        }
        sessionRecovery.saveActiveSession({
          gameType: ACP_GAME_TYPE,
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
    activeSessionRef.current = null;
    clearTimers();
    connectAbortRef.current?.abort();
    safeSendWebSocket(socketRef.current, { type: 'LEAVE_ROOM' });
    safeCloseWebSocket(socketRef.current, 'User left room');
    socketRef.current = null;
    sessionRecovery.clearActiveSession();
    setRoomState(null);
    setConnectionStatus('IDLE');
    setErrorMsg(null);
    setTimeUpFlashTurnId(null);
  }, [clearTimers]);

  const unlockAudio = useCallback(async () => {
    const ok = await adivinaBuzzer.unlock();
    setAudioBlocked(!ok);
    return ok;
  }, []);

  const previewBuzzer = useCallback(async () => {
    const ok = await adivinaBuzzer.unlock();
    if (!ok) return false;
    const vol = roomStateRef.current?.config.buzzerVolume ?? savedConfigPrefs.buzzerVolume;
    return adivinaBuzzer.playEndOfTurnBuzzer({ volume: vol, forcePreview: true });
  }, [savedConfigPrefs.buzzerVolume]);

  const toggleLocalMute = useCallback(() => {
    setLocalMuted((prev) => !prev);
  }, []);

  const actions = useMemo(
    () => ({
      updateConfig: (config: Partial<AcpConfig>) =>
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
      startGame: () => {
        void adivinaBuzzer.unlock();
        return sendMessage({ type: 'START_GAME', requestId: nextRequestId() });
      },
      startTurn: (turnId: string) => {
        void adivinaBuzzer.unlock();
        return sendMessage({ type: 'START_TURN', turnId, requestId: nextRequestId() });
      },
      markCorrect: (turnId: string, wordId: string) =>
        sendMessage({ type: 'MARK_CORRECT', turnId, wordId, requestId: nextRequestId() }),
      skipWord: (turnId: string, wordId: string) =>
        sendMessage({ type: 'SKIP_WORD', turnId, wordId, requestId: nextRequestId() }),
      replaceClueGiver: (turnId: string, targetPlayerId?: string) =>
        sendMessage({ type: 'REPLACE_CLUE_GIVER', turnId, targetPlayerId, requestId: nextRequestId() }),
      forceEndTurn: (turnId: string) =>
        sendMessage({ type: 'FORCE_END_TURN', turnId, requestId: nextRequestId() }),
      nextTurn: (turnId: string) => {
        void adivinaBuzzer.unlock();
        return sendMessage({ type: 'NEXT_TURN', turnId, requestId: nextRequestId() });
      },
      endMatch: () => sendMessage({ type: 'END_MATCH', requestId: nextRequestId() }),
      playAgain: () => {
        void adivinaBuzzer.unlock();
        return sendMessage({ type: 'PLAY_AGAIN', requestId: nextRequestId() });
      },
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
    remainingMs,
    audioBlocked,
    localMuted,
    toggleLocalMute,
    unlockAudio,
    previewBuzzer,
    timeUpFlashTurnId,
    savedConfigPrefs,
    createRoom,
    joinRoom,
    leaveRoom,
    actions,
  };
}
