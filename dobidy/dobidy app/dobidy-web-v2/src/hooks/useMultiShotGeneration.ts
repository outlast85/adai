'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useWizardStore } from '@/store/wizard-store';
import {
  getMultiShotController,
  MultiShotVideoController,
  type MultiShotGenerateInput,
} from '@/services/multishot-video-controller';
import {
  checkFFmpegCapability,
  cleanupFFmpeg,
  preloadFFmpeg,
  type FFmpegCapabilityResult,
} from '@/lib/ffmpeg/ffmpeg-stitch-service';
import type {
  MultiShotStage,
  ShotStatus,
  MultiShotConfig,
  Beat,
  CreativeBrief,
  Scenario,
} from '@/lib/types';

/**
 * State returned by the hook
 */
interface MultiShotState {
  stage: MultiShotStage;
  shots: ShotStatus[];
  progress: number;
  message: string;
  error: string | null;
  finalVideoUrl: string | null;
  isGenerating: boolean;
  /** Shared seed used for visual consistency */
  seed: number | null;
  /** Whether some shots failed but generation continued */
  hasPartialFailure: boolean;
  /** FFmpeg capability result */
  ffmpegCapability: FFmpegCapabilityResult | null;
}

/**
 * Actions returned by the hook
 */
interface MultiShotActions {
  generate: (
    beats: Beat[],
    creativeBrief: CreativeBrief,
    selectedStyle: 'cinematic' | 'lifestyle' | 'commercial',
    config?: Partial<MultiShotConfig>,
    selectedScenario?: Scenario
  ) => Promise<void>;
  cancel: () => void;
  reset: () => void;
  retryFailed: () => Promise<void>;
}

const initialState: MultiShotState = {
  stage: 'idle',
  shots: [],
  progress: 0,
  message: '',
  error: null,
  finalVideoUrl: null,
  isGenerating: false,
  seed: null,
  hasPartialFailure: false,
  ffmpegCapability: null,
};

/**
 * Hook for managing multi-shot video generation
 */
