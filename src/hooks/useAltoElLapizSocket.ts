import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALTO_DEFAULT_CONFIG,
  ALTO_GAME_TYPE,
  ALTO_WS_PATH,
  type AltoClientMessage,
  type AltoConfig,
  type AltoPlayerPayload,
  type AltoRoomState,
  type AltoServerMessage,
} from '../types/altoElLapiz';
import { getGameWsUrl } from '../config/network';
import { createOnlineRoom, validateJoinOnlineRoom } from '../services/multiplayerRoomService';
import { sessionRecovery } from '../services/sessionRecovery';
import {
  connectWebSocketSafely,
  getBoundedBackoffDelay,
  safeCloseWebSocket,
  safeSendWebSocket,
} from '../utils/safeWebSocket';
import { recalculateRoundScores } from '../data/altoElLapiz/scoring';
import { reportConnectionStatus } from '../utils/connectionResilience';

const PLAYER_ID_KEY = 'fam2play_alto_player_id';
const PLAYER_NAME_KEY = 'fam2play_alto_player_name';
const RECONNECT_TOKEN_PREFIX = 'fam2play_alto_token_';
const DRAFT_CACHE_PREFIX = 'fam2play_alto_draft_';

export interface AltoNotification {
  id: string;
  text: string;
  variant: 'info' | 'warning' | 'success';
}

function getOrCreatePlayerId(): string {
  if (typeof window === 'undefined') return `alto_${Date.now()}`;
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length > 4) return existing;
    const generated = `alto_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `alto_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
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
  } catch { /* ignore */ }
}

