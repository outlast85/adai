'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useWizardStore } from '@/store/wizard-store';
import { getVideoController, VideoGenerationController } from '@/services/video-generation-controller';
import type { VideoGenerationOptions, GeneratedVideo, VideoStatus } from '@/lib/types';

/**
 * Hook for managing video generation using the VideoGenerationController.
 *
 * This hook wraps the VideoGenerationController singleton and provides
 * React-friendly state management with automatic cleanup on unmount.
 *
 * @example
 * ```tsx
 * function VideoPage() {
 *   const {
 *     status,
 *     progress,
 *     result,
 *     error,
 *     isGenerating,
 *     generateVideo,
 *     cancelGeneration,
 *   } = useVideoGeneration();
 *
 *   return (
 *     <div>
 *       {isGenerating && <p>Generating... {progress}%</p>}
 *       {result && <video src={result.playbackUrl} />}
 *       {error && <p>Error: {error}</p>}
 *       <button onClick={() => generateVideo('A cinematic shot...')}>
 *         Generate
 *       </button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useVideoGeneration() {
  const {
    videoJobId,
    videoStatus,
    videoProgress,
    videoResult,
    videoError,
    startVideoGeneration,
    updateVideoStatus,
    setVideoResult,
    setVideoError,
    resetVideoState,
  } = useWizardStore();

  // Keep a ref to the controller to avoid recreating on each render
  const controllerRef = useRef<VideoGenerationController | null>(null);

  // Refs to store the latest action functions - prevents useEffect from re-running
  // when store functions change reference, avoiding duplicate event subscriptions
  const actionsRef = useRef({ updateVideoStatus, setVideoResult, setVideoError });
  actionsRef.current = { updateVideoStatus, setVideoResult, setVideoError };

  // Get or create the controller instance
  const getController = useCallback(() => {
    if (!controllerRef.current) {
      controllerRef.current = getVideoController();
    }
    return controllerRef.current;
  }, []);

  // Subscribe to controller events - only runs once on mount
  useEffect(() => {
    const controller = getController();

    // Handle status updates - use ref to access latest action
    const handleStatus = ({ status, progress }: { status: VideoStatus; progress: number }) => {
      actionsRef.current.updateVideoStatus(status, progress);
    };

    // Handle completed generation - use ref to access latest action
    const handleCompleted = ({ video }: { video: GeneratedVideo }) => {
      actionsRef.current.setVideoResult(video);
    };

    // Handle errors - use ref to access latest action
    const handleError = ({ message }: { message: string }) => {
      actionsRef.current.setVideoError(message);
    };

    // Subscribe to events
    controller.on('status', handleStatus);
    controller.on('completed', handleCompleted);
    controller.on('error', handleError);

    // Cleanup on unmount
    return () => {
      controller.off('status', handleStatus);
      controller.off('completed', handleCompleted);
      controller.off('error', handleError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Start video generation with the given prompt and options.
   */
  const generateVideo = useCallback(
    async (prompt: string, options?: VideoGenerationOptions) => {
      // Reset state
      resetVideoState();

      const controller = getController();

      try {
        // Start generation using the controller
        const jobId = await controller.generate(prompt, options);
        startVideoGeneration(jobId);
      } catch (error) {
        // Error is already emitted by controller, but we handle initial failures here
        console.error('[useVideoGeneration] Generate error:', error);
        setVideoError(error instanceof Error ? error.message : 'Generation failed');
      }
    },
    [resetVideoState, startVideoGeneration, setVideoError, getController]
  );

  /**
   * Cancel the current video generation.
   */
  const cancelGeneration = useCallback(() => {
    const controller = getController();
    controller.cancel();
    resetVideoState();
  }, [resetVideoState, getController]);

  return {
    jobId: videoJobId,
    status: videoStatus,
    progress: videoProgress,
    result: videoResult,
    error: videoError,
    isGenerating: ['queued', 'processing', 'uploading'].includes(videoStatus),
    generateVideo,
    cancelGeneration,
    resetVideoState,
  };
}
