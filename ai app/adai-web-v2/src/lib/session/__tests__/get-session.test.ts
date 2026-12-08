import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionId,
  getOrCreateSession,
  setSessionCookie,
  verifySessionOwnership,
  createResponseWithSession,
  COOKIE_NAME,
} from '../get-session';
import { sessionStore } from '../session-store';

// Mock sessionStore
vi.mock('../session-store', () => ({
  sessionStore: {
    exists: vi.fn(),
    touch: vi.fn(),
    create: vi.fn(),
  },
}));

describe('get-session utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getSessionId()', () => {
    it('returns session ID from cookie', () => {
      const mockSessionId = 'test-session-123';
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=${mockSessionId}`,
        },
      });

      const sessionId = getSessionId(request);
      expect(sessionId).toBe(mockSessionId);
    });

    it('returns null when no cookie present', () => {
      const request = new NextRequest('http://localhost/api/test');

      const sessionId = getSessionId(request);
      expect(sessionId).toBeNull();
    });

    it('returns null when cookie has different name', () => {
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: 'other_cookie=some-value',
        },
      });

      const sessionId = getSessionId(request);
      expect(sessionId).toBeNull();
    });
  });

  describe('getOrCreateSession()', () => {
    it('returns existing session ID and touches it', () => {
      const existingSessionId = 'existing-session-456';
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=${existingSessionId}`,
        },
      });

      vi.mocked(sessionStore.exists).mockReturnValue(true);

      const sessionId = getOrCreateSession(request);

      expect(sessionId).toBe(existingSessionId);
      expect(sessionStore.exists).toHaveBeenCalledWith(existingSessionId);
      expect(sessionStore.touch).toHaveBeenCalledWith(existingSessionId);
    });

    it('creates new session when no cookie present', () => {
      const newSessionId = 'new-session-789';
      const request = new NextRequest('http://localhost/api/test');

      vi.mocked(sessionStore.create).mockReturnValue(newSessionId);

      const sessionId = getOrCreateSession(request);

      expect(sessionId).toBe(newSessionId);
      expect(sessionStore.create).toHaveBeenCalled();
    });

    it('creates new session when existing session is invalid', () => {
      const invalidSessionId = 'invalid-session';
      const newSessionId = 'new-session-789';
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=${invalidSessionId}`,
        },
      });

      vi.mocked(sessionStore.exists).mockReturnValue(false);
      vi.mocked(sessionStore.create).mockReturnValue(newSessionId);

      const sessionId = getOrCreateSession(request);

      expect(sessionId).toBe(newSessionId);
      expect(sessionStore.exists).toHaveBeenCalledWith(invalidSessionId);
      expect(sessionStore.create).toHaveBeenCalled();
    });
  });

  describe('setSessionCookie()', () => {
    it('sets cookie on response with correct options', () => {
      const response = NextResponse.json({ success: true });
      const sessionId = 'session-to-set';

      setSessionCookie(response, sessionId);

      const setCookieHeader = response.headers.get('set-cookie');
      expect(setCookieHeader).toContain(`${COOKIE_NAME}=${sessionId}`);
      expect(setCookieHeader).toContain('HttpOnly');
      expect(setCookieHeader?.toLowerCase()).toContain('samesite=lax');
      expect(setCookieHeader).toContain('Path=/');
      expect(setCookieHeader).toContain('Max-Age=86400'); // 24 hours
    });
  });

  describe('verifySessionOwnership()', () => {
    it('returns true when sessions match', () => {
      const sessionId = 'matching-session';
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=${sessionId}`,
        },
      });

      const result = verifySessionOwnership(request, sessionId);
      expect(result).toBe(true);
    });

    it('returns false when sessions do not match', () => {
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=session-a`,
        },
      });

      const result = verifySessionOwnership(request, 'session-b');
      expect(result).toBe(false);
    });

    it('returns false when request has no session', () => {
      const request = new NextRequest('http://localhost/api/test');

      const result = verifySessionOwnership(request, 'some-session');
      expect(result).toBe(false);
    });

    it('returns true when resource has no session (legacy/backward compatibility)', () => {
      const request = new NextRequest('http://localhost/api/test', {
        headers: {
          cookie: `${COOKIE_NAME}=any-session`,
        },
      });

      const result = verifySessionOwnership(request, undefined);
      expect(result).toBe(true);
    });
  });

  describe('createResponseWithSession()', () => {
    it('creates response with session cookie', () => {
      const sessionId = 'new-session';
      const data = { message: 'success' };

      const response = createResponseWithSession(data, sessionId);

      const setCookieHeader = response.headers.get('set-cookie');
      expect(setCookieHeader).toContain(`${COOKIE_NAME}=${sessionId}`);
    });

    it('passes through response init options', () => {
      const sessionId = 'new-session';
      const data = { error: 'not found' };

      const response = createResponseWithSession(data, sessionId, { status: 404 });

      expect(response.status).toBe(404);
    });
  });
});
