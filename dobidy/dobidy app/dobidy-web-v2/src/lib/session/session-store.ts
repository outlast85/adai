/**
 * Session Store with pluggable backend
 *
 * Provides session management for tracking video job ownership.
 * Currently uses in-memory storage (suitable for single-instance deployments).
 *
 * TODO: When REDIS_URL is set, use Redis-backed implementation for multi-instance production.
 */

export interface SessionData {
  sessionId: string;
  createdAt: Date;
  lastActivity: Date;
}

/**
 * Session store interface — implement this for alternative backends (e.g. Redis)
 */
export interface ISessionStore {
  create(): string;
  get(sessionId: string): SessionData | null;
  touch(sessionId: string): void;
  exists(sessionId: string): boolean;
  cleanup(): void;
  size(): number;
  destroy(): void;
  delete(sessionId: string): boolean;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

class MemorySessionStore implements ISessionStore {
  private store = new Map<string, SessionData>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Start automatic cleanup on server-side only
    if (typeof window === 'undefined') {
      this.cleanupTimer = setInterval(() => this.cleanup(), CLEANUP_INTERVAL_MS);
    }
  }

  create(): string {
    const sessionId = crypto.randomUUID();
    const now = new Date();

    this.store.set(sessionId, {
      sessionId,
      createdAt: now,
      lastActivity: now,
    });

    return sessionId;
  }

  get(sessionId: string): SessionData | null {
    const session = this.store.get(sessionId);

    if (!session) {
      return null;
    }

    if (this.isExpired(session)) {
      this.store.delete(sessionId);
      return null;
    }

    return session;
  }

  touch(sessionId: string): void {
    const session = this.store.get(sessionId);

    if (session && !this.isExpired(session)) {
      session.lastActivity = new Date();
      this.store.set(sessionId, session);
    }
  }

  exists(sessionId: string): boolean {
    return this.get(sessionId) !== null;
  }

  cleanup(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [sessionId, session] of this.store) {
      if (this.isExpired(session)) {
        this.store.delete(sessionId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`[session-store] Cleaned up ${cleaned} expired sessions`);
    }
  }

  size(): number {
    return this.store.size;
  }

  private isExpired(session: SessionData): boolean {
    const now = Date.now();
    return now - session.lastActivity.getTime() > SESSION_TTL_MS;
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.store.clear();
  }

  delete(sessionId: string): boolean {
    return this.store.delete(sessionId);
  }
}

/**
 * Create a session store instance.
 * Currently returns MemorySessionStore.
 * TODO: Return Redis-backed store when REDIS_URL env var is set.
 */
export function createSessionStore(): ISessionStore {
  return new MemorySessionStore();
}

// Export singleton instance
export const sessionStore: ISessionStore = createSessionStore();

// Export class for testing purposes
export { MemorySessionStore, MemorySessionStore as SessionStore };
