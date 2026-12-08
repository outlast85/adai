/**
 * Multi-Shot Video Generation Controller
 *
 * Orchestrates the multi-shot video generation pipeline:
 * 1. Generate Flux images for each beat (using fal.ai)
 * 2. Generate Carmen prompts for each shot
 * 3. Generate Kling videos in parallel
 * 4. Stitch videos with FFmpeg crossfade transitions
 *
 * Emits events for progress tracking across all stages.
 */

import { EventEmitter } from 'events';
import { mapWithConcurrency, mapWithConcurrencySettled } from '@/lib/utils/concurrency';
import type {
  MultiShotStage,
  MultiShotConfig,
  ShotStatus,
  Beat,
  CreativeBrief,
  AudioMixConfig,
  Scenario,
} from '@/lib/types';
import { stitchVideosWithAudio } from '@/lib/ffmpeg/ffmpeg-stitch-service';

/**
 * Events emitted by the multi-shot controller
 */
export interface MultiShotControllerEvents {
  /** Stage changed (generating_images, generating_videos, stitching, etc.) */
  stageChange: { stage: MultiShotStage; progress: number };
  /** Individual shot progress update */
  shotProgress: { shotNumber: number; status: Partial<ShotStatus> };
  /** Overall progress update (0-100) */
  progress: { progress: number; message: string };
  /** Seed set for visual consistency */
  seedSet: { seed: number };
  /** Generation completed successfully */
  completed: { videoUrl: string; duration: number };
  /** Error occurred */
  error: { message: string; shotNumber?: number; stage: MultiShotStage };
}

/**
 * Input for multi-shot generation
 */
export interface MultiShotGenerateInput {
  /** Dani beats to generate shots from */
  beats: Beat[];
  /** Creative brief for context */
  creativeBrief: CreativeBrief;
  /** Selected scenario (for spoken line TTS) */
  selectedScenario?: Scenario;
  /** Selected visual style from Beat 1 */
  selectedStyle: 'cinematic' | 'lifestyle' | 'commercial';
  /** Multi-shot configuration */
  config: MultiShotConfig;
  /** Audio configuration for export (optional) */
  audioConfig?: AudioMixConfig;
  /** Base seed for visual consistency (optional) */
  seed?: number;
}

/**
 * State for tracking multi-shot generation
 */
interface MultiShotState {
  stage: MultiShotStage;
  shots: ShotStatus[];
  config: MultiShotConfig;
  audioConfig: AudioMixConfig | null;
  progress: number;
  // Intermediate URLs
  stitchedVideoUrl: string | null;  // Video without audio
  ttsAudioUrl: string | null;       // TTS narration audio
  musicAudioUrl: string | null;     // Background music audio
  // Final output
  finalVideoUrl: string | null;     // Video with audio (export)
  error: string | null;
  // Text for TTS
  spokenLine: string | null;
  // Visual consistency
  seed: number | null;              // Shared seed for image generation
  // Partial failure tracking
  hasPartialFailure: boolean;
  // Store original input for retries
  _input: MultiShotGenerateInput | null;
}

const DEFAULT_CONFIG: MultiShotConfig = {
  enabled: true,
  shotCount: 3,
  shotDuration: 3,
  transitionType: 'fade',
  transitionDuration: 0.5,
  aspectRatio: '9:16',
};

/**
 * Multi-Shot Video Generation Controller
 *
 * Usage:
 * ```typescript
 * const controller = new MultiShotVideoController();
 *
 * controller.on('progress', ({ progress, message }) => {
 *   console.log(`${progress}% - ${message}`);
 * });
 *
 * controller.on('completed', ({ videoUrl }) => {
 *   console.log('Video ready:', videoUrl);
 * });
 *
 * await controller.generate({
 *   beats: daniBeats,
 *   creativeBrief: brief,
 *   selectedStyle: 'cinematic',
 *   config: { enabled: true, shotCount: 3 },
 * });
 * ```
 */
