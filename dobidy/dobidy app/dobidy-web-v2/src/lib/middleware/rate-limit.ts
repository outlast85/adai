import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Rate limiter interface — implement this for alternative backends (e.g. Redis)
 */
export interface IRateLimiter {
  check(key: string, limit: number, windowMs: number): RateLimitResult;
  destroy(): void;
}

/**
 * In-memory rate limiter.
 *
 * NOTE: Not suitable for multi-instance production.
 * TODO: When REDIS_URL is set, use Redis-backed implementation.
 */
class MemoryRateLimiter implements IRateLimiter {
  private store = new Map<string, RateLimitEntry>();
  private readonly cleanupInterval = 60000; // 1 minute
  private readonly maxEntries = 10000; // Maximum entries to prevent memory buildup
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Cleanup expired entries periodically
    if (typeof window === 'undefined') {
      this.cleanupTimer = setInterval(() => this.cleanup(), this.cleanupInterval);
    }
  }

  check(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();

    // Enforce max entries to prevent memory buildup
    if (this.store.size > this.maxEntries) {
      this.cleanup();
    }

    const entry = this.store.get(key);

    // No entry or expired - allow and create new entry
    if (!entry || now > entry.resetAt) {
      const resetAt = now + windowMs;
      this.store.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: limit - 1, resetAt };
    }

    // Within window - check limit
    if (entry.count >= limit) {
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    // Increment count
    entry.count++;
    this.store.set(key, entry);
    return { allowed: true, remaining: limit - entry.count, resetAt: entry.resetAt };
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (now > entry.resetAt) {
        this.store.delete(key);
      }
    }
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.store.clear();
  }
}

/**
 * Create a rate limiter instance.
 * Currently returns MemoryRateLimiter.
 * TODO: Return Redis-backed limiter when REDIS_URL env var is set.
 */
export function createRateLimiter(): IRateLimiter {
  return new MemoryRateLimiter();
}

const rateLimiter: IRateLimiter = createRateLimiter();

export { MemoryRateLimiter };

export interface RateLimitConfig {
  limit: number;      // Max requests
  window: number;     // Time window in milliseconds
  keyGenerator?: (req: NextRequest) => string;  // Custom key function
}

/**
 * Rate limiting middleware
 *
 * Default: 100 requests per 15 minutes per IP
 */
export function withRateLimit(
  handler: (req: NextRequest) => Promise<Response>,
  config: RateLimitConfig = { limit: 100, window: 15 * 60 * 1000 }
) {
  return async (req: NextRequest) => {
    const key = config.keyGenerator
      ? config.keyGenerator(req)
      : getClientKey(req);

    const result = rateLimiter.check(key, config.limit, config.window);

    if (!result.allowed) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': config.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': result.resetAt.toString(),
            'Retry-After': Math.ceil((result.resetAt - Date.now()) / 1000).toString(),
          },
        }
      );
    }

    const response = await handler(req);

    // Add rate limit headers
    response.headers.set('X-RateLimit-Limit', config.limit.toString());
    response.headers.set('X-RateLimit-Remaining', result.remaining.toString());
    response.headers.set('X-RateLimit-Reset', result.resetAt.toString());

    return response;
  };
}

/**
 * Generate a unique key for the client
 * Uses IP address or forwarded-for header
 */
function getClientKey(req: NextRequest): string {
  // Try to get real IP (Vercel, Cloudflare, etc.)
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');

  const ip = forwarded?.split(',')[0] || realIp || 'unknown';
  return `ratelimit:${ip}`;
}

/**
 * Stricter rate limit for expensive operations (video generation)
 * 10 requests per hour
 */
export function withStrictRateLimit(
  handler: (req: NextRequest) => Promise<Response>
) {
  return withRateLimit(handler, {
    limit: 10,
    window: 60 * 60 * 1000, // 1 hour
  });
}