function loadDraftCache(code: string, roundNumber: number): Record<string, string> {
  if (typeof window === 'undefined' || !code || roundNumber < 1) return {};
  try {
    const raw = localStorage.getItem(`${DRAFT_CACHE_PREFIX}${code.toUpperCase()}_${roundNumber}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveDraftCache(code: string, roundNumber: number, answers: Record<string, string>): void {
  if (typeof window === 'undefined' || !code || roundNumber < 1) return;
  try {
    localStorage.setItem(
      `${DRAFT_CACHE_PREFIX}${code.toUpperCase()}_${roundNumber}`,
      JSON.stringify(answers)
    );
  } catch { /* ignore */ }
}

export function loadSavedAltoName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAltoName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name.trim());
  } catch { /* ignore */ }
}

export function useAltoElLapizSocket(initialRoomCode?: string | null) {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [roomState, setRoomState] = useState<AltoRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notification, setNotification] = useState<AltoNotification | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [localDrafts, setLocalDrafts] = useState<Record<string, string>>({});
  const [draftSyncState, setDraftSyncState] = useState<'IDLE' | 'SAVING' | 'SAVED'>('IDLE');
  const [stopNotice, setStopNotice] = useState<{ name: string; roundNumber: number } | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const connectAbortRef = useRef<AbortController | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const manualLeaveRef = useRef(false);
  const unmountedRef = useRef(false);
  const reqSeqRef = useRef(0);
  const latestDraftsRef = useRef<Record<string, string>>({});
  const activeRoundRef = useRef<number>(0);
  const activeSessionRef = useRef<{ code: string; player: AltoPlayerPayload } | null>(null);

  const makeReqId = useCallback((prefix: string) => {
    reqSeqRef.current += 1;
    return `${prefix}_${Date.now()}_${reqSeqRef.current}`;
  }, []);

  const showNotification = useCallback((notif: AltoNotification) => {
    setNotification(notif);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => {
      setNotification((prev) => (prev?.id === notif.id ? null : prev));
    }, 4500);
  }, []);

  const sendMessage = useCallback((msg: AltoClientMessage): boolean => {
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
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
  }, []);

  const connectSocket = useCallback(
    (code: string, player: AltoPlayerPayload, isReconnect = false) => {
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

      const wsUrl = getGameWsUrl(ALTO_WS_PATH, 'VITE_ALTO_WS_URL');
      if (isReconnect) {
        reportConnectionStatus('reconnecting');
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
          let msg: AltoServerMessage;
          try {
            msg = JSON.parse(String(event.data)) as AltoServerMessage;
          } catch {
            return;
          }

          if (msg.type === 'STATE_SYNC') {
            if (msg.reconnectToken) saveToken(msg.state.code, msg.reconnectToken);
            sessionRecovery.saveActiveSession({
              gameType: ALTO_GAME_TYPE as any,
              roomCode: msg.state.code,
              playerId,
            });
            setIsSubmitting(false);

            // Merge server draft + local cached draft when entering or reconnecting to PLAYING
            if (msg.state.phase === 'PLAYING') {
              const isNewRound = activeRoundRef.current !== msg.state.currentRound;
              activeRoundRef.current = msg.state.currentRound;
              if (isNewRound) {
                setStopNotice(null);
                const cached = loadDraftCache(msg.state.code, msg.state.currentRound);
                const merged: Record<string, string> = {};
                for (const cat of msg.state.categories) {
                  const serverVal = msg.state.myDraftAnswers[cat.id] || '';
                  const cacheVal = cached[cat.id] || '';
                  merged[cat.id] = serverVal.length >= cacheVal.length ? serverVal : cacheVal;
                }
                latestDraftsRef.current = merged;
                setLocalDrafts(merged);
                // Push back any local-only characters recovered after refresh/reconnect
                const hasRecovery = msg.state.categories.some(
                  (c) => (merged[c.id] || '').trim() && merged[c.id] !== (msg.state.myDraftAnswers[c.id] || '')
                );
                if (hasRecovery) {
                  safeSendWebSocket(socketRef.current, {
                    type: 'UPDATE_DRAFT',
                    roundNumber: msg.state.currentRound,
                    answers: merged,
                  });
                }
              }
            } else {
              activeRoundRef.current = msg.state.currentRound;
            }

            setRoomState((prev) => {
              // Ignore stale out-of-order state packets for the same room
              if (
                prev &&
                prev.code === msg.state.code &&
                msg.state.stateVersion < prev.stateVersion
              ) {
                return prev;
              }
              if (
                !prev ||
                prev.phase !== msg.state.phase ||
                prev.currentRound !== msg.state.currentRound
              ) {
                setIsAdvancing(false);
              }
              return msg.state;
            });
          } else if (msg.type === 'DRAFT_ACK') {
            setDraftSyncState('SAVED');
          } else if (msg.type === 'ROUND_STOPPED') {
            setStopNotice({ name: msg.stoppedByName, roundNumber: msg.roundNumber });
          } else if (msg.type === 'NOTIFICATION') {
            showNotification({ id: msg.id, text: msg.text, variant: msg.variant });
          } else if (msg.type === 'ERROR') {
            setIsSubmitting(false);
            setIsAdvancing(false);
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
          if (unmountedRef.current || abortCtrl.signal.aborted || manualLeaveRef.current) {
            safeCloseWebSocket(ws);
            return;
          }
          socketRef.current = ws;
          reconnectAttemptRef.current = 0;
          reportConnectionStatus('connected');

          const token = loadToken(code);
          safeSendWebSocket(ws, {
            type: 'JOIN_ROOM',
            code,
            player,
            reconnectToken: token,
            requestId: makeReqId('join'),
          });

          if (pingTimerRef.current) clearInterval(pingTimerRef.current);
          pingTimerRef.current = setInterval(() => {
            safeSendWebSocket(ws, { type: 'PING', ts: Date.now() });
          }, 20000);
        })
        .catch(() => {
          scheduleReconnect();
        });
    },
    [makeReqId, playerId, showNotification]
  );

  // Attempt auto-reconnect if returning to an active session URL
  useEffect(() => {
    unmountedRef.current = false;
    const saved = sessionRecovery.getActiveSession();
    const targetCode =
      (initialRoomCode || '').trim().toUpperCase() ||
      ((saved?.gameType as string) === ALTO_GAME_TYPE ? saved?.roomCode : '');
    if (targetCode && !roomState && !activeSessionRef.current) {
      const savedName = loadSavedAltoName() || 'Jugador';
      connectSocket(targetCode, { id: playerId, name: savedName }, true);
    }
    return () => {
      unmountedRef.current = true;
      clearTimers();
      if (connectAbortRef.current) connectAbortRef.current.abort();
      if (socketRef.current) safeCloseWebSocket(socketRef.current);
    };
  }, []);

  const createRoom = useCallback(
    async (playerName: string, config: AltoConfig = ALTO_DEFAULT_CONFIG, avatar = '✏️') => {
      setErrorMsg(null);
      setIsSubmitting(true);
      const cleanName = playerName.trim() || 'Anfitrión';
      saveAltoName(cleanName);
      const payload: AltoPlayerPayload = { id: playerId, name: cleanName, avatar };
      try {
        const room = await createOnlineRoom(
          ALTO_GAME_TYPE,
          { id: payload.id, name: payload.name, avatar: payload.avatar || '✏️', color: '#d97706' },
          config
        );
        connectSocket(room.code, payload, false);
      } catch (err: any) {
        setIsSubmitting(false);
        setErrorMsg(err?.message || 'No se pudo crear la sala.');
      }
    },
    [connectSocket, playerId]
  );

  const joinRoom = useCallback(
    async (roomCode: string, playerName: string, avatar = '✏️') => {
      setErrorMsg(null);
      const cleanCode = roomCode.trim().toUpperCase();
      if (!cleanCode) {
        setErrorMsg('Introduce el código de la sala.');
        return;
      }
      setIsSubmitting(true);
      const cleanName = playerName.trim() || 'Jugador';
      saveAltoName(cleanName);
      const payload: AltoPlayerPayload = { id: playerId, name: cleanName, avatar };
      const check = await validateJoinOnlineRoom(
        cleanCode,
        ALTO_GAME_TYPE,
        { id: payload.id, name: payload.name, avatar: payload.avatar || '✏️', color: '#d97706' }
      );
      if (!check.valid) {
        setIsSubmitting(false);
        setErrorMsg(check.message || 'No se pudo entrar en la sala.');
        return;
      }
      connectSocket(cleanCode, payload, false);
    },
    [connectSocket, playerId]
  );

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    clearTimers();
    sendMessage({ type: 'LEAVE_ROOM' });
    if (socketRef.current) {
      safeCloseWebSocket(socketRef.current);
      socketRef.current = null;
    }
    activeSessionRef.current = null;
    sessionRecovery.clearActiveSession();
    setRoomState(null);
    setLocalDrafts({});
    latestDraftsRef.current = {};
    setStopNotice(null);
    setErrorMsg(null);
    reportConnectionStatus('connected');
  }, [clearTimers, sendMessage]);

  const updateDraftAnswer = useCallback(
    (categoryId: string, value: string) => {
      if (!roomState || roomState.phase !== 'PLAYING') return;
      const next = { ...latestDraftsRef.current, [categoryId]: value };
      latestDraftsRef.current = next;
      setLocalDrafts(next);
      setDraftSyncState('SAVING');
      saveDraftCache(roomState.code, roomState.currentRound, next);

      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      const roundNum = roomState.currentRound;
      draftTimerRef.current = setTimeout(() => {
        sendMessage({
          type: 'UPDATE_DRAFT',
          roundNumber: roundNum,
          answers: { ...latestDraftsRef.current },
        });
      }, 280);
    },
    [roomState, sendMessage]
  );

  const pressStop = useCallback(() => {
    if (!roomState || roomState.phase !== 'PLAYING') return;
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    sendMessage({
      type: 'PRESS_STOP',
      roundNumber: roomState.currentRound,
      answersSnapshot: { ...latestDraftsRef.current },
      requestId: makeReqId('stop'),
    });
  }, [makeReqId, roomState, sendMessage]);

  const actions = useMemo(
    () => ({
      updateConfig: (config: Partial<AltoConfig>) =>
        sendMessage({ type: 'UPDATE_CONFIG', config, requestId: makeReqId('cfg') }),
      startGame: () =>
        sendMessage({ type: 'START_GAME', requestId: makeReqId('start') }),
      setAnswerCrossedOut: (
        categoryId: string,
        targetPlayerId: string,
        crossedOut: boolean
      ) => {
        setRoomState((prev) => {
          if (!prev || prev.phase !== 'CORRECTION' || !prev.correction) return prev;
          const prevCell = prev.correction.cells[categoryId]?.[targetPlayerId];
          if (!prevCell || !prevCell.rawText.trim() || prevCell.isCrossedOut === crossedOut) {
            return prev;
          }
          const nextCells = {
            ...prev.correction.cells,
            [categoryId]: {
              ...prev.correction.cells[categoryId],
              [targetPlayerId]: {
                ...prevCell,
                isCrossedOut: crossedOut,
                crossedOutByPlayerId: crossedOut ? playerId : null,
              },
            },
          };
          const recalc = recalculateRoundScores(
            prev.categories.map((c) => c.id),
            prev.players.map((p) => p.id),
            nextCells
          );
          const nextPlayers = prev.players.map((p) => {
            const delta =
              (recalc.roundTotals[p.id] ?? 0) - (prev.correction!.roundTotals[p.id] ?? 0);
            return delta === 0 ? p : { ...p, score: p.score + delta };
          });
          // Keep stateVersion unchanged so the authoritative server packet always reconciles cleanly
          return {
            ...prev,
            players: nextPlayers,
            correction: {
              ...prev.correction,
              cells: recalc.cells,
              roundTotals: recalc.roundTotals,
              roundWinnerIds: recalc.roundWinnerIds,
            },
          };
        });

        if (!roomState || roomState.phase !== 'CORRECTION' || !roomState.correction) return;
        sendMessage({
          type: 'SET_ANSWER_CROSSED_OUT',
          roundNumber: roomState.correction.roundNumber,
          categoryId,
          targetPlayerId,
          crossedOut,
          requestId: makeReqId('cross'),
        });
      },
      nextRound: () => {
        if (!roomState || roomState.phase !== 'CORRECTION') return;
        setIsAdvancing(true);
        const sent = sendMessage({
          type: 'NEXT_ROUND',
          roundNumber: roomState.currentRound,
          requestId: makeReqId('next'),
        });
        if (!sent) setIsAdvancing(false);
      },
      endMatch: () =>
        sendMessage({ type: 'END_MATCH', requestId: makeReqId('end') }),
      restartMatch: () =>
        sendMessage({ type: 'RESTART_MATCH', requestId: makeReqId('restart') }),
      returnToLobby: () =>
        sendMessage({ type: 'RETURN_TO_LOBBY', requestId: makeReqId('lobby') }),
    }),
    [makeReqId, playerId, roomState, sendMessage]
  );

  const isHost = Boolean(roomState && roomState.hostId === playerId);

  return {
    playerId,
    isHost,
    roomState,
    errorMsg,
    clearError: () => setErrorMsg(null),
    notification,
    isSubmitting,
    isAdvancing,
    localDrafts,
    draftSyncState,
    stopNotice,
    createRoom,
    joinRoom,
    leaveRoom,
    updateDraftAnswer,
    pressStop,
    actions,
  };
}