export function useMultiShotGeneration(): MultiShotState & MultiShotActions {
  const [state, setState] = useState<MultiShotState>(initialState);

  // Get wizard store state for multiShotConfig
  const { multiShotConfig, setMultiShotVideoUrl, setMultiShotError } = useWizardStore();

  // Keep a ref to the controller
  const controllerRef = useRef<MultiShotVideoController | null>(null);

  // Check FFmpeg support on mount
  useEffect(() => {
    const capabilityResult = checkFFmpegCapability();
    setState((prev) => ({ ...prev, ffmpegCapability: capabilityResult }));

    if (capabilityResult.capability !== 'unsupported') {
      // Preload FFmpeg for faster stitching later
      preloadFFmpeg().catch(console.error);
    }

    // Cleanup FFmpeg on unmount
    return () => {
      cleanupFFmpeg();
    };
  }, []);

  // Beforeunload warning when generating
  useEffect(() => {
    if (!state.isGenerating) return;

    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };

    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [state.isGenerating]);

  // Get or create controller
  const getController = useCallback(() => {
    if (!controllerRef.current) {
      controllerRef.current = getMultiShotController();
    }
    return controllerRef.current;
  }, []);

  // Subscribe to controller events
  useEffect(() => {
    const controller = getController();

    const handleStageChange = ({ stage, progress }: { stage: MultiShotStage; progress: number }) => {
      setState((prev) => ({
        ...prev,
        stage,
        progress,
        isGenerating: !['idle', 'completed', 'failed'].includes(stage),
        hasPartialFailure: controller.hasPartialFailure,
      }));
    };

    const handleShotProgress = ({ shotNumber, status }: { shotNumber: number; status: Partial<ShotStatus> }) => {
      setState((prev) => ({
        ...prev,
        shots: prev.shots.map((shot) =>
          shot.shotNumber === shotNumber ? { ...shot, ...status } : shot
        ),
      }));
    };

    const handleProgress = ({ progress, message }: { progress: number; message: string }) => {
      setState((prev) => ({
        ...prev,
        progress,
        message,
      }));
    };

    const handleCompleted = ({ videoUrl }: { videoUrl: string }) => {
      setState((prev) => ({
        ...prev,
        stage: 'completed',
        progress: 100,
        finalVideoUrl: videoUrl,
        isGenerating: false,
        message: 'Video complete!',
        hasPartialFailure: controller.hasPartialFailure,
      }));
      setMultiShotVideoUrl(videoUrl);
    };

    const handleError = ({ message }: { message: string }) => {
      setState((prev) => ({
        ...prev,
        stage: 'failed',
        error: message,
        isGenerating: false,
        hasPartialFailure: controller.hasPartialFailure,
      }));
      setMultiShotError(message);
    };

    const handleSeedSet = ({ seed }: { seed: number }) => {
      setState((prev) => ({
        ...prev,
        seed,
      }));
    };

    controller.on('stageChange', handleStageChange);
    controller.on('shotProgress', handleShotProgress);
    controller.on('progress', handleProgress);
    controller.on('seedSet', handleSeedSet);
    controller.on('completed', handleCompleted);
    controller.on('error', handleError);

    return () => {
      controller.off('stageChange', handleStageChange);
      controller.off('shotProgress', handleShotProgress);
      controller.off('progress', handleProgress);
      controller.off('seedSet', handleSeedSet);
      controller.off('completed', handleCompleted);
      controller.off('error', handleError);
    };
  }, [getController, setMultiShotVideoUrl, setMultiShotError]);

  /**
   * Start multi-shot video generation
   */
  const generate = useCallback(
    async (
      beats: Beat[],
      creativeBrief: CreativeBrief,
      selectedStyle: 'cinematic' | 'lifestyle' | 'commercial',
      config?: Partial<MultiShotConfig>,
      selectedScenario?: Scenario
    ) => {
      const cap = checkFFmpegCapability();
      if (cap.capability === 'unsupported') {
        setState((prev) => ({
          ...prev,
          error: 'FFmpeg WebAssembly is not supported in this browser. Please use Chrome or Firefox.',
          stage: 'failed',
        }));
        return;
      }

      // Initialize shots
      const shotCount = Math.min(beats.length, config?.shotCount || 3);
      const initialShots: ShotStatus[] = beats.slice(0, shotCount).map((beat, index) => ({
        shotNumber: index + 1,
        beatNumber: beat.beatNumber,
        imageStatus: 'pending',
        videoStatus: 'pending',
        videoProgress: 0,
      }));

      setState({
        stage: 'generating_images',
        shots: initialShots,
        progress: 0,
        message: 'Starting multi-shot generation...',
        error: null,
        finalVideoUrl: null,
        isGenerating: true,
        seed: config?.seed ?? null,
        hasPartialFailure: false,
        ffmpegCapability: cap,
      });

      const controller = getController();

      const mergedConfig: MultiShotConfig = {
        enabled: true,
        shotCount: config?.shotCount || 3,
        shotDuration: config?.shotDuration || 3,
        shotDurations: config?.shotDurations,
        transitionType: config?.transitionType || 'fade',
        transitionDuration: config?.transitionDuration ?? 0.5,
        aspectRatio: config?.aspectRatio || '9:16',
        seed: config?.seed,
        audioConfig: config?.audioConfig,
      };

      await controller.generate({
        beats,
        creativeBrief,
        selectedScenario,
        selectedStyle,
        config: mergedConfig,
        audioConfig: config?.audioConfig,
      });
    },
    [getController]
  );

  /**
   * Retry failed shots
   */
  const retryFailed = useCallback(async () => {
    const controller = getController();
    setState((prev) => ({
      ...prev,
      error: null,
      isGenerating: true,
      stage: 'generating_images',
    }));
    await controller.retryFailed();
  }, [getController]);

  /**
   * Revoke blob URLs to prevent memory leaks
   */
  const revokeBlobUrls = useCallback(() => {
    setState((prev) => {
      if (prev.finalVideoUrl && prev.finalVideoUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.finalVideoUrl);
      }
      return prev;
    });
  }, []);

  /**
   * Cancel the current generation
   */
  const cancel = useCallback(() => {
    revokeBlobUrls();
    const controller = getController();
    controller.cancel();
    setState(initialState);
  }, [getController, revokeBlobUrls]);

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    revokeBlobUrls();
    setState(initialState);
  }, [revokeBlobUrls]);

  // Clean up blob URLs when component unmounts
  useEffect(() => {
    return () => {
      revokeBlobUrls();
    };
  }, [revokeBlobUrls]);

  return {
    ...state,
    generate,
    cancel,
    reset,
    retryFailed,
  };
}

export default useMultiShotGeneration;
