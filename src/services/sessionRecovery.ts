/**
 * Centralized Session Recovery Service
 * Provides durable session resilience across refreshes, backgrounding, and short connection losses
 * for all 3 multiplayer games: La Bomba, La Peor Respuesta, and Pinturillo.
 */

export type SupportedGameType =
  | 'la-bomba'
  | 'la-peor-respuesta'
  | 'pinturillo'
  | 'palabra-secreta'
  | 'codigo-rojo'
  | 'coartada'
  | 'entre-topos'
  | 'la_cantina_del_farol'
  | 'fortunarium'
  | 'la-cripta'
  | 'cuanto-te-atreves'
  | 'uno-sobra'
  | 'el-precio-justo'
  | 'adivina-como-puedas'
  | 'top-5-imposible'
  | 'rarisimo'
  | 'hit-o-miss'
  | 'alto-el-lapiz'
  | 'trivial-battle'
  | 'que-dirias';

export interface ActiveSessionData {
  gameType: SupportedGameType;
  roomCode: string;
  playerId: string;
  timestamp: number;
}

const SESSION_STORAGE_KEY = 'fiesta_active_game_session';
const MAX_SESSION_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours

export const sessionRecovery = {
  /**
   * Save the active game session to persistent storage and update URL without page reload.
   */
  saveActiveSession(data: { gameType: SupportedGameType; roomCode: string; playerId: string }): void {
    if (typeof window === 'undefined') return;
    const rawCode = typeof data?.roomCode === 'string' ? data.roomCode.trim() : '';
    if (!rawCode) return;

    const session: ActiveSessionData = {
      gameType: data.gameType,
      roomCode: rawCode.toUpperCase(),
      playerId: data.playerId || '',
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch (e) {
      console.warn('[sessionRecovery] Failed to write session to localStorage:', e);
    }

    // Keep URL in sync (?game=...&room=...)
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('game', session.gameType);
      url.searchParams.set('room', session.roomCode);
      window.history.replaceState({ path: url.toString() }, '', url.toString());
    } catch (e) {
      // Ignore URL update errors in sandboxed environments
    }
  },

  /**
   * Retrieve active session if valid and not expired.
   */
  getActiveSession(): ActiveSessionData | null {
    if (typeof window === 'undefined') return null;

    try {
      // 1. Check URL parameters first for explicit room navigation
      const params = new URLSearchParams(window.location.search);
      const urlGame = params.get('game') as SupportedGameType | null;
      const urlRoom = params.get('room');

      // 2. Read stored session
      const stored = localStorage.getItem(SESSION_STORAGE_KEY);
      if (stored) {
        const parsed: ActiveSessionData = JSON.parse(stored);
        const age = Date.now() - parsed.timestamp;

        if (age < MAX_SESSION_AGE_MS) {
          // If URL specifies a different room, prefer URL room if game matches
          if (urlRoom && urlGame && (urlGame !== parsed.gameType || urlRoom !== parsed.roomCode)) {
            return {
              gameType: urlGame,
              roomCode: urlRoom.toUpperCase().trim(),
              playerId: parsed.playerId,
              timestamp: Date.now(),
            };
          }
          return parsed;
        }
      }

      // 3. Fallback to URL parameters if valid
      if (
        urlRoom &&
        urlGame &&
        [
          'la-bomba',
          'la-peor-respuesta',
          'pinturillo',
          'palabra-secreta',
          'codigo-rojo',
          'coartada',
          'entre-topos',
          'la_cantina_del_farol',
          'fortunarium',
          'la-cripta',
          'cuanto-te-atreves',
          'uno-sobra',
          'el-precio-justo',
          'adivina-como-puedas',
          'top-5-imposible',
          'rarisimo',
          'hit-o-miss',
          'alto-el-lapiz',
          'trivial-battle',
          'que-dirias',
        ].includes(urlGame)
      ) {
        const playerId =
          localStorage.getItem('fam2play_qd_player_id') ||
          localStorage.getItem('fam2play_trivial_player_id') ||
          localStorage.getItem('fam2play_alto_player_id') ||
          localStorage.getItem('fam2play_hit_o_miss_player_id') ||
          localStorage.getItem('fam2play_rarisimo_player_id') ||
          localStorage.getItem('fam2play_t5i_player_id') ||
          localStorage.getItem('fam2play_acp_player_id') ||
          localStorage.getItem('fam2play_la_cripta_player_id') ||
          localStorage.getItem('fam2play_fortunarium_player_id') ||
          localStorage.getItem('fam2play_cantina_player_id') ||
          localStorage.getItem('fam2play_player_id') ||
          localStorage.getItem('fiesta_playerId') ||
          localStorage.getItem('pinturillo_playerId') ||
          '';
        return {
          gameType: urlGame,
          roomCode: urlRoom.toUpperCase().trim(),
          playerId,
          timestamp: Date.now(),
        };
      }
    } catch (e) {
      console.warn('[sessionRecovery] Error reading active session:', e);
    }

    return null;
  },

  /**
   * Clear active session upon explicit user departure or room cancellation.
   */
  clearActiveSession(): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (e) {
      // Ignore
    }

    // Clean URL parameters
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('game');
      url.searchParams.delete('room');
      window.history.replaceState({ path: url.pathname }, '', url.pathname);
    } catch (e) {
      // Ignore
    }
  },

  /**
   * Backward-compatible aliases
   */
  save(gameTypeOrData: SupportedGameType | { gameType: SupportedGameType; roomCode: string; playerId: string }, data?: { code?: string; roomCode?: string; playerId: string; gameType?: SupportedGameType }) {
    if (typeof gameTypeOrData === 'object') {
      this.saveActiveSession(gameTypeOrData);
    } else if (data) {
      this.saveActiveSession({
        gameType: gameTypeOrData,
        roomCode: data.code || data.roomCode || '',
        playerId: data.playerId || '',
      });
    }
  },

  get(gameType?: SupportedGameType): { code: string; playerId?: string; gameType?: SupportedGameType } | null {
    const session = this.getActiveSession();
    if (!session) return null;
    if (gameType && session.gameType !== gameType) return null;
    return {
      code: session.roomCode,
      playerId: session.playerId,
      gameType: session.gameType,
    };
  },

  clear(_gameType?: SupportedGameType) {
    this.clearActiveSession();
  },
};
