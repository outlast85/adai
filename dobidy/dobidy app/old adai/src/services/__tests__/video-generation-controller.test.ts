import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  VideoGenerationController,
  getVideoController,
  resetVideoController,
} from '../video-generation-controller';
import type { GeneratedVideo } from '@/lib/types';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock EventSource
class MockEventSource {
  url: string;
  readyState: number = 0;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onopen: ((event: Event) => void) | null = null;

  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;

  constructor(url: string) {
    this.url = url;
    this.readyState = MockEventSource.CONNECTING;
    // Simulate connection opening
    setTimeout(() => {
      this.readyState = MockEventSource.OPEN;
      if (this.onopen) {
        this.onopen(new Event('open'));
      }
    }, 0);
  }

  close() {
    this.readyState = MockEventSource.CLOSED;
  }

  // Test helper methods
  simulateMessage(data: object) {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data: JSON.stringify(data) }));
    }
  }

  simulateError() {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }
}

// Track EventSource instances for testing
let eventSourceInstances: MockEventSource[] = [];

// Helper to create mock responses
function createMockResponse(data: object, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(data),
    headers: new Headers(),
  } as Response);
}

describe('video-generation-controller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    eventSourceInstances = [];

    // Set up EventSource mock
    // @ts-expect-error - Mocking global EventSource
    global.EventSource = class extends MockEventSource {
      constructor(url: string) {
        super(url);
        eventSourceInstances.push(this);
      }
    };

    // Reset singleton between tests
    resetVideoController();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    resetVideoController();
  });

  describe('generate()', () => {
    it('should POST to /api/video/generate with text-only prompt and return jobId', async () => {
      const jobId = 'job-123';
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId }));

      const controller = new VideoGenerationController();
      const result = await controller.generate('A cinematic shot of mountains');

      expect(result).toBe(jobId);
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/video/generate',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: 'A cinematic shot of mountains',
            options: {},
            images: undefined,
            negativePrompt: undefined,
            cfgScale: undefined,
          }),
        })
      );
    });

    it('should include images array in request body when provided', async () => {
      const jobId = 'job-456';
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId }));

      const controller = new VideoGenerationController();
      const images = [
        {
          base64: 'base64data1',
          mimeType: 'image/jpeg' as const,
          fileName: 'test1.jpg',
          fileSize: 1000,
          role: 'reference' as const,
        },
        {
          base64: 'base64data2',
          mimeType: 'image/png' as const,
          fileName: 'test2.png',
          fileSize: 2000,
          role: 'first_frame' as const,
        },
      ];

      await controller.generate('Product reveal', { images, aspectRatio: '9:16' });

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/video/generate',
        expect.objectContaining({
          body: JSON.stringify({
            prompt: 'Product reveal',
            options: { aspectRatio: '9:16' },
            images,
            negativePrompt: undefined,
            cfgScale: undefined,
          }),
        })
      );
    });

    it('should include negativePrompt and cfgScale when provided', async () => {
      const jobId = 'job-789';
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId }));

      const controller = new VideoGenerationController();
      await controller.generate('Ocean waves', {
        negativePrompt: 'blur, noise',
        cfgScale: 0.5,
        duration: 10,
      });

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/video/generate',
        expect.objectContaining({
          body: JSON.stringify({
            prompt: 'Ocean waves',
            options: { duration: 10 },
            images: undefined,
            negativePrompt: 'blur, noise',
            cfgScale: 0.5,
          }),
        })
      );
    });

    it('should emit error event and throw on API failure', async () => {
      mockFetch.mockResolvedValueOnce(
        createMockResponse({ error: 'Rate limit exceeded' }, false, 429)
      );

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await expect(controller.generate('Test prompt')).rejects.toThrow('Rate limit exceeded');
      expect(errorHandler).toHaveBeenCalledWith({ message: 'Rate limit exceeded' });
      expect(controller.status).toBe('failed');
    });

    it('should emit error with default message when API error has no message', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({}, false, 500));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await expect(controller.generate('Test')).rejects.toThrow(
        'Failed to start video generation'
      );
      expect(errorHandler).toHaveBeenCalledWith({
        message: 'Failed to start video generation',
      });
    });

    it('should emit status queued immediately after starting', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'job-status' }));

      const controller = new VideoGenerationController();
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      await controller.generate('Test prompt');

      expect(statusHandler).toHaveBeenCalledWith({ status: 'queued', progress: 0 });
    });

    it('should cancel existing generation before starting new one', async () => {
      mockFetch.mockResolvedValue(createMockResponse({ jobId: 'new-job' }));

      const controller = new VideoGenerationController();

      // Start first generation
      await controller.generate('First prompt');
      const firstEventSource = eventSourceInstances[0];

      // Start second generation
      await controller.generate('Second prompt');

      // First EventSource should be closed
      expect(firstEventSource.readyState).toBe(MockEventSource.CLOSED);
      expect(controller.jobId).toBe('new-job');
    });

    it('should handle fetch network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await expect(controller.generate('Test')).rejects.toThrow('Network error');
      expect(errorHandler).toHaveBeenCalledWith({ message: 'Network error' });
    });
  });

  describe('connectSSE()', () => {
    it('should receive progress events via SSE', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'sse-job' }));

      const controller = new VideoGenerationController();
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      await controller.generate('Test prompt');

      // Simulate SSE status messages
      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'status', status: 'processing', progress: 30 });

      expect(statusHandler).toHaveBeenCalledWith({ status: 'processing', progress: 30 });
      expect(controller.status).toBe('processing');
      expect(controller.progress).toBe(30);
    });

    it('should emit completed event when SSE sends completed message', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'complete-job' }));

      const controller = new VideoGenerationController();
      const completedHandler = vi.fn();
      controller.on('completed', completedHandler);

      await controller.generate('Test prompt');

      const mockVideo: GeneratedVideo = {
        videoId: 'vid-123',
        playbackUrl: 'https://example.com/video.mp4',
        hlsUrl: 'https://example.com/video.m3u8',
        thumbnailUrl: 'https://example.com/thumb.jpg',
      };

      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'completed', video: mockVideo });

      expect(completedHandler).toHaveBeenCalledWith({ video: mockVideo });
      expect(controller.status).toBe('completed');
      expect(controller.progress).toBe(100);
    });

    it('should emit error event when SSE sends error message', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'error-job' }));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test prompt');

      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'error', message: 'Generation failed' });

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Generation failed' });
      expect(controller.status).toBe('failed');
      expect(es.readyState).toBe(MockEventSource.CLOSED);
    });

    it('should fall back to polling when SSE connection fails', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'fallback-job' }))
        .mockResolvedValueOnce(
          createMockResponse({ status: 'processing', progress: 50 })
        );

      const controller = new VideoGenerationController();
      await controller.generate('Test prompt');

      // Simulate SSE error
      const es = eventSourceInstances[0];
      es.simulateError();

      // Should start polling after SSE failure
      await vi.advanceTimersByTimeAsync(0);

      expect(mockFetch).toHaveBeenCalledWith('/api/video/status/fallback-job');
    });

    it('should handle malformed SSE data gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'malformed-job' }));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test prompt');

      // Send invalid JSON
      const es = eventSourceInstances[0];
      if (es.onmessage) {
        es.onmessage(new MessageEvent('message', { data: 'not-json' }));
      }

      // Should not emit error event for parse failures (just logs)
      expect(errorHandler).not.toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should use empty message for error type without message', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'no-msg-job' }));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test prompt');

      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'error' });

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Unknown error' });
    });

    it('should connect to correct SSE URL', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'url-job' }));

      const controller = new VideoGenerationController({ baseUrl: 'http://localhost:3000' });
      await controller.generate('Test');

      expect(eventSourceInstances[0].url).toBe('http://localhost:3000/api/video/stream/url-job');
    });
  });

  describe('startPolling()', () => {
    beforeEach(() => {
      // Remove EventSource to force polling
      // @ts-expect-error - Removing global to test polling path
      delete global.EventSource;
    });

    it('should emit progress updates on status responses', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'poll-job' }))
        .mockResolvedValueOnce(
          createMockResponse({ status: 'processing', progress: 25 })
        )
        .mockResolvedValueOnce(
          createMockResponse({ status: 'processing', progress: 50 })
        );

      const controller = new VideoGenerationController({ pollInterval: 1000 });
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      await controller.generate('Test');

      // First poll happens immediately
      await vi.advanceTimersByTimeAsync(0);
      expect(statusHandler).toHaveBeenCalledWith({ status: 'processing', progress: 25 });

      // Second poll after interval
      await vi.advanceTimersByTimeAsync(1000);
      expect(statusHandler).toHaveBeenCalledWith({ status: 'processing', progress: 50 });
    });

    it('should emit completed event with video on completion status', async () => {
      const mockVideo: GeneratedVideo = {
        videoId: 'vid-complete',
        playbackUrl: 'https://example.com/done.mp4',
        hlsUrl: 'https://example.com/done.m3u8',
        thumbnailUrl: 'https://example.com/thumb.jpg',
      };

      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'complete-poll-job' }))
        .mockResolvedValueOnce(
          createMockResponse({ status: 'completed', result: mockVideo })
        );

      const controller = new VideoGenerationController();
      const completedHandler = vi.fn();
      controller.on('completed', completedHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(completedHandler).toHaveBeenCalledWith({ video: mockVideo });
      expect(controller.status).toBe('completed');
    });

    it('should emit error on failed status', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'fail-job' }))
        .mockResolvedValueOnce(
          createMockResponse({
            status: 'failed',
            errorMessage: 'Generation failed',
          })
        );

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Generation failed' });
      expect(controller.status).toBe('failed');
    });

    it('should emit error after max poll attempts', async () => {
      // Set very low max attempts for testing
      const controller = new VideoGenerationController({
        maxPollAttempts: 3,
        pollInterval: 100,
      });

      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'timeout-job' }))
        .mockResolvedValue(createMockResponse({ status: 'processing', progress: 50 }));

      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test');

      // Advance through all poll attempts
      for (let i = 0; i < 3; i++) {
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Video generation timed out' });
    });

    it('should emit error on poll API failure', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'api-fail-job' }))
        .mockResolvedValueOnce(
          createMockResponse({ error: 'Server error' }, false, 500)
        );

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Server error' });
    });

    it('should emit default error message when poll fails without error field', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'no-error-job' }))
        .mockResolvedValueOnce(createMockResponse({}, false, 500));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Failed to check status' });
    });

    it('should use default error message for failed status without errorMessage', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'no-msg-fail-job' }))
        .mockResolvedValueOnce(createMockResponse({ status: 'failed' }));

      const controller = new VideoGenerationController();
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(errorHandler).toHaveBeenCalledWith({ message: 'Video generation failed' });
    });

    it('should preserve previous progress when status response has no progress', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'preserve-job' }))
        .mockResolvedValueOnce(
          createMockResponse({ status: 'processing', progress: 60 })
        )
        .mockResolvedValueOnce(createMockResponse({ status: 'processing' })); // No progress

      const controller = new VideoGenerationController({ pollInterval: 100 });
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      await controller.generate('Test');
      await vi.advanceTimersByTimeAsync(0);

      expect(controller.progress).toBe(60);

      await vi.advanceTimersByTimeAsync(100);

      // Progress should be preserved
      expect(statusHandler).toHaveBeenLastCalledWith({ status: 'processing', progress: 60 });
    });

    it('should not start polling if already polling', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'double-poll-job' }))
        .mockResolvedValue(createMockResponse({ status: 'processing', progress: 50 }));

      const controller = new VideoGenerationController({ pollInterval: 100 });

      await controller.generate('Test');

      // First poll
      await vi.advanceTimersByTimeAsync(0);
      const fetchCallCount = mockFetch.mock.calls.length;

      // Try to trigger polling again (shouldn't add extra polls)
      await vi.advanceTimersByTimeAsync(100);

      // Should have made one more poll call, not multiple
      expect(mockFetch.mock.calls.length).toBe(fetchCallCount + 1);
    });
  });

  describe('cancel()', () => {
    it('should close EventSource and stop polling', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'cancel-job' }));

      const controller = new VideoGenerationController();
      await controller.generate('Test');

      const es = eventSourceInstances[0];
      expect(es.readyState).not.toBe(MockEventSource.CLOSED);

      controller.cancel();

      expect(es.readyState).toBe(MockEventSource.CLOSED);
      expect(controller.status).toBe('idle');
      expect(controller.jobId).toBeNull();
    });

    it('should clear poll timeout', async () => {
      // Remove EventSource to force polling
      // @ts-expect-error - Removing global to test polling path
      delete global.EventSource;

      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'cancel-poll-job' }))
        .mockResolvedValue(createMockResponse({ status: 'processing', progress: 50 }));

      const controller = new VideoGenerationController({ pollInterval: 1000 });
      await controller.generate('Test');

      // First poll happens immediately
      await vi.advanceTimersByTimeAsync(0);
      const fetchCount = mockFetch.mock.calls.length;

      // Cancel before next poll
      controller.cancel();

      // Advance time past when next poll would have happened
      await vi.advanceTimersByTimeAsync(2000);

      // No additional fetch calls should have been made
      expect(mockFetch.mock.calls.length).toBe(fetchCount);
    });

    it('should reset state to initial values', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'reset-job' }));

      const controller = new VideoGenerationController();
      await controller.generate('Test');

      // Simulate some progress
      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'status', status: 'processing', progress: 75 });

      expect(controller.status).toBe('processing');
      expect(controller.progress).toBe(75);
      expect(controller.jobId).toBe('reset-job');

      controller.cancel();

      expect(controller.status).toBe('idle');
      expect(controller.progress).toBe(0);
      expect(controller.jobId).toBeNull();
      expect(controller.isGenerating).toBe(false);
    });
  });

  describe('cleanup()', () => {
    it('should cancel and remove all listeners', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'cleanup-job' }));

      const controller = new VideoGenerationController();
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      await controller.generate('Test');
      controller.cleanup();

      expect(controller.status).toBe('idle');
      expect(controller.listenerCount('status')).toBe(0);
    });
  });

  describe('getVideoController() singleton', () => {
    it('should return the same instance on multiple calls', () => {
      const instance1 = getVideoController();
      const instance2 = getVideoController();

      expect(instance1).toBe(instance2);
    });

    it('should return new instance after reset', () => {
      const instance1 = getVideoController();
      resetVideoController();
      const instance2 = getVideoController();

      expect(instance1).not.toBe(instance2);
    });

    it('should cleanup old instance on reset', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'singleton-job' }));

      const instance = getVideoController();
      await instance.generate('Test');

      const es = eventSourceInstances[0];
      resetVideoController();

      expect(es.readyState).toBe(MockEventSource.CLOSED);
    });
  });

  describe('isGenerating property', () => {
    it('should return true for queued, processing, uploading statuses', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'generating-job' }));

      const controller = new VideoGenerationController();
      await controller.generate('Test');

      // Queued status set on generate
      expect(controller.isGenerating).toBe(true);

      const es = eventSourceInstances[0];
      es.simulateMessage({ type: 'status', status: 'processing', progress: 50 });
      expect(controller.isGenerating).toBe(true);

      es.simulateMessage({ type: 'status', status: 'uploading', progress: 90 });
      expect(controller.isGenerating).toBe(true);
    });

    it('should return false for idle, completed, failed statuses', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'not-gen-job' }));

      const controller = new VideoGenerationController();
      // Add error handler to prevent unhandled error warning
      controller.on('error', () => {});

      expect(controller.isGenerating).toBe(false); // idle

      await controller.generate('Test');
      const es = eventSourceInstances[0];

      es.simulateMessage({
        type: 'completed',
        video: {
          videoId: 'v1',
          playbackUrl: 'https://x.com/v.mp4',
          hlsUrl: 'https://x.com/v.m3u8',
          thumbnailUrl: '',
        },
      });
      expect(controller.isGenerating).toBe(false); // completed

      controller.cancel();
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'fail-job-2' }));
      await controller.generate('Test 2');
      const es2 = eventSourceInstances[1];
      es2.simulateMessage({ type: 'error', message: 'Failed' });
      expect(controller.isGenerating).toBe(false); // failed
    });
  });

  describe('config options', () => {
    it('should use custom baseUrl in requests', async () => {
      mockFetch.mockResolvedValueOnce(createMockResponse({ jobId: 'base-job' }));

      const controller = new VideoGenerationController({
        baseUrl: 'https://custom.api.com',
      });
      await controller.generate('Test');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://custom.api.com/api/video/generate',
        expect.any(Object)
      );
    });

    it('should use custom pollInterval', async () => {
      // @ts-expect-error - Removing global to test polling path
      delete global.EventSource;

      mockFetch
        .mockResolvedValueOnce(createMockResponse({ jobId: 'interval-job' }))
        .mockResolvedValue(createMockResponse({ status: 'processing', progress: 50 }));

      const controller = new VideoGenerationController({ pollInterval: 2000 });
      await controller.generate('Test');

      // First poll
      await vi.advanceTimersByTimeAsync(0);
      const callsAfterFirst = mockFetch.mock.calls.length;

      // Shouldn't poll at 1000ms
      await vi.advanceTimersByTimeAsync(1000);
      expect(mockFetch.mock.calls.length).toBe(callsAfterFirst);

      // Should poll at 2000ms
      await vi.advanceTimersByTimeAsync(1000);
      expect(mockFetch.mock.calls.length).toBe(callsAfterFirst + 1);
    });
  });

  describe('publish() deprecated method', () => {
    it('should throw error explaining method is deprecated', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const controller = new VideoGenerationController();
      await expect(controller.publish('any-job-id')).rejects.toThrow(
        'publish() method is no longer supported'
      );

      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });
  });
});
