import { NextRequest, NextResponse } from 'next/server';

/**
 * Simple API key authentication middleware
 *
 * In production, replace this with proper authentication:
 * - JWT tokens
 * - OAuth
 * - Session-based auth
 *
 * Usage:
 * - Set API_AUTH_KEY in .env.local
 * - Clients must send 'x-api-key' header with requests
 */

export function withAuth(
  handler: (req: NextRequest, context?: { params: Promise<Record<string, string>> }) => Promise<Response>
) {
  return async (req: NextRequest, context?: { params: Promise<Record<string, string>> }) => {
    // Skip auth in development if API_AUTH_KEY not set
    const authKey = process.env.API_AUTH_KEY;
    if (!authKey) {
      console.warn('API_AUTH_KEY not set - authentication disabled');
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
 * Returns null for unauthenticated requests
 */
export function getUserId(req: NextRequest): string | null {
  // For now, return a default user ID
  // In production, extract from JWT or session
  const authKey = req.headers.get('x-api-key');
  return authKey ? 'default-user' : null;
}