export class MultiShotVideoController extends EventEmitter {
  private state: MultiShotState;
  private abortController: AbortController | null = null;

  constructor() {
    super();
    this.state = this.getInitialState();
  }

  /**
   * Get initial state
   */
  private getInitialState(): MultiShotState {
    return {
      stage: 'idle',
      shots: [],
      config: DEFAULT_CONFIG,
      audioConfig: null,
      progress: 0,
      stitchedVideoUrl: null,
      ttsAudioUrl: null,
      musicAudioUrl: null,
      finalVideoUrl: null,
      error: null,
      spokenLine: null,
      seed: null,
      hasPartialFailure: false,
      _input: null,
    };
  }

  /**
   * Get current stage
   */
  get stage(): MultiShotStage {
    return this.state.stage;
  }

  /**
   * Get current progress
   */
  get progress(): number {
    return this.state.progress;
  }

  /**
   * Get current shots
   */
  get shots(): ShotStatus[] {
    return this.state.shots;
  }

  /**
   * Check if generation is in progress
   */
  get isGenerating(): boolean {
    return !['idle', 'completed', 'failed'].includes(this.state.stage);
  }

  /**
   * Check if there was a partial failure
   */
  get hasPartialFailure(): boolean {
    return this.state.hasPartialFailure;
  }

  /**
   * Start multi-shot video generation
   */
  async generate(input: MultiShotGenerateInput): Promise<void> {
    const { beats, creativeBrief, selectedScenario, selectedStyle, config, audioConfig, seed } = input;

    // Reset state
    this.state = this.getInitialState();
    this.state.config = { ...DEFAULT_CONFIG, ...config };
    this.state.audioConfig = audioConfig || null;
    this.state.spokenLine = selectedScenario?.spokenLine || null;
    this.state._input = input;
    this.abortController = new AbortController();

    // Generate a shared seed for visual consistency if not provided
    const sharedSeed = seed ?? config.seed ?? Math.floor(Math.random() * 2147483647);
    this.state.seed = sharedSeed;
    this.emit('seedSet', { seed: sharedSeed });
    console.log(`[MultiShot] Using seed ${sharedSeed} for visual consistency`);

    // Determine shot count (3 or 4 based on beats)
    const shotCount = Math.min(beats.length, config.shotCount || 3);

    // Initialize shot statuses
    this.state.shots = beats.slice(0, shotCount).map((beat, index) => ({
      shotNumber: index + 1,
      beatNumber: beat.beatNumber,
      imageStatus: 'pending' as const,
      videoStatus: 'pending' as const,
      videoProgress: 0,
    }));

    // Check if audio is enabled
    const hasAudio = audioConfig && (audioConfig.ttsEnabled || audioConfig.musicEnabled);

    try {
      // Stage 1: Generate images (0-25%)
      await this.generateImages(beats.slice(0, shotCount), selectedStyle, sharedSeed);
      if (this.abortController?.signal.aborted) return;

      // Stage 2: Generate Carmen prompts (25-30%)
      await this.generatePrompts(creativeBrief, selectedStyle);
      if (this.abortController?.signal.aborted) return;

      // Stage 3: Generate videos in parallel (30-70%)
      await this.generateVideos();
      if (this.abortController?.signal.aborted) return;

      // Stage 4: Generate audio (70-80%) - only if audio is enabled
      if (hasAudio) {
        await this.generateAudio();
        if (this.abortController?.signal.aborted) return;
      }

      // Stage 5: Stitch videos with audio (80-100%)
      await this.stitchVideos();

      // Complete
      this.updateStage('completed', 100);
      this.emit('completed', {
        videoUrl: this.state.finalVideoUrl!,
        duration: this.calculateFinalDuration(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.state.error = message;
      this.updateStage('failed', this.state.progress);
      this.emit('error', { message, stage: this.state.stage });
    }
  }

  /**
   * Stage 1: Generate Flux images for each beat (0-25%)
   * Uses concurrency-limited parallel requests with partial failure tolerance.
   */
  private async generateImages(
    beats: Beat[],
    style: string,
    seed?: number
  ): Promise<void> {
    this.updateStage('generating_images', 2);
    this.emitProgress(2, 'Generating images for each shot...');

    const progressPerImage = 23 / beats.length;

    const results = await mapWithConcurrencySettled(
      beats,
      async (beat, i) => {
        const shotNumber = i + 1;
        this.updateShot(shotNumber, { imageStatus: 'generating' });

        const response = await fetch('/api/multishot/images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: beat.imagePrompt,
            style,
            seed,
            shotNumber,
            aspectRatio: this.state.config.aspectRatio,
            provider: this.state.config.imageProvider,
            model: this.state.config.imageModel,
          }),
          signal: this.abortController?.signal,
        });

        if (!response.ok) {
          throw new Error(`Image generation failed for shot ${shotNumber}`);
        }

        const data = await response.json();

        this.updateShot(shotNumber, {
          imageStatus: 'completed',
          imageUrl: data.imageUrl,
        });

        const progress = 2 + progressPerImage * (i + 1);
        this.emitProgress(progress, `Generated image ${i + 1}/${beats.length}`);

        return data;
      },
      2
    );

    // Check for failures
    const failures = results.filter((r) => r.status === 'rejected');
    if (failures.length > 0) {
      // Mark failed shots
      results.forEach((r, i) => {
        if (r.status === 'rejected') {
          const reason = r.reason instanceof Error ? r.reason.message : 'Unknown error';
          this.updateShot(i + 1, { imageStatus: 'failed', imageError: reason });
        }
      });

      // If all failed, throw
      if (failures.length === beats.length) {
        throw new Error('All image generations failed');
      }

      // Partial failure — continue with what we have
      this.state.hasPartialFailure = true;
    }
  }

