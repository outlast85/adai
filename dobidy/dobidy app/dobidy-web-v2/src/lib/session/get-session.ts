/**
 * Session management utilities for Next.js API routes
 *
 * Provides functions to get, create, and manage session cookies.
 * Sessions are stored server-side in the SessionStore.
 */

import { NextRequest, NextResponse } from 'next/server';
import { sessionStore } from './session-store';

const COOKIE_NAME = 'dobidy_session';
const COOKIE_MAX_AGE = 24 * 60 * 60; // 24 hours in seconds

/**
 * Extract session ID from request cookies
 * @returns Session ID if present, null otherwise
 */
export function getSessionId(request: NextRequest): string | null {
  const cookie = request.cookies.get(COOKIE_NAME);
  return cookie?.value || null;
}

/**
 * Get an existing valid session or create a new one
 * Also touches the session to update lastActivity
 *
 * @returns Session ID (existing or newly created)
 */
export function getOrCreateSession(request: NextRequest): string {
  const existingSessionId = getSessionId(request);

  // Check if existing session is valid
  if (existingSessionId && sessionStore.exists(existingSessionId)) {
    sessionStore.touch(existingSessionId);
    return existingSessionId;
  }

  // Create new session
  return sessionStore.create();
}

/**
 * Set the session cookie on a response
 * Configures httpOnly, secure (in production), sameSite, and maxAge
 */
export function setSessionCookie(response: NextResponse, sessionId: string): void {
  response.cookies.set(COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

/**
 * Verify that a session owns a specific resource
 * Useful for checking job ownership
 *
 * @param request - The incoming request
 * @param resourceSessionId - The session ID associated with the resource
 * @returns true if the request's session matches the resource's session
 */
export function verifySessionOwnership(
  request: NextRequest,
  resourceSessionId: string | undefined
): boolean {
  const requestSessionId = getSessionId(request);

  // No session in request - not authorized
  if (!requestSessionId) {
    return false;
  }

  // Resource has no session (legacy job) - allow access
  // This maintains backward compatibility with existing jobs
  if (!resourceSessionId) {
    return true;
  }

  // Check if sessions match
  return requestSessionId === resourceSessionId;
}

/**
 * Create a NextResponse with session cookie already set
 * Convenience function for API routes that need to set session on response
 */
export function createResponseWithSession(
  data: unknown,
  sessionId: string,
  init?: ResponseInit
): NextResponse {
  const response = NextResponse.json(data, init);
  setSessionCookie(response, sessionId);
  return response;
}

// Export cookie name for use in tests
export { COOKIE_NAME };
