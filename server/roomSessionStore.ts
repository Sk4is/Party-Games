import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Shared server-authoritative session & reconnect token helper.
 * Separates transient WebSocket connection lifecycle from room membership
 * and secures player identity recovery across network drops and refreshes.
 */

export type RoomConnectionStatus = 'connected' | 'disconnected' | 'reconnecting' | 'left';

/**
 * Conservative, generous timeouts to prevent false removals caused by:
 * - Mobile screen locks / tab switching
 * - Wi-Fi <-> mobile data handoffs
 * - Slow browser refreshes / temporary signal drops
 */
export const SESSION_STABILITY_POLICY = {
  /** Player membership survives temporary disconnects for 10 minutes before expiring. */
  RECONNECT_WINDOW_MS: 10 * 60 * 1000,
  /** Host control is preserved for 2 minutes before deterministic migration to next connected player. */
  HOST_TRANSFER_GRACE_MS: 2 * 60 * 1000,
  /** Rooms where everyone is temporarily disconnected stay intact for 15 minutes. */
  EMPTY_ROOM_CLEANUP_MS: 15 * 60 * 1000,
} as const;

const TOKEN_BYTES = 24;
const SNAPSHOT_ROOT = path.resolve(os.tmpdir(), 'fam2play-room-snapshots');

function makeSessionKey(roomCode: string, playerId: string): string {
  return `${roomCode.trim().toUpperCase()}::${playerId.trim()}`;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

class RoomSessionStore {
  private tokens = new Map<string, { token: string; issuedAt: number; lastSeenAt: number }>();

  /**
   * Issues or retrieves a stable reconnect token for a player in a room.
   * Never expose this token in public room broadcasts — send it only to the owning client.
   */
  public issueToken(roomCode: string, playerId: string): string {
    const key = makeSessionKey(roomCode, playerId);
    const existing = this.tokens.get(key);
    const now = Date.now();
    if (existing) {
      existing.lastSeenAt = now;
      return existing.token;
    }
    const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
    this.tokens.set(key, { token, issuedAt: now, lastSeenAt: now });
    return token;
  }

  /**
   * Validates a presented reconnect token using constant-time comparison.
   * If no token has ever been issued for the key, returns true only when allowLegacyNoToken is true
   * (supporting backward compatibility with automated clients or pre-upgrade sessions).
   */
  public verifyToken(
    roomCode: string,
    playerId: string,
    presentedToken?: string | null,
    allowLegacyNoToken = true
  ): boolean {
    const key = makeSessionKey(roomCode, playerId);
    const record = this.tokens.get(key);
    if (!record) {
      return allowLegacyNoToken;
    }
    if (!presentedToken || typeof presentedToken !== 'string') {
      return allowLegacyNoToken;
    }
    const ok = timingSafeHexEqual(record.token, presentedToken.trim());
    if (ok) {
      record.lastSeenAt = Date.now();
    }
    return ok;
  }

  public touch(roomCode: string, playerId: string): void {
    const record = this.tokens.get(makeSessionKey(roomCode, playerId));
    if (record) {
      record.lastSeenAt = Date.now();
    }
  }

  public revokePlayer(roomCode: string, playerId: string): void {
    this.tokens.delete(makeSessionKey(roomCode, playerId));
  }

  public clearRoom(roomCode: string): void {
    const prefix = `${roomCode.trim().toUpperCase()}::`;
    for (const key of this.tokens.keys()) {
      if (key.startsWith(prefix)) {
        this.tokens.delete(key);
      }
    }
  }

  private resolveSafeSnapshotFile(namespace: string): string | null {
    const safeNs = namespace.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeNs) return null;
    const candidate = path.resolve(SNAPSHOT_ROOT, `${safeNs}.json`);
    const rootWithSep = SNAPSHOT_ROOT.endsWith(path.sep) ? SNAPSHOT_ROOT : `${SNAPSHOT_ROOT}${path.sep}`;
    if (!candidate.startsWith(rootWithSep)) return null;
    return candidate;
  }

  /**
   * Atomically persists a non-sensitive JSON snapshot (e.g. recent history or active rooms)
   * into an OS temp directory confined to SNAPSHOT_ROOT. Best-effort; never throws.
   */
  public saveSnapshot<T>(namespace: string, data: T): void {
    try {
      const target = this.resolveSafeSnapshotFile(namespace);
      if (!target) return;
      fs.mkdirSync(SNAPSHOT_ROOT, { recursive: true });
      const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
      fs.renameSync(tmp, target);
    } catch {
      // Non-fatal: keep running with in-memory authoritative state
    }
  }

  /**
   * Loads a previously saved snapshot if present and readable.
   */
  public loadSnapshot<T>(namespace: string): T | null {
    try {
      const target = this.resolveSafeSnapshotFile(namespace);
      if (!target || !fs.existsSync(target)) return null;
      const raw = fs.readFileSync(target, 'utf8');
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}

export const roomSessionStore = new RoomSessionStore();
