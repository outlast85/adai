import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { withRateLimit, type RateLimitConfig } from '../rate-limit';

function makeRequest(ip = '127.0.0.1'): NextRequest {
  const req = new NextRequest('http://localhost/api/test', {
    method: 'POST',
  });
  // Simulate x-forwarded-for header for IP tracking
  req.headers.set('x-forwarded-for', ip);
  return req;
}

const okHandler = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });

describe('withRateLimit', () => {
  const config: RateLimitConfig = { limit: 3, window: 60_000 };

  it('allows requests within the limit', async () => {
    const handler = withRateLimit(okHandler, config);
    const res = await handler(makeRequest('10.0.0.1'));
    expect(res.status).toBe(200);
    expect(res.headers.get('X-RateLimit-Limit')).toBe('3');
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('2');
  });

  it('returns 429 when limit is exceeded', async () => {
    const handler = withRateLimit(okHandler, config);
    const ip = '10.0.0.2';

    // Use up the limit
    await handler(makeRequest(ip)); // 1
    await handler(makeRequest(ip)); // 2
    await handler(makeRequest(ip)); // 3

    // 4th request should be rate-limited
    const res = await handler(makeRequest(ip));
    expect(res.status).toBe(429);

    const body = await res.json();
    expect(body.error).toBe('Too many requests');
    expect(typeof body.retryAfter).toBe('number');
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(res.headers.get('Retry-After')).toBeTruthy();
  });

  it('tracks different IPs independently', async () => {
    const handler = withRateLimit(okHandler, config);

    // Use up limit for IP-A
    await handler(makeRequest('10.0.1.1'));
    await handler(makeRequest('10.0.1.1'));
    await handler(makeRequest('10.0.1.1'));

    // IP-A is now rate-limited
    const resA = await handler(makeRequest('10.0.1.1'));
    expect(resA.status).toBe(429);

    // IP-B should still be allowed
    const resB = await handler(makeRequest('10.0.1.2'));
    expect(resB.status).toBe(200);
  });

  it('resets after window expires', async () => {
    // Use a very short window
    const shortConfig: RateLimitConfig = { limit: 1, window: 50 };
    const handler = withRateLimit(okHandler, shortConfig);
    const ip = '10.0.2.1';

    await handler(makeRequest(ip)); // 1 - allowed
    const res1 = await handler(makeRequest(ip)); // 2 - rate-limited
    expect(res1.status).toBe(429);

    // Wait for window to expire
    await new Promise((r) => setTimeout(r, 60));

    // Should be allowed again
    const res2 = await handler(makeRequest(ip));
    expect(res2.status).toBe(200);
  });

  it('sets correct rate limit headers on successful requests', async () => {
    const handler = withRateLimit(okHandler, { limit: 5, window: 60_000 });
    const ip = '10.0.3.1';

    const res1 = await handler(makeRequest(ip));
    expect(res1.headers.get('X-RateLimit-Limit')).toBe('5');
    expect(res1.headers.get('X-RateLimit-Remaining')).toBe('4');
    expect(res1.headers.get('X-RateLimit-Reset')).toBeTruthy();

    const res2 = await handler(makeRequest(ip));
    expect(res2.headers.get('X-RateLimit-Remaining')).toBe('3');
  });
});
