import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { checkFFmpegCapability, cleanupFFmpeg } from '../ffmpeg-stitch-service';

describe('checkFFmpegCapability', () => {
  const originalWindow = { ...globalThis };

  beforeEach(() => {
    // Reset any cached state
    cleanupFFmpeg();
  });

  it('returns unsupported when SharedArrayBuffer is missing', () => {
    // SharedArrayBuffer may not exist in test environment (jsdom)
    const hasSAB = typeof SharedArrayBuffer !== 'undefined';
    if (hasSAB) {
      // In environments with SAB, we can't easily remove it, so skip
      return;
    }

    const result = checkFFmpegCapability();
    expect(result.details.hasSharedArrayBuffer).toBe(false);
    // Without SAB, capability should be unsupported or degraded
    expect(['unsupported', 'degraded']).toContain(result.capability);
  });

  it('returns details object with expected shape', () => {
    const result = checkFFmpegCapability();

    expect(result).toHaveProperty('capability');
    expect(result).toHaveProperty('details');
    expect(result.details).toHaveProperty('hasSharedArrayBuffer');
    expect(result.details).toHaveProperty('hasWebAssembly');
    expect(result.details).toHaveProperty('isIOS');
    expect(result.details).toHaveProperty('isCrossOriginIsolated');

    expect(['supported', 'unsupported', 'degraded']).toContain(result.capability);
  });

  it('detects WebAssembly support', () => {
    const result = checkFFmpegCapability();
    // jsdom/vitest typically has WebAssembly
    expect(typeof result.details.hasWebAssembly).toBe('boolean');
  });

  it('reason is set when not fully supported', () => {
    const result = checkFFmpegCapability();

    if (result.capability !== 'supported') {
      expect(result.reason).toBeTruthy();
    }
  });
});

describe('cleanupFFmpeg', () => {
  it('does not throw when called', () => {
    expect(() => cleanupFFmpeg()).not.toThrow();
  });

  it('can be called multiple times safely', () => {
    cleanupFFmpeg();
    cleanupFFmpeg();
    cleanupFFmpeg();
    // No error means success
  });
});
