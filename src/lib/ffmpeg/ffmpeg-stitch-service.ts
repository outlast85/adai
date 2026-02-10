/**
 * FFmpeg Stitch Service
 *
 * Uses FFmpeg WebAssembly (@ffmpeg/ffmpeg) to stitch multiple video clips
 * with crossfade transitions. Runs entirely client-side for free processing.
 *
 * Timeline Example (3 shots × 3s with 0.5s crossfade):
 * |--Shot1 (3s)--|--fade--|--Shot2 (3s)--|--fade--|--Shot3 (3s)--|
 *                 0.5s                     0.5s
 * Final output: ~8 seconds (transitions overlap)
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import type { TransitionType } from '@/lib/types';

/**
 * Supported FFmpeg xfade transitions
 */
const FFMPEG_TRANSITIONS: Record<TransitionType, string> = {
  fade: 'fade',
  cut: 'fade', // Will use 0 duration for cut
  dissolve: 'dissolve',
  wipeleft: 'wipeleft',
  wiperight: 'wiperight',
  slideup: 'slideup',
  slidedown: 'slidedown',
};

/**
 * Options for video stitching
 */
export interface StitchOptions {
  /** Array of video URLs to stitch */
  videoUrls: string[];
  /** Duration to use from each clip (in seconds). If not provided, uses full clip. */
  clipDurations?: number[];
  /** Transition type between clips (default: 'fade') */
  transitionType?: TransitionType;
  /** Transition duration between clips (default: 0.5s, 0 for cut) */
  transitionDuration?: number;
  /** @deprecated Use transitionDuration instead */
  crossfadeDuration?: number;
  /** Output filename (default: 'stitched.mp4') */
  outputFilename?: string;
  /** Progress callback (0-100) */
  onProgress?: (progress: number) => void;
}

/**
 * Result from stitching operation
 */
export interface StitchResult {
  /** Blob containing the stitched video */
  blob: Blob;
  /** Data URL of the stitched video */
  dataUrl: string;
  /** Duration of the final video in seconds */
  duration: number;
  /** Output filename */
  filename: string;
}

// Singleton FFmpeg instance
let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoaded = false;

/**
 * Get or create the FFmpeg instance
 */
async function getFFmpeg(onProgress?: (progress: number) => void): Promise<FFmpeg> {
  if (!ffmpegInstance) {
    ffmpegInstance = new FFmpeg();

    // Set up logging
    ffmpegInstance.on('log', ({ message }) => {
      console.log('[FFmpeg]', message);
    });

    // Set up progress tracking
    if (onProgress) {
      ffmpegInstance.on('progress', ({ progress }) => {
        // progress is 0-1, convert to 0-100
        onProgress(Math.round(progress * 100));
      });
    }
  }

  // Load FFmpeg if not already loaded
  if (!ffmpegLoaded) {
    console.log('[FFmpegStitch] Loading FFmpeg WebAssembly...');

    // Load FFmpeg WASM from CDN
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';

    await ffmpegInstance.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });

    ffmpegLoaded = true;
    console.log('[FFmpegStitch] FFmpeg loaded successfully');
  }

  return ffmpegInstance;
}

/**
 * Download video from URL as bytes
 */
