/**
 * API Key Authentication Middleware
 *
 * Simple API key authentication for protecting API routes.
 * In production, consider upgrading to:
 * - JWT tokens
 * - OAuth
 * - Session-based auth with proper identity provider
 *
 * Usage:
 * - Set API_AUTH_KEY in .env.local
 * - Clients must send 'x-api-key' header with requests
 * - If API_AUTH_KEY is not set, authentication is disabled (dev mode)
 */

import { NextRequest, NextResponse } from 'next/server';

type RouteHandler = (
  req: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => Promise<Response>;

/**
 * Wrap a route handler with API key authentication
 *
 * @example
 * ```ts
 * async function handlePost(request: NextRequest) {
 *   // Your handler logic
 * }
 * export const POST = withAuth(handlePost);
 * ```
 */
export function withAuth(handler: RouteHandler): RouteHandler {
  return async (req: NextRequest, context?: { params: Promise<Record<string, string>> }) => {
    // Skip auth in development if API_AUTH_KEY not set
    const authKey = process.env.API_AUTH_KEY;
    if (!authKey) {
      // Log warning in development only
      if (process.env.NODE_ENV === 'development') {
        console.warn('[auth] API_AUTH_KEY not set - authentication disabled');
      }
      return handler(req, context);
    }

    const requestKey = req.headers.get('x-api-key');

    if (!requestKey || requestKey !== authKey) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    return handler(req, context);
  };
}

/**
 * Extract user ID from request
 * Returns a default user ID for authenticated requests, null otherwise
 *
 * In production, replace this with proper user extraction from JWT or session
 */
export function getUserId(req: NextRequest): string | null {
  const authKey = process.env.API_AUTH_KEY;

  // If no auth configured, return default user
  if (!authKey) {
    return 'default-user';
  }

  // Check if authenticated
  const requestKey = req.headers.get('x-api-key');
  return requestKey === authKey ? 'authenticated-user' : null;
}

/**
 * Check if a request is authenticated
 * Useful for conditional logic without full middleware wrapping
 */
export function isAuthenticated(req: NextRequest): boolean {
  const authKey = process.env.API_AUTH_KEY;

  // No auth configured = everyone is "authenticated"
  if (!authKey) {
    return true;
  }

  const requestKey = req.headers.get('x-api-key');
  return requestKey === authKey;
}
