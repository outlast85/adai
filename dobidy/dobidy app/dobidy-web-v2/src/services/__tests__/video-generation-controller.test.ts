import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VideoGenerationController, resetVideoController } from '../video-generation-controller';

// Mock fetch
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('VideoGenerationController', () => {
  let controller: VideoGenerationController;

  beforeEach(() => {
    controller = new VideoGenerationController();
    mockFetch.mockReset();
  });

  afterEach(() => {
    controller.cleanup();
    resetVideoController();
  });

  describe('initial state', () => {
    it('should have idle status', () => {
      expect(controller.status).toBe('idle');
    });

    it('should have 0 progress', () => {
      expect(controller.progress).toBe(0);
    });

    it('should have null jobId', () => {
      expect(controller.jobId).toBeNull();
    });

    it('should not be generating', () => {
      expect(controller.isGenerating).toBe(false);
    });
  });

  describe('generate', () => {
    it('should emit queued status when starting', async () => {
      const statusHandler = vi.fn();
      controller.on('status', statusHandler);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-job-123' }),
      });

      // Don't await - just trigger the generation
      const promise = controller.generate('Test prompt');

      // Status should be emitted synchronously before fetch completes
      expect(statusHandler).toHaveBeenCalledWith({
        status: 'queued',
        progress: 0,
      });

      await promise;
    });

    it('should call the generate API with correct payload', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-job-123' }),
      });

      await controller.generate('Test prompt', {
        duration: 10,
        aspectRatio: '9:16',
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('Test prompt'),
      });
    });

    it('should return the job ID', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-job-123' }),
      });

      const jobId = await controller.generate('Test prompt');

      expect(jobId).toBe('test-job-123');
      expect(controller.jobId).toBe('test-job-123');
    });

    it('should emit error on API failure', async () => {
      const errorHandler = vi.fn();
      controller.on('error', errorHandler);

      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Rate limited' }),
      });

      await expect(controller.generate('Test prompt')).rejects.toThrow('Rate limited');

      expect(errorHandler).toHaveBeenCalledWith({
        message: 'Rate limited',
      });
    });
  });

  describe('cancel', () => {
    it('should reset state to initial', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-job-123' }),
      });

      await controller.generate('Test prompt');
      expect(controller.jobId).toBe('test-job-123');

      controller.cancel();

      expect(controller.status).toBe('idle');
      expect(controller.progress).toBe(0);
      expect(controller.jobId).toBeNull();
    });
  });

  describe('isGenerating', () => {
    it('should return true for queued status', () => {
      // Access private state for testing
      (controller as unknown as { state: { status: string } }).state.status = 'queued';
      expect(controller.isGenerating).toBe(true);
    });

    it('should return true for processing status', () => {
      (controller as unknown as { state: { status: string } }).state.status = 'processing';
      expect(controller.isGenerating).toBe(true);
    });

    it('should return true for uploading status', () => {
      (controller as unknown as { state: { status: string } }).state.status = 'uploading';
      expect(controller.isGenerating).toBe(true);
    });

    it('should return false for idle status', () => {
      (controller as unknown as { state: { status: string } }).state.status = 'idle';
      expect(controller.isGenerating).toBe(false);
    });

    it('should return false for completed status', () => {
      (controller as unknown as { state: { status: string } }).state.status = 'completed';
      expect(controller.isGenerating).toBe(false);
    });

    it('should return false for failed status', () => {
      (controller as unknown as { state: { status: string } }).state.status = 'failed';
      expect(controller.isGenerating).toBe(false);
    });
  });

  describe('event emission', () => {
    it('should emit status events', () => {
      const handler = vi.fn();
      controller.on('status', handler);

      // Trigger status update via generate
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-job' }),
      });

      controller.generate('prompt');

      expect(handler).toHaveBeenCalled();
    });

    it('should emit completed events', () => {
      const handler = vi.fn();
      controller.on('completed', handler);

      // Manually trigger the event for testing
      controller.emit('completed', { video: { videoId: 'test', playbackUrl: 'http://test.com', hlsUrl: 'http://test.com', thumbnailUrl: '' } });

      expect(handler).toHaveBeenCalledWith({
        video: expect.objectContaining({ videoId: 'test' }),
      });
    });

    it('should emit error events', () => {
      const handler = vi.fn();
      controller.on('error', handler);

      // Manually trigger the event for testing
      controller.emit('error', { message: 'Test error' });

      expect(handler).toHaveBeenCalledWith({ message: 'Test error' });
    });
  });
});
