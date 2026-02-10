/**
 * In-memory session store with automatic 24-hour TTL cleanup
 *
 * Provides session management for tracking video job ownership.
 * Sessions are stored in memory and automatically cleaned up after 24 hours.
 *
 * NOTE: This is suitable for single-instance deployments.
 * For multi-instance production, use Redis or a distributed cache.
 */

export interface SessionData {
  sessionId: string;
  createdAt: Date;
  lastActivity: Date;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

class SessionStore {
  private store = new Map<string, SessionData>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Start automatic cleanup on server-side only
    if (typeof window === 'undefined') {
      this.cleanupTimer = setInterval(() => this.cleanup(), CLEANUP_INTERVAL_MS);
    }
  }

  /**
   * Create a new session
   * @returns The new session ID (UUID)
   */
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

  /**
   * Get a session by ID
   * @returns Session data if valid and not expired, null otherwise
   */
  get(sessionId: string): SessionData | null {
    const session = this.store.get(sessionId);

    if (!session) {
      return null;
    }

    // Check if expired
    if (this.isExpired(session)) {
      this.store.delete(sessionId);
      return null;
    }

    return session;
  }

  /**
   * Update session's lastActivity timestamp
   * Extends the session's effective lifetime
   */
  touch(sessionId: string): void {
    const session = this.store.get(sessionId);

    if (session && !this.isExpired(session)) {
      session.lastActivity = new Date();
      this.store.set(sessionId, session);
    }
  }

  /**
   * Check if a session exists and is valid
   */
  exists(sessionId: string): boolean {
    return this.get(sessionId) !== null;
  }

  /**
   * Remove expired sessions from the store
   * Called automatically by cleanup timer
   */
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

  /**
   * Get the number of active sessions
   */
  size(): number {
    return this.store.size;
  }

  /**
   * Check if a session is expired (older than 24 hours since last activity)
   */
  private isExpired(session: SessionData): boolean {
    const now = Date.now();
    return now - session.lastActivity.getTime() > SESSION_TTL_MS;
  }

  /**
   * Destroy the session store and cleanup timer
   * Call when shutting down the server
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.store.clear();
  }

  /**
   * Delete a specific session
   */
  delete(sessionId: string): boolean {
    return this.store.delete(sessionId);
  }
}

// Export singleton instance
export const sessionStore = new SessionStore();

// Export class for testing purposes
export { SessionStore };