async function downloadVideo(url: string): Promise<Uint8Array> {
  console.log(`[FFmpegStitch] Downloading video from: ${url.substring(0, 50)}...`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download video: ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

/**
 * Stitch multiple video clips with transitions
 *
 * @param options - Stitch options including video URLs and transition settings
 * @returns Promise resolving to stitched video result
 */
export async function stitchVideos(options: StitchOptions): Promise<StitchResult> {
  const {
    videoUrls,
    clipDurations,
    transitionType = 'fade',
    transitionDuration,
    crossfadeDuration, // deprecated, use transitionDuration
    outputFilename = 'stitched.mp4',
    onProgress,
  } = options;

  // Use transitionDuration if provided, otherwise fall back to crossfadeDuration or default
  const effectiveDuration = transitionDuration ?? crossfadeDuration ?? 0.5;
  // For 'cut' transition, force duration to 0
  const actualDuration = transitionType === 'cut' ? 0 : effectiveDuration;
  const ffmpegTransition = FFMPEG_TRANSITIONS[transitionType] || 'fade';

  if (videoUrls.length < 2) {
    throw new Error('At least 2 videos are required for stitching');
  }

  if (videoUrls.length > 4) {
    throw new Error('Maximum 4 videos can be stitched');
  }

  console.log(`[FFmpegStitch] Stitching ${videoUrls.length} videos with ${transitionType} transition (${actualDuration}s)`);

  // Report initial progress
  onProgress?.(0);

  // Get FFmpeg instance
  const ffmpeg = await getFFmpeg(onProgress);

  // Download all videos (30% of progress)
  const videoFiles: string[] = [];
  for (let i = 0; i < videoUrls.length; i++) {
    const inputName = `input${i}.mp4`;
    const videoData = await downloadVideo(videoUrls[i]);
    await ffmpeg.writeFile(inputName, videoData);
    videoFiles.push(inputName);
    onProgress?.(Math.round((i + 1) / videoUrls.length * 30));
  }

  // Build FFmpeg filter complex for transitions
  const filterParts: string[] = [];
  let prevOutput = '0:v';

  // For each pair of videos, apply transition
  for (let i = 1; i < videoFiles.length; i++) {
    const currentInput = `${i}:v`;
    const outputLabel = i < videoFiles.length - 1 ? `v${i}` : 'outv';

    // Calculate offset: previous clip duration minus transition duration
    const prevDuration = clipDurations?.[i - 1] ?? 3;
    const offset = prevDuration - actualDuration;

    if (actualDuration > 0) {
      // Apply xfade transition
      filterParts.push(
        `[${prevOutput}][${currentInput}]xfade=transition=${ffmpegTransition}:duration=${actualDuration}:offset=${offset}[${outputLabel}]`
      );
    } else {
      // Hard cut - just concatenate at the offset point
      filterParts.push(
        `[${prevOutput}][${currentInput}]xfade=transition=fade:duration=0.01:offset=${offset}[${outputLabel}]`
      );
    }

    prevOutput = outputLabel;
  }

  const filterComplex = filterParts.join(';');

  // Build input arguments
  const inputArgs: string[] = [];
  for (const file of videoFiles) {
    inputArgs.push('-i', file);
  }

  // Trim clips if durations are provided
  let trimmedInputs: string[] = videoFiles.slice();
  if (clipDurations && clipDurations.length === videoFiles.length) {
    // Pre-trim each input
    const trimmedFiles: string[] = [];
    for (let i = 0; i < videoFiles.length; i++) {
      const trimmedName = `trimmed${i}.mp4`;
      await ffmpeg.exec([
        '-i', videoFiles[i],
        '-t', clipDurations[i].toString(),
        '-c', 'copy',
        trimmedName,
      ]);
      trimmedFiles.push(trimmedName);
    }
    trimmedInputs = trimmedFiles;
  }

  onProgress?.(50);

  // Build final FFmpeg command for crossfade stitching
  const ffmpegArgs: string[] = [];

  // Add trimmed inputs
  for (const file of trimmedInputs) {
    ffmpegArgs.push('-i', file);
  }

  // Add filter complex for crossfade transitions
  ffmpegArgs.push(
    '-filter_complex', filterComplex,
    '-map', '[outv]',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    outputFilename
  );

  console.log('[FFmpegStitch] Executing FFmpeg:', ffmpegArgs.join(' '));

  await ffmpeg.exec(ffmpegArgs);

  onProgress?.(90);

  // Read the output file
  const outputData = await ffmpeg.readFile(outputFilename);
  const outputBytes = outputData as Uint8Array;

  // Clean up input files
  for (const file of [...videoFiles, ...trimmedInputs]) {
    try {
      await ffmpeg.deleteFile(file);
    } catch {
      // Ignore cleanup errors
    }
  }
  try {
    await ffmpeg.deleteFile(outputFilename);
  } catch {
    // Ignore cleanup errors
  }

  // Create blob and data URL
  const blob = new Blob([outputBytes as BlobPart], { type: 'video/mp4' });
  const dataUrl = URL.createObjectURL(blob);

  // Calculate approximate duration
  // Sum of clip durations minus overlapping transitions
  const totalClipDuration = clipDurations
    ? clipDurations.reduce((sum, d) => sum + d, 0)
    : videoUrls.length * 3;
  const totalTransitionTime = (videoUrls.length - 1) * actualDuration;
  const finalDuration = totalClipDuration - totalTransitionTime;

  onProgress?.(100);

  console.log(`[FFmpegStitch] Stitching complete. Duration: ${finalDuration}s`);

  return {
    blob,
    dataUrl,
    duration: finalDuration,
    filename: outputFilename,
  };
}

/**
 * Simple concatenation without crossfade (for testing)
 */
export async function concatenateVideos(
  videoUrls: string[],
  onProgress?: (progress: number) => void
): Promise<StitchResult> {
  if (videoUrls.length < 2) {
    throw new Error('At least 2 videos are required');
  }

  console.log(`[FFmpegStitch] Concatenating ${videoUrls.length} videos`);
  onProgress?.(0);

  const ffmpeg = await getFFmpeg(onProgress);

  // Download all videos
  const inputFiles: string[] = [];
  for (let i = 0; i < videoUrls.length; i++) {
    const inputName = `input${i}.mp4`;
    const videoData = await downloadVideo(videoUrls[i]);
    await ffmpeg.writeFile(inputName, videoData);
    inputFiles.push(inputName);
    onProgress?.(Math.round((i + 1) / videoUrls.length * 30));
  }

  // Create file list for concat demuxer
  const fileList = inputFiles.map((f) => `file '${f}'`).join('\n');
  await ffmpeg.writeFile('files.txt', fileList);

  onProgress?.(50);

  // Concatenate using concat demuxer
  await ffmpeg.exec([
    '-f', 'concat',
    '-safe', '0',
    '-i', 'files.txt',
    '-c', 'copy',
    'output.mp4',
  ]);

  onProgress?.(90);

  // Read output
  const outputData = await ffmpeg.readFile('output.mp4');
  const outputBytes = outputData as Uint8Array;

  // Cleanup
  for (const file of inputFiles) {
    try {
      await ffmpeg.deleteFile(file);
    } catch {}
  }
  try {
    await ffmpeg.deleteFile('files.txt');
    await ffmpeg.deleteFile('output.mp4');
  } catch {}

  const blob = new Blob([outputBytes as BlobPart], { type: 'video/mp4' });
  const dataUrl = URL.createObjectURL(blob);

  onProgress?.(100);

  return {
    blob,
    dataUrl,
    duration: videoUrls.length * 3, // Approximate
    filename: 'concatenated.mp4',
  };
}

/**
 * FFmpeg capability level
 */
export type FFmpegCapability = 'supported' | 'unsupported' | 'degraded';

/**
 * Detailed FFmpeg capability check result
 */
export interface FFmpegCapabilityResult {
  capability: FFmpegCapability;
  reason?: string;
  details: {
    hasSharedArrayBuffer: boolean;
    hasWebAssembly: boolean;
    isIOS: boolean;
    isCrossOriginIsolated: boolean;
    estimatedMemoryMB?: number;
  };
}

/**
 * Check FFmpeg capability in the current environment.
 *
 * Returns 'supported', 'degraded' (may work but unreliable), or 'unsupported'.
 */
export function checkFFmpegCapability(): FFmpegCapabilityResult {
  const hasSharedArrayBuffer = typeof SharedArrayBuffer !== 'undefined';
  const hasWebAssembly = typeof WebAssembly !== 'undefined';

  // Detect iOS Safari via UA
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);

  const isCrossOriginIsolated =
    typeof crossOriginIsolated !== 'undefined' ? crossOriginIsolated : false;

  // navigator.deviceMemory is Chrome-only (GB)
  const deviceMemoryGB =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? (navigator as { deviceMemory?: number }).deviceMemory
      : undefined;
  const estimatedMemoryMB = deviceMemoryGB ? deviceMemoryGB * 1024 : undefined;

  const details = {
    hasSharedArrayBuffer,
    hasWebAssembly,
    isIOS,
    isCrossOriginIsolated,
    estimatedMemoryMB,
  };

  // Hard requirements
  if (!hasWebAssembly) {
    return { capability: 'unsupported', reason: 'WebAssembly is not available', details };
  }
  if (!hasSharedArrayBuffer) {
    return {
      capability: 'unsupported',
      reason: 'SharedArrayBuffer is not available (requires cross-origin isolation)',
      details,
    };
  }

  // Soft degradation signals
  if (isIOS) {
    return {
      capability: 'degraded',
      reason: 'iOS Safari has limited FFmpeg WebAssembly support — stitching may be slow or fail',
      details,
    };
  }
  if (estimatedMemoryMB !== undefined && estimatedMemoryMB < 2048) {
    return {
      capability: 'degraded',
      reason: 'Low device memory — video stitching may fail on longer videos',
      details,
    };
  }
  if (!isCrossOriginIsolated) {
    return {
      capability: 'degraded',
      reason: 'Page is not cross-origin isolated — SharedArrayBuffer may be restricted',
      details,
    };
  }

  return { capability: 'supported', details };
}

/**
 * Check if FFmpeg is supported in the current environment
 * @deprecated Use checkFFmpegCapability() for more detail
 */
export function isFFmpegSupported(): boolean {
  return checkFFmpegCapability().capability !== 'unsupported';
}

// ================================
// Audio Mixing Functions
// ================================

/**
 * Options for audio mixing
 */
export interface AudioMixOptions {
  /** Video URL or blob URL to add audio to */
  videoUrl: string;
  /** TTS narration audio URL (optional) */
  ttsAudioUrl?: string;
  /** Background music audio URL (optional) */
  musicAudioUrl?: string;
  /** Narration volume (0-1, default 1.0) */
  narrationVolume?: number;
  /** Music volume (0-1, default 0.3) */
  musicVolume?: number;
  /** Video duration in seconds (for music looping/trimming) */
  videoDuration?: number;
  /** Output filename (default: 'output-with-audio.mp4') */
  outputFilename?: string;
  /** Progress callback (0-100) */
  onProgress?: (progress: number) => void;
}

/**
 * Result from audio mixing operation
 */
export interface AudioMixResult {
  /** Blob containing the video with audio */
  blob: Blob;
  /** Object URL of the video with audio */
  url: string;
  /** Filename */
  filename: string;
}

/**
 * Download audio from URL as bytes
 */
async function downloadAudio(url: string): Promise<Uint8Array> {
  console.log(`[FFmpegAudio] Downloading audio from: ${url.substring(0, 50)}...`);

  // Handle data URLs
  if (url.startsWith('data:')) {
    const base64Data = url.split(',')[1];
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download audio: ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

/**
 * Mix audio tracks into a video file
 *
 * @param options - Audio mixing options
 * @returns Promise resolving to mixed video result
 */
export async function mixAudioIntoVideo(options: AudioMixOptions): Promise<AudioMixResult> {
  const {
    videoUrl,
    ttsAudioUrl,
    musicAudioUrl,
    narrationVolume = 1.0,
    musicVolume = 0.3,
    videoDuration,
    outputFilename = 'output-with-audio.mp4',
    onProgress,
  } = options;

  if (!ttsAudioUrl && !musicAudioUrl) {
    throw new Error('At least one audio source (TTS or music) is required');
  }

  console.log(`[FFmpegAudio] Mixing audio into video`, {
    hasTTS: !!ttsAudioUrl,
    hasMusic: !!musicAudioUrl,
    narrationVolume,
    musicVolume,
  });

  onProgress?.(0);

  const ffmpeg = await getFFmpeg(onProgress);

  // Download video
  const videoData = await downloadVideo(videoUrl);
  await ffmpeg.writeFile('input_video.mp4', videoData);
  onProgress?.(20);

  // Download audio tracks
  const audioInputs: string[] = [];
  const filterParts: string[] = [];
  let audioIndex = 1; // 0 is video

  if (ttsAudioUrl) {
    const ttsData = await downloadAudio(ttsAudioUrl);
    // Determine extension from URL or default to mp3
    const ttsExt = ttsAudioUrl.includes('audio/mpeg') || ttsAudioUrl.endsWith('.mp3') ? 'mp3' : 'mp3';
    await ffmpeg.writeFile(`tts.${ttsExt}`, ttsData);
    audioInputs.push(`tts.${ttsExt}`);
    filterParts.push(`[${audioIndex}:a]volume=${narrationVolume}[tts]`);
    audioIndex++;
  }
  onProgress?.(35);

  if (musicAudioUrl) {
    const musicData = await downloadAudio(musicAudioUrl);
    const musicExt = musicAudioUrl.endsWith('.mp3') ? 'mp3' : 'mp3';
    await ffmpeg.writeFile(`music.${musicExt}`, musicData);
    audioInputs.push(`music.${musicExt}`);

    // If we have video duration, loop music to match and apply volume
    if (videoDuration) {
      filterParts.push(`[${audioIndex}:a]aloop=loop=-1:size=2e+09,atrim=0:${videoDuration},volume=${musicVolume}[music]`);
    } else {
      filterParts.push(`[${audioIndex}:a]volume=${musicVolume}[music]`);
    }
    audioIndex++;
  }
  onProgress?.(50);

  // Build filter complex for mixing
  let filterComplex: string;
  let mapAudio: string;

  if (ttsAudioUrl && musicAudioUrl) {
    // Mix both TTS and music together
    filterComplex = `${filterParts.join(';')};[tts][music]amix=inputs=2:duration=first:dropout_transition=2[aout]`;
    mapAudio = '[aout]';
  } else if (ttsAudioUrl) {
    // TTS only
    filterComplex = filterParts[0].replace('[tts]', '[aout]');
    mapAudio = '[aout]';
  } else {
    // Music only
    filterComplex = filterParts[0].replace('[music]', '[aout]');
    mapAudio = '[aout]';
  }

  // Build FFmpeg command
  const ffmpegArgs: string[] = [
    '-i', 'input_video.mp4',
  ];

  // Add audio inputs
  for (const audioFile of audioInputs) {
    ffmpegArgs.push('-i', audioFile);
  }

  // Add filter complex and output
  ffmpegArgs.push(
    '-filter_complex', filterComplex,
    '-map', '0:v',           // Video from first input
    '-map', mapAudio,        // Mixed audio
    '-c:v', 'copy',          // Copy video codec (no re-encode)
    '-c:a', 'aac',           // AAC audio codec
    '-b:a', '192k',          // Audio bitrate
    '-shortest',             // Match shortest stream
    outputFilename
  );

  console.log('[FFmpegAudio] Executing FFmpeg:', ffmpegArgs.join(' '));
  onProgress?.(60);

  await ffmpeg.exec(ffmpegArgs);

  onProgress?.(90);

  // Read output file
  const outputData = await ffmpeg.readFile(outputFilename);
  const outputBytes = outputData as Uint8Array;

  // Cleanup
  const filesToClean = ['input_video.mp4', outputFilename, ...audioInputs];
  for (const file of filesToClean) {
    try {
      await ffmpeg.deleteFile(file);
    } catch {
      // Ignore cleanup errors
    }
  }

  // Create blob and URL
  const blob = new Blob([outputBytes as BlobPart], { type: 'video/mp4' });
  const url = URL.createObjectURL(blob);

  onProgress?.(100);

  console.log(`[FFmpegAudio] Audio mixing complete. Output size: ${blob.size} bytes`);

  return {
    blob,
    url,
    filename: outputFilename,
  };
}

/**
 * Stitch videos AND mix audio in one operation
 * This is the main export function for multi-shot with audio
 */
export interface StitchWithAudioOptions extends StitchOptions {
  /** TTS narration audio URL (optional) */
  ttsAudioUrl?: string;
  /** Background music audio URL (optional) */
  musicAudioUrl?: string;
  /** Narration volume (0-1, default 1.0) */
  narrationVolume?: number;
  /** Music volume (0-1, default 0.3) */
  musicVolume?: number;
}

export interface StitchWithAudioResult extends StitchResult {
  /** Whether audio was included */
  hasAudio: boolean;
}

/**
 * Stitch multiple videos with crossfade and add audio tracks
 * Combines video stitching and audio mixing in one operation
 */
export async function stitchVideosWithAudio(
  options: StitchWithAudioOptions
): Promise<StitchWithAudioResult> {
  const {
    ttsAudioUrl,
    musicAudioUrl,
    narrationVolume = 1.0,
    musicVolume = 0.3,
    onProgress,
    ...stitchOptions
  } = options;

  const hasAudio = !!(ttsAudioUrl || musicAudioUrl);

  // Progress allocation:
  // - Stitching: 0-60%
  // - Audio mixing: 60-100% (if audio is provided)
  const stitchProgress = (p: number) => {
    const scaled = hasAudio ? Math.round(p * 0.6) : p;
    onProgress?.(scaled);
  };

  // Step 1: Stitch videos
  console.log('[FFmpegStitch] Starting video stitch with audio...');
  const stitchResult = await stitchVideos({
    ...stitchOptions,
    onProgress: stitchProgress,
  });

  // If no audio, return stitch result
  if (!hasAudio) {
    return {
      ...stitchResult,
      hasAudio: false,
    };
  }

  // Step 2: Mix audio into stitched video
  console.log('[FFmpegStitch] Adding audio to stitched video...');
  const audioProgress = (p: number) => {
    const scaled = 60 + Math.round(p * 0.4);
    onProgress?.(scaled);
  };

  const audioResult = await mixAudioIntoVideo({
    videoUrl: stitchResult.dataUrl,
    ttsAudioUrl,
    musicAudioUrl,
    narrationVolume,
    musicVolume,
    videoDuration: stitchResult.duration,
    outputFilename: 'final-with-audio.mp4',
    onProgress: audioProgress,
  });

  // Clean up intermediate blob URL
  URL.revokeObjectURL(stitchResult.dataUrl);

  return {
    blob: audioResult.blob,
    dataUrl: audioResult.url,
    duration: stitchResult.duration,
    filename: audioResult.filename,
    hasAudio: true,
  };
}

/**
 * Preload FFmpeg WebAssembly (call early to reduce latency)
 */
export async function preloadFFmpeg(): Promise<void> {
  await getFFmpeg();
}

/**
 * Clean up FFmpeg instance (call on page unload)
 */
export function cleanupFFmpeg(): void {
  if (ffmpegInstance) {
    ffmpegInstance.terminate();
    ffmpegInstance = null;
    ffmpegLoaded = false;
  }
}
