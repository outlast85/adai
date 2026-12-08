/**
 * Video Generation Controller
 *
 * Manages the video generation flow including:
 * - Starting video generation via Kling AI
 * - Monitoring progress via SSE (with polling fallback)
 * - Returning video URLs directly from Kling
 *
 * Extends EventEmitter to notify consumers of status changes.
 */

import { EventEmitter } from 'events';
import type { VideoStatus, GeneratedVideo, VideoGenerationOptions } from '@/lib/types';

/**
 * Events emitted by the controller:
 * - 'status': { status: VideoStatus, progress: number } - Progress updates
 * - 'completed': { video: GeneratedVideo } - Generation complete
 * - 'error': { message: string } - Error occurred
 */
export interface VideoControllerEvents {
  status: { status: VideoStatus; progress: number };
  completed: { video: GeneratedVideo };
  error: { message: string };
}

/**
 * Configuration options for the controller
 */
interface ControllerConfig {
  /** Polling interval in milliseconds (default: 5000) */
  pollInterval?: number;
  /** Maximum polling attempts before timeout (default: 120) */
  maxPollAttempts?: number;
  /** Base URL for API calls (default: empty string for relative URLs) */
  baseUrl?: string;
}

/**
 * Internal state for tracking generation
 */
interface GenerationState {
  jobId: string | null;
  status: VideoStatus;
  progress: number;
  eventSource: EventSource | null;
  pollTimeout: NodeJS.Timeout | null;
  isPolling: boolean;
  pollAttempts: number;
}

const DEFAULT_POLL_INTERVAL = 5000;
const DEFAULT_MAX_POLL_ATTEMPTS = 120; // 10 minutes at 5s intervals

/**
 * VideoGenerationController manages the entire video generation lifecycle.
 *
 * Usage:
 * ```typescript
 * const controller = new VideoGenerationController();
 *
 * controller.on('status', ({ status, progress }) => {
 *   console.log(`Status: ${status}, Progress: ${progress}%`);
 * });
 *
 * controller.on('completed', ({ video }) => {
 *   console.log('Video ready:', video.playbackUrl);
 * });
 *
 * controller.on('error', ({ message }) => {
 *   console.error('Error:', message);
 * });
 *
 * const jobId = await controller.generate('A cinematic shot of...', { aspectRatio: '9:16' });
 * ```
 */
export class VideoGenerationController extends EventEmitter {
  private state: GenerationState;
  private config: Required<ControllerConfig>;
  /** Incremented on each generate/cancel to invalidate stale poll callbacks */
  private generationId = 0;

  constructor(config: ControllerConfig = {}) {
    super();
    this.config = {
      pollInterval: config.pollInterval ?? DEFAULT_POLL_INTERVAL,
      maxPollAttempts: config.maxPollAttempts ?? DEFAULT_MAX_POLL_ATTEMPTS,
      baseUrl: config.baseUrl ?? '',
    };
    this.state = this.getInitialState();
  }

  /**
   * Get the initial state object
   */
  private getInitialState(): GenerationState {
    return {
      jobId: null,
      status: 'idle',
      progress: 0,
      eventSource: null,
      pollTimeout: null,
      isPolling: false,
      pollAttempts: 0,
    };
  }

  /**
   * Get the current job ID
   */
  get jobId(): string | null {
    return this.state.jobId;
  }

  /**
   * Get the current status
   */
  get status(): VideoStatus {
    return this.state.status;
  }

  /**
   * Get the current progress
   */
  get progress(): number {
    return this.state.progress;
  }

  /**
   * Check if generation is in progress
   */
  get isGenerating(): boolean {
    return ['queued', 'processing', 'uploading'].includes(this.state.status);
  }

