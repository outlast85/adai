/**
 * Centralized Rate Limit Configuration
 *
 * All API route rate limits defined in one place.
 */

import type { RateLimitConfig } from '@/lib/middleware/rate-limit';

const MINUTE = 60 * 1000;
const FIFTEEN_MINUTES = 15 * MINUTE;
const HOUR = 60 * MINUTE;

/**
 * Rate limit configurations keyed by route name.
 */
export const RATE_LIMITS: Record<string, RateLimitConfig> = {
  // Chat / Streaming
  'chat':                { limit: 50,  window: FIFTEEN_MINUTES },

  // AI generation (expensive OpenAI calls)
  'scenarios':           { limit: 20,  window: FIFTEEN_MINUTES },
  'beats':               { limit: 30,  window: FIFTEEN_MINUTES },
  'production':          { limit: 20,  window: FIFTEEN_MINUTES },

  // Image generation
  'beats-images':        { limit: 60,  window: FIFTEEN_MINUTES },
  'multishot-images':    { limit: 20,  window: FIFTEEN_MINUTES },
  'multishot-prompts':   { limit: 20,  window: FIFTEEN_MINUTES },

  // Audio
  'tts':                 { limit: 30,  window: FIFTEEN_MINUTES },
  'music':               { limit: 100, window: FIFTEEN_MINUTES },

  // Video generation (very expensive)
  'video-generate':      { limit: 10,  window: HOUR },
  'multishot-generate':  { limit: 10,  window: HOUR },

  // Status polling (cheap)
  'video-status':        { limit: 100, window: MINUTE },
  'video-stream':        { limit: 10,  window: MINUTE },
  'multishot-status':    { limit: 100, window: MINUTE },
};

/**
 * Get rate limit config for a route.
 * Falls back to a sensible default if the route is unknown.
 */
export function getRateLimit(route: string): RateLimitConfig {
  return RATE_LIMITS[route] ?? { limit: 100, window: FIFTEEN_MINUTES };
}