  /**
   * Stage 2: Generate Carmen prompts for each shot (25-30%)
   */
  private async generatePrompts(
    creativeBrief: CreativeBrief,
    style: string
  ): Promise<void> {
    this.emitProgress(25, 'Generating video prompts...');

    try {
      const response = await fetch('/api/multishot/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shots: this.state.shots.map((shot) => ({
            shotNumber: shot.shotNumber,
            imageUrl: shot.imageUrl,
          })),
          creativeBrief,
          style,
        }),
        signal: this.abortController?.signal,
      });

      if (!response.ok) {
        throw new Error('Failed to generate video prompts');
      }

      const data = await response.json();

      // Update shots with prompts
      for (const promptData of data.shots) {
        this.updateShot(promptData.shotNumber, {
          prompt: promptData.prompt,
        });
      }

      this.emitProgress(30, 'Video prompts generated');
    } catch (error) {
      throw new Error(`Prompt generation failed: ${error}`);
    }
  }

  /**
   * Stage 3: Generate Kling videos with concurrency limit (30-70%)
   * Uses settled variant — continues to stitching if 2+ videos succeed.
   */
  private async generateVideos(): Promise<void> {
    this.updateStage('generating_videos', 30);
    this.emitProgress(30, 'Generating video clips...');

    // Only generate videos for shots that have images and prompts
    const eligibleShots = this.state.shots.filter(
      (s) => s.imageStatus === 'completed' && s.prompt
    );

    const results = await mapWithConcurrencySettled(
      eligibleShots,
      async (shot) => this.generateSingleVideo(shot),
      2
    );

    // Count successes
    const succeeded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    if (failed > 0) {
      this.state.hasPartialFailure = true;
    }

    // Need at least 2 videos for stitching
    if (succeeded < 2) {
      throw new Error(
        `Only ${succeeded} video(s) succeeded — need at least 2 for stitching`
      );
    }

    this.emitProgress(70, `${succeeded} of ${eligibleShots.length} video clips generated`);
  }

  /**
   * Generate a single video for a shot
   */
  private async generateSingleVideo(shot: ShotStatus): Promise<void> {
    this.updateShot(shot.shotNumber, { videoStatus: 'generating' });

    try {
      // Start video generation
      const startResponse = await fetch('/api/multishot/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shotNumber: shot.shotNumber,
          prompt: shot.prompt,
          imageUrl: shot.imageUrl,
          duration: this.state.config.shotDuration,
          aspectRatio: this.state.config.aspectRatio,
        }),
        signal: this.abortController?.signal,
      });

      if (!startResponse.ok) {
        throw new Error(`Video generation failed for shot ${shot.shotNumber}`);
      }

      const { jobId } = await startResponse.json();
      this.updateShot(shot.shotNumber, { videoJobId: jobId });

      // Poll for completion
      await this.pollVideoStatus(shot.shotNumber, jobId);
    } catch (error) {
      this.updateShot(shot.shotNumber, {
        videoStatus: 'failed',
        videoError: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Poll for video generation status
   */
  private async pollVideoStatus(shotNumber: number, jobId: string): Promise<void> {
    const maxAttempts = 120; // 10 minutes at 5s intervals
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (this.abortController?.signal.aborted) {
        throw new Error('Generation cancelled');
      }

      const response = await fetch(`/api/multishot/status/${jobId}?shot=${shotNumber}`);
      const data = await response.json();

      this.updateShot(shotNumber, { videoProgress: data.progress || 0 });

      // Calculate overall progress (30-70% range for videos)
      this.calculateOverallProgress();

      if (data.status === 'completed') {
        this.updateShot(shotNumber, {
          videoStatus: 'completed',
          videoUrl: data.videoUrl,
          videoProgress: 100,
        });
        return;
      }

      if (data.status === 'failed') {
        throw new Error((typeof data.error === 'object' ? data.error.message : data.error) || 'Video generation failed');
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error('Video generation timed out');
  }

  /**
   * Stage 4: Generate audio (TTS and music) (70-80%)
   */
  private async generateAudio(): Promise<void> {
    this.updateStage('generating_audio', 70);
    this.emitProgress(70, 'Generating audio...');

    const audioConfig = this.state.audioConfig;
    if (!audioConfig) return;

    try {
      // Generate TTS narration if enabled
      if (audioConfig.ttsEnabled && this.state.spokenLine) {
        this.emitProgress(72, 'Generating voice narration...');

        const ttsResponse = await fetch('/api/audio/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: this.state.spokenLine,
            voice: audioConfig.voice || 'alloy',
            speed: audioConfig.voiceSpeed || 1.0,
          }),
          signal: this.abortController?.signal,
        });

        if (!ttsResponse.ok) {
          console.warn('[MultiShot] TTS generation failed, continuing without narration');
        } else {
          // Get audio as blob URL
          const ttsBlob = await ttsResponse.blob();
          this.state.ttsAudioUrl = URL.createObjectURL(ttsBlob);
        }
      }

      // Get music track URL if enabled
      if (audioConfig.musicEnabled && audioConfig.musicTrackId) {
        this.emitProgress(76, 'Loading background music...');

        // Music tracks are served from /audio/music/
        this.state.musicAudioUrl = `/audio/music/${audioConfig.musicTrackId}.mp3`;
      }

      this.emitProgress(80, 'Audio generated');
    } catch (error) {
      console.warn('[MultiShot] Audio generation failed:', error);
      // Continue without audio - don't throw
    }
  }

  /**
   * Stage 5: Stitch videos with crossfade transitions and audio (80-100%)
   */
  private async stitchVideos(): Promise<void> {
    const hasAudio = this.state.ttsAudioUrl || this.state.musicAudioUrl;
    const stage: MultiShotStage = hasAudio ? 'mixing_audio' : 'stitching';

    this.updateStage(stage, 80);
    this.emitProgress(80, hasAudio
      ? 'Stitching video clips and mixing audio...'
      : 'Stitching video clips with transitions...');

    const videoUrls = this.state.shots
      .filter((shot) => shot.videoUrl)
      .map((shot) => shot.videoUrl!);

    if (videoUrls.length < 2) {
      throw new Error('Not enough videos to stitch');
    }

    try {
      // Use client-side FFmpeg for stitching with audio
      const result = await stitchVideosWithAudio({
        videoUrls,
        clipDurations: this.state.config.shotDurations ||
          this.state.shots.map(() => this.state.config.shotDuration),
        transitionType: this.state.config.transitionType || 'fade',
        transitionDuration: this.state.config.transitionDuration ?? 0.5,
        ttsAudioUrl: this.state.ttsAudioUrl || undefined,
        musicAudioUrl: this.state.musicAudioUrl || undefined,
        narrationVolume: this.state.audioConfig?.narrationVolume || 1.0,
        musicVolume: this.state.audioConfig?.musicVolume || 0.3,
        onProgress: (p) => {
          // Map FFmpeg progress (0-100) to our range (80-100)
          const progress = 80 + Math.round(p * 0.2);
          this.emitProgress(progress, `${hasAudio ? 'Mixing audio...' : 'Stitching...'} ${p}%`);
        },
      });

      // Store URLs
      this.state.stitchedVideoUrl = result.dataUrl;
      this.state.finalVideoUrl = result.dataUrl;

      this.emitProgress(100, 'Video complete!');
    } catch (error) {
      throw new Error(`Stitching failed: ${error}`);
    }
  }

  /**
   * Retry only the failed shots (image or video stage), then re-stitch.
   */
  async retryFailed(): Promise<void> {
    if (!this.state._input) {
      throw new Error('No generation input to retry from');
    }

    const input = this.state._input;
    this.abortController = new AbortController();

    try {
      // Retry failed images
      const failedImageShots = this.state.shots.filter(
        (s) => s.imageStatus === 'failed'
      );

      if (failedImageShots.length > 0) {
        this.updateStage('generating_images', 5);
        this.emitProgress(5, `Retrying ${failedImageShots.length} failed image(s)...`);

        const beats = input.beats.slice(0, this.state.shots.length);

        await mapWithConcurrencySettled(
          failedImageShots,
          async (shot) => {
            const beatIndex = shot.shotNumber - 1;
            const beat = beats[beatIndex];
            if (!beat) return;

            this.updateShot(shot.shotNumber, { imageStatus: 'generating', imageError: undefined });

            const response = await fetch('/api/multishot/images', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: beat.imagePrompt,
                style: input.selectedStyle,
                seed: this.state.seed,
                shotNumber: shot.shotNumber,
                aspectRatio: this.state.config.aspectRatio,
                provider: this.state.config.imageProvider,
                model: this.state.config.imageModel,
              }),
              signal: this.abortController?.signal,
            });

            if (!response.ok) {
              throw new Error(`Image retry failed for shot ${shot.shotNumber}`);
            }

            const data = await response.json();
            this.updateShot(shot.shotNumber, {
              imageStatus: 'completed',
              imageUrl: data.imageUrl,
            });
          },
          2
        );
      }

      // Retry failed videos
      const failedVideoShots = this.state.shots.filter(
        (s) => s.videoStatus === 'failed' && s.imageStatus === 'completed' && s.prompt
      );

      if (failedVideoShots.length > 0) {
        this.updateStage('generating_videos', 30);
        this.emitProgress(30, `Retrying ${failedVideoShots.length} failed video(s)...`);

        await mapWithConcurrencySettled(
          failedVideoShots,
          async (shot) => this.generateSingleVideo(shot),
          2
        );
      }

      // Check if we now have enough to stitch
      const completedVideos = this.state.shots.filter(
        (s) => s.videoStatus === 'completed' && s.videoUrl
      );

      if (completedVideos.length >= 2) {
        await this.stitchVideos();

        // Update partial failure state
        const stillFailed = this.state.shots.some(
          (s) => s.imageStatus === 'failed' || s.videoStatus === 'failed'
        );
        this.state.hasPartialFailure = stillFailed;

        this.updateStage('completed', 100);
        this.emit('completed', {
          videoUrl: this.state.finalVideoUrl!,
          duration: this.calculateFinalDuration(),
        });
      } else {
        throw new Error(
          `Only ${completedVideos.length} video(s) ready — need at least 2`
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Retry failed';
      this.state.error = message;
      this.updateStage('failed', this.state.progress);
      this.emit('error', { message, stage: this.state.stage });
    }
  }

  /**
   * Cancel the current generation
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.state = this.getInitialState();
  }

  /**
   * Update stage and emit event
   */
  private updateStage(stage: MultiShotStage, progress: number): void {
    this.state.stage = stage;
    this.state.progress = progress;
    this.emit('stageChange', { stage, progress });
  }

  /**
   * Update shot status and emit event
   */
  private updateShot(shotNumber: number, status: Partial<ShotStatus>): void {
    const shotIndex = this.state.shots.findIndex((s) => s.shotNumber === shotNumber);
    if (shotIndex !== -1) {
      this.state.shots[shotIndex] = {
        ...this.state.shots[shotIndex],
        ...status,
      };
      this.emit('shotProgress', { shotNumber, status });
    }
  }

  /**
   * Emit progress update
   */
  private emitProgress(progress: number, message: string): void {
    this.state.progress = progress;
    this.emit('progress', { progress, message });
  }

  /**
   * Calculate overall progress based on shot progress
   */
  private calculateOverallProgress(): void {
    // Video generation is 30-70% of total progress (40% range)
    const totalVideoProgress = this.state.shots.reduce(
      (sum, shot) => sum + (shot.videoProgress || 0),
      0
    );
    const avgVideoProgress = totalVideoProgress / this.state.shots.length;
    const overallProgress = 30 + (avgVideoProgress / 100) * 40;

    this.emitProgress(
      Math.round(overallProgress),
      `Generating video clips... (${Math.round(avgVideoProgress)}%)`
    );
  }

  /**
   * Calculate final video duration
   */
  private calculateFinalDuration(): number {
    const shotCount = this.state.shots.length;
    // Use per-shot durations if available, otherwise use default
    const totalClipDuration = this.state.config.shotDurations
      ? this.state.config.shotDurations.slice(0, shotCount).reduce((sum, d) => sum + d, 0)
      : shotCount * this.state.config.shotDuration;
    // For 'cut' transition, no overlap
    const transitionDuration = this.state.config.transitionType === 'cut'
      ? 0
      : (this.state.config.transitionDuration ?? 0.5);
    const totalTransitionTime = (shotCount - 1) * transitionDuration;
    return totalClipDuration - totalTransitionTime;
  }
}

// HMR-safe singleton using globalThis to survive Hot Module Replacement
const MULTISHOT_KEY = '__dobidy_multishot_controller__';
declare global {
  // eslint-disable-next-line no-var
  var __dobidy_multishot_controller__: MultiShotVideoController | undefined;
}

/**
 * Get the singleton controller instance
 */
export function getMultiShotController(): MultiShotVideoController {
  if (!globalThis[MULTISHOT_KEY]) {
    globalThis[MULTISHOT_KEY] = new MultiShotVideoController();
  }
  return globalThis[MULTISHOT_KEY]!;
}

/**
 * Reset the singleton instance
 */
export function resetMultiShotController(): void {
  if (globalThis[MULTISHOT_KEY]) {
    globalThis[MULTISHOT_KEY]!.cancel();
    globalThis[MULTISHOT_KEY]!.removeAllListeners();
    globalThis[MULTISHOT_KEY] = undefined;
  }
}