  /**
   * Start video generation
   *
   * @param prompt - The video generation prompt
   * @param options - Optional generation options (aspectRatio, duration, images, etc.)
   * @returns The job ID for tracking
   * @throws Error if generation request fails
   */
  async generate(prompt: string, options?: VideoGenerationOptions): Promise<string> {
    // Cancel any existing generation
    this.cancel();

    // Reset state
    this.state = this.getInitialState();
    this.updateStatus('queued', 0);

    try {
      // Extract images and other parameters from options for the API request body
      const { images, negativePrompt, cfgScale, cameraControl, ...restOptions } = options || {};

      // Start generation via API
      const response = await fetch(`${this.config.baseUrl}/api/video/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          options: {
            ...restOptions,
            negativePrompt,
            cfgScale,
            cameraControl,
            images,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Include validation details if present
        let errorMessage = (typeof data.error === 'object' ? data.error.message : data.error) || 'Failed to start video generation';
        const details = typeof data.error === 'object' ? data.error.details : data.details;
        if (details && Array.isArray(details)) {
          errorMessage += ': ' + details.join(', ');
        }
        throw new Error(errorMessage);
      }

      this.state.jobId = data.jobId;

      // Connect to SSE stream for real-time updates
      this.connectSSE(data.jobId);

      return data.jobId;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start generation';
      this.emitError(message);
      throw error;
    }
  }

  /**
   * Connect to SSE stream for real-time status updates
   */
  private connectSSE(jobId: string): void {
    // Check if EventSource is available (browser environment)
    if (typeof EventSource === 'undefined') {
      // Fall back to polling in Node.js environment
      this.startPolling(jobId);
      return;
    }

    const url = `${this.config.baseUrl}/api/video/stream/${jobId}`;
    const eventSource = new EventSource(url);
    this.state.eventSource = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        switch (payload.type) {
          case 'status':
            this.updateStatus(payload.status, payload.progress ?? this.state.progress);
            break;

          case 'completed':
            this.handleCompleted(payload.video as GeneratedVideo);
            eventSource.close();
            this.state.eventSource = null;
            break;

          case 'error':
            this.emitError(payload.message || 'Unknown error');
            eventSource.close();
            this.state.eventSource = null;
            break;
        }
      } catch (err) {
        console.error('[VideoGenerationController] SSE parse error:', err);
      }
    };

    eventSource.onerror = () => {
      // CRITICAL: Clear the EventSource reference FIRST to prevent race conditions
      // This ensures no other code can see or interact with the failing EventSource
      const wasEventSource = this.state.eventSource;
      this.state.eventSource = null;

      // Close the failed connection (safe even if already closed)
      eventSource.close();

      // Fall back to polling if:
      // 1. We had an active EventSource (this is the source of the error)
      // 2. Not already polling
      if (wasEventSource && !this.state.isPolling) {
        console.log('[VideoGenerationController] SSE failed, falling back to polling');
        this.startPolling(jobId);
      }
    };
  }

  /**
   * Start polling for status updates (fallback when SSE is unavailable)
   */
  private startPolling(jobId: string): void {
    if (this.state.isPolling) return;

    this.state.isPolling = true;
    this.state.pollAttempts = 0;
    this.poll(jobId, this.generationId);
  }

  /**
   * Single poll iteration
   */
  private async poll(jobId: string, genId: number): Promise<void> {
    // Bail out if this poll belongs to a stale generation
    if (genId !== this.generationId) return;

    // Check if we've exceeded max attempts
    if (this.state.pollAttempts >= this.config.maxPollAttempts) {
      this.stopPolling();
      this.emitError('Video generation timed out');
      return;
    }

    // Check if polling was cancelled
    if (!this.state.isPolling) {
      return;
    }

    this.state.pollAttempts++;

    try {
      const response = await fetch(`${this.config.baseUrl}/api/video/status/${jobId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error((typeof data.error === 'object' ? data.error.message : data.error) || 'Failed to check status');
      }

      // Bail out if cancelled while fetch was in-flight
      if (genId !== this.generationId) return;

      // Update status
      this.updateStatus(data.status, data.progress ?? this.state.progress);

      // Check for completion
      if (data.status === 'completed' && data.result) {
        this.stopPolling();
        this.handleCompleted(data.result);
        return;
      }

      // Check for failure
      if (data.status === 'failed') {
        this.stopPolling();
        this.emitError(data.errorMessage || 'Video generation failed');
        return;
      }

      // Schedule next poll (capture genId so stale callbacks bail out)
      this.state.pollTimeout = setTimeout(() => this.poll(jobId, genId), this.config.pollInterval);
    } catch (error) {
      if (genId !== this.generationId) return;
      this.stopPolling();
      const message = error instanceof Error ? error.message : 'Status check failed';
      this.emitError(message);
    }
  }

  /**
   * Stop polling
   */
  private stopPolling(): void {
    this.state.isPolling = false;
    if (this.state.pollTimeout) {
      clearTimeout(this.state.pollTimeout);
      this.state.pollTimeout = null;
    }
  }

  /**
   * Cancel the current generation
   */
  cancel(): void {
    // Invalidate any in-flight or scheduled poll callbacks
    this.generationId++;

    // Close SSE connection
    if (this.state.eventSource) {
      this.state.eventSource.close();
      this.state.eventSource = null;
    }

    // Stop polling
    this.stopPolling();

    // Reset state
    this.state = this.getInitialState();
  }

  /**
   * Clean up resources (alias for cancel)
   */
  cleanup(): void {
    this.cancel();
    this.removeAllListeners();
  }

  /**
   * Update status and emit event
   */
  private updateStatus(status: VideoStatus, progress: number): void {
    this.state.status = status;
    this.state.progress = progress;
    this.emit('status', { status, progress });
  }

  /**
   * Handle completed generation
   */
  private handleCompleted(video: GeneratedVideo): void {
    this.state.status = 'completed';
    this.state.progress = 100;
    this.emit('completed', { video });
  }

  /**
   * Emit error and update status
   */
  private emitError(message: string): void {
    this.state.status = 'failed';
    this.emit('error', { message });
  }
}

// HMR-safe singleton using globalThis to survive Hot Module Replacement
const VIDEO_CTRL_KEY = '__dobidy_video_controller__';
declare global {
  // eslint-disable-next-line no-var
  var __dobidy_video_controller__: VideoGenerationController | undefined;
}

/**
 * Get the singleton controller instance
 */
export function getVideoController(): VideoGenerationController {
  if (!globalThis[VIDEO_CTRL_KEY]) {
    globalThis[VIDEO_CTRL_KEY] = new VideoGenerationController();
  }
  return globalThis[VIDEO_CTRL_KEY]!;
}

/**
 * Reset the singleton instance (for testing)
 */
export function resetVideoController(): void {
  if (globalThis[VIDEO_CTRL_KEY]) {
    globalThis[VIDEO_CTRL_KEY]!.cleanup();
    globalThis[VIDEO_CTRL_KEY] = undefined;
  }
}
