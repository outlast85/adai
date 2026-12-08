/**
 * Model-Aware Timeout Configuration
 *
 * Provides dynamic timeouts based on operation type and model.
 * Slower models (o1-preview, gpt-5.2) get longer timeouts.
 */

/** Operations that have configurable timeouts */
export type TimeoutOperation = 'chat' | 'scenarios' | 'beats' | 'production' | 'video';

/** Base timeouts per operation (in milliseconds) */
const BASE_TIMEOUTS: Record<TimeoutOperation, { overall: number; chunk: number; apiCall: number }> = {
  chat:       { overall:  60_000, chunk: 30_000, apiCall:  60_000 },
  scenarios:  { overall: 120_000, chunk: 30_000, apiCall:  90_000 },
  beats:      { overall: 120_000, chunk: 30_000, apiCall:  90_000 },
  production: { overall: 120_000, chunk: 30_000, apiCall: 120_000 },
  video:      { overall: 600_000, chunk: 30_000, apiCall: 600_000 },
};

/** Model speed multipliers — higher = slower model = longer timeout */
const MODEL_MULTIPLIERS: Record<string, number> = {
  'gpt-4o-mini':  1.0,
  'gpt-4o':       1.2,
  'gpt-4-turbo':  1.5,
  'gpt-4':        1.5,
  'gpt-3.5-turbo': 0.8,
  'o1-preview':   3.0,
  'o1-mini':      2.0,
  'gpt-5.2':      1.5,
};

/** Resolved timeout values */
export interface TimeoutValues {
  /** Overall timeout for the entire operation */
  overall: number;
  /** Per-chunk timeout for streaming responses */
  chunk: number;
  /** Timeout for individual API calls (e.g. OpenAI) */
  apiCall: number;
}

/**
 * Get timeouts for an operation, optionally adjusted for model speed.
 *
 * @param operation - The operation type
 * @param model - Optional model name for speed-adjusted timeouts
 */
export function getTimeouts(operation: TimeoutOperation, model?: string): TimeoutValues {
  const base = BASE_TIMEOUTS[operation];
  const multiplier = model ? (MODEL_MULTIPLIERS[model] ?? 1.0) : 1.0;

  return {
    overall: Math.round(base.overall * multiplier),
    chunk:   Math.round(base.chunk * multiplier),
    apiCall: Math.round(base.apiCall * multiplier),
  };
}
