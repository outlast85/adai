/**
 * Session management module
 *
 * Provides server-side session tracking for video job ownership.
 */

export { sessionStore, SessionStore } from './session-store';
export type { SessionData } from './session-store';

export {
  getSessionId,
  getOrCreateSession,
  setSessionCookie,
  verifySessionOwnership,
  createResponseWithSession,
  COOKIE_NAME,
} from './get-session';
