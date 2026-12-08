import { describe, it, expect } from 'vitest';
import { getTimeouts } from '../timeout-config';

describe('getTimeouts', () => {
  it('returns base timeouts when no model is specified', () => {
    const t = getTimeouts('chat');
    expect(t.overall).toBe(60_000);
    expect(t.chunk).toBe(30_000);
    expect(t.apiCall).toBe(60_000);
  });

  it('returns base timeouts for scenarios', () => {
    const t = getTimeouts('scenarios');
    expect(t.overall).toBe(120_000);
    expect(t.apiCall).toBe(90_000);
  });

  it('applies multiplier for gpt-4o', () => {
    const t = getTimeouts('scenarios', 'gpt-4o');
    expect(t.overall).toBe(144_000); // 120000 * 1.2
    expect(t.apiCall).toBe(108_000); // 90000 * 1.2
  });

  it('applies large multiplier for o1-preview', () => {
    const t = getTimeouts('chat', 'o1-preview');
    expect(t.overall).toBe(180_000); // 60000 * 3.0
  });

  it('defaults to 1.0x for unknown models', () => {
    const t = getTimeouts('beats', 'unknown-model');
    expect(t.overall).toBe(120_000);
    expect(t.apiCall).toBe(90_000);
  });

  it('applies multiplier for gpt-5.2', () => {
    const t = getTimeouts('production', 'gpt-5.2');
    expect(t.overall).toBe(180_000); // 120000 * 1.5
  });

  it('video has long base timeouts', () => {
    const t = getTimeouts('video');
    expect(t.overall).toBe(600_000);
  });

  it('gpt-4o-mini uses 1.0x multiplier', () => {
    const base = getTimeouts('chat');
    const mini = getTimeouts('chat', 'gpt-4o-mini');
    expect(base).toEqual(mini);
  });
});
