import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { SessionStore } from '../session-store';

describe('SessionStore', () => {
  let store: SessionStore;

  beforeEach(() => {
    // Create fresh store for each test
    store = new SessionStore();
    vi.useFakeTimers();
  });

  afterEach(() => {
    store.destroy();
    vi.useRealTimers();
  });

  describe('create()', () => {
    it('returns a unique session ID', () => {
      const sessionId1 = store.create();
      const sessionId2 = store.create();

      expect(sessionId1).toBeTruthy();
      expect(sessionId2).toBeTruthy();
      expect(sessionId1).not.toBe(sessionId2);
    });

    it('returns a non-empty string ID', () => {
      const sessionId = store.create();
      expect(typeof sessionId).toBe('string');
      expect(sessionId.length).toBeGreaterThan(0);
    });

    it('stores the session with createdAt and lastActivity', () => {
      const sessionId = store.create();
      const session = store.get(sessionId);

      expect(session).not.toBeNull();
      expect(session?.sessionId).toBe(sessionId);
      expect(session?.createdAt).toBeInstanceOf(Date);
      expect(session?.lastActivity).toBeInstanceOf(Date);
    });
  });

  describe('get()', () => {
    it('returns session data for valid session', () => {
      const sessionId = store.create();
      const session = store.get(sessionId);

      expect(session).not.toBeNull();
      expect(session?.sessionId).toBe(sessionId);
    });

    it('returns null for non-existent session', () => {
      const session = store.get('non-existent-id');
      expect(session).toBeNull();
    });

    it('returns null for expired session (older than 24 hours)', () => {
      const sessionId = store.create();

      // Advance time by 25 hours
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);

      const session = store.get(sessionId);
      expect(session).toBeNull();
    });

    it('returns session data for session within 24 hours', () => {
      const sessionId = store.create();

      // Advance time by 23 hours
      vi.advanceTimersByTime(23 * 60 * 60 * 1000);

      const session = store.get(sessionId);
      expect(session).not.toBeNull();
    });
  });

  describe('touch()', () => {
    it('updates lastActivity timestamp', () => {
      const sessionId = store.create();
      const originalSession = store.get(sessionId);
      const originalActivity = originalSession?.lastActivity.getTime();

      // Advance time by 1 hour
      vi.advanceTimersByTime(60 * 60 * 1000);

      store.touch(sessionId);
      const updatedSession = store.get(sessionId);

      expect(updatedSession?.lastActivity.getTime()).toBeGreaterThan(originalActivity!);
    });

    it('extends session lifetime', () => {
      const sessionId = store.create();

      // Advance time by 23 hours and touch
      vi.advanceTimersByTime(23 * 60 * 60 * 1000);
      store.touch(sessionId);

      // Advance another 2 hours (would be expired without touch)
      vi.advanceTimersByTime(2 * 60 * 60 * 1000);

      const session = store.get(sessionId);
      expect(session).not.toBeNull();
    });

    it('does nothing for non-existent session', () => {
      // Should not throw
      expect(() => store.touch('non-existent-id')).not.toThrow();
    });

    it('does nothing for expired session', () => {
      const sessionId = store.create();

      // Advance time by 25 hours
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);

      // Touch the expired session
      store.touch(sessionId);

      // Should still be null
      const session = store.get(sessionId);
      expect(session).toBeNull();
    });
  });

  describe('exists()', () => {
    it('returns true for valid session', () => {
      const sessionId = store.create();
      expect(store.exists(sessionId)).toBe(true);
    });

    it('returns false for non-existent session', () => {
      expect(store.exists('non-existent-id')).toBe(false);
    });

    it('returns false for expired session', () => {
      const sessionId = store.create();

      // Advance time by 25 hours
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);

      expect(store.exists(sessionId)).toBe(false);
    });
  });

  describe('cleanup()', () => {
    it('removes expired sessions', () => {
      const sessionId1 = store.create();
      const sessionId2 = store.create();

      // Advance time by 25 hours
      vi.advanceTimersByTime(25 * 60 * 60 * 1000);

      // Create a new session (not expired)
      const sessionId3 = store.create();

      store.cleanup();

      expect(store.exists(sessionId1)).toBe(false);
      expect(store.exists(sessionId2)).toBe(false);
      expect(store.exists(sessionId3)).toBe(true);
    });

    it('keeps non-expired sessions', () => {
      const sessionId = store.create();

      // Advance time by 23 hours (not expired)
      vi.advanceTimersByTime(23 * 60 * 60 * 1000);

      store.cleanup();

      expect(store.exists(sessionId)).toBe(true);
    });
  });

  describe('size()', () => {
    it('returns 0 for empty store', () => {
      expect(store.size()).toBe(0);
    });

    it('returns correct count after creating sessions', () => {
      store.create();
      store.create();
      store.create();

      expect(store.size()).toBe(3);
    });
  });

  describe('delete()', () => {
    it('removes a session', () => {
      const sessionId = store.create();
      expect(store.exists(sessionId)).toBe(true);

      const deleted = store.delete(sessionId);

      expect(deleted).toBe(true);
      expect(store.exists(sessionId)).toBe(false);
    });

    it('returns false for non-existent session', () => {
      const deleted = store.delete('non-existent-id');
      expect(deleted).toBe(false);
    });
  });

  describe('destroy()', () => {
    it('clears all sessions', () => {
      store.create();
      store.create();
      store.create();

      expect(store.size()).toBe(3);

      store.destroy();

      expect(store.size()).toBe(0);
    });
  });
});
