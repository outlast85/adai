import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVideoGeneration } from '../useVideoGeneration';
import { resetVideoController, getVideoController } from '@/services/video-generation-controller';

import type { VideoStatus } from '@/lib/types';

// Mock the wizard store
const mockStore = {
  videoJobId: null as string | null,
  videoStatus: 'idle' as VideoStatus,
  videoProgress: 0,
  videoResult: null,
  videoError: null as string | null,
  startVideoGeneration: vi.fn(),
  updateVideoStatus: vi.fn(),
  setVideoResult: vi.fn(),
  setVideoError: vi.fn(),
  resetVideoState: vi.fn(),
};

vi.mock('@/store/wizard-store', () => ({
  useWizardStore: () => mockStore,
}));

// Mock fetch
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('useVideoGeneration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStore.videoJobId = null;
    mockStore.videoStatus = 'idle';
    mockStore.videoProgress = 0;
    mockStore.videoResult = null;
    mockStore.videoError = null;
  });

  afterEach(() => {
    resetVideoController();
  });

  describe('initial state', () => {
    it('should return initial values from store', () => {
      const { result } = renderHook(() => useVideoGeneration());

      expect(result.current.jobId).toBeNull();
      expect(result.current.status).toBe('idle');
      expect(result.current.progress).toBe(0);
      expect(result.current.result).toBeNull();
      expect(result.current.error).toBeNull();
      expect(result.current.isGenerating).toBe(false);
    });

    it('should provide generateVideo function', () => {
      const { result } = renderHook(() => useVideoGeneration());

      expect(typeof result.current.generateVideo).toBe('function');
    });

    it('should provide cancelGeneration function', () => {
      const { result } = renderHook(() => useVideoGeneration());

      expect(typeof result.current.cancelGeneration).toBe('function');
    });
  });

  describe('isGenerating', () => {
    it('should be true when status is queued', () => {
      mockStore.videoStatus = 'queued';
      const { result } = renderHook(() => useVideoGeneration());
      expect(result.current.isGenerating).toBe(true);
    });

    it('should be true when status is processing', () => {
      mockStore.videoStatus = 'processing';
      const { result } = renderHook(() => useVideoGeneration());
      expect(result.current.isGenerating).toBe(true);
    });

    it('should be true when status is uploading', () => {
      mockStore.videoStatus = 'uploading';
      const { result } = renderHook(() => useVideoGeneration());
      expect(result.current.isGenerating).toBe(true);
    });

    it('should be false when status is idle', () => {
      mockStore.videoStatus = 'idle';
      const { result } = renderHook(() => useVideoGeneration());
      expect(result.current.isGenerating).toBe(false);
    });

    it('should be false when status is completed', () => {
      mockStore.videoStatus = 'completed';
      const { result } = renderHook(() => useVideoGeneration());
      expect(result.current.isGenerating).toBe(false);
    });
  });

  describe('generateVideo', () => {
    it('should call resetVideoState before starting', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-123' }),
      });

      const { result } = renderHook(() => useVideoGeneration());

      await act(async () => {
        await result.current.generateVideo('Test prompt');
      });

      expect(mockStore.resetVideoState).toHaveBeenCalled();
    });

    it('should call startVideoGeneration with job ID on success', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ jobId: 'test-123' }),
      });

      const { result } = renderHook(() => useVideoGeneration());

      await act(async () => {
        await result.current.generateVideo('Test prompt');
      });

      expect(mockStore.startVideoGeneration).toHaveBeenCalledWith('test-123');
    });

    it('should call setVideoError on failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Generation failed' }),
      });

      const { result } = renderHook(() => useVideoGeneration());

      await act(async () => {
        await result.current.generateVideo('Test prompt');
      });

      expect(mockStore.setVideoError).toHaveBeenCalledWith('Generation failed');
    });
  });

  describe('cancelGeneration', () => {
    it('should call resetVideoState', () => {
      const { result } = renderHook(() => useVideoGeneration());

      act(() => {
        result.current.cancelGeneration();
      });

      expect(mockStore.resetVideoState).toHaveBeenCalled();
    });
  });

  describe('event subscriptions', () => {
    it('should subscribe to controller events on mount', () => {
      const controller = getVideoController();
      const onSpy = vi.spyOn(controller, 'on');

      renderHook(() => useVideoGeneration());

      expect(onSpy).toHaveBeenCalledWith('status', expect.any(Function));
      expect(onSpy).toHaveBeenCalledWith('completed', expect.any(Function));
      expect(onSpy).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('should unsubscribe from controller events on unmount', () => {
      const controller = getVideoController();
      const offSpy = vi.spyOn(controller, 'off');

      const { unmount } = renderHook(() => useVideoGeneration());
      unmount();

      expect(offSpy).toHaveBeenCalledWith('status', expect.any(Function));
      expect(offSpy).toHaveBeenCalledWith('completed', expect.any(Function));
      expect(offSpy).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });
});
