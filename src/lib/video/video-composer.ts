/**
 * Video Composer Service
 *
 * Handles composition of video with audio tracks (narration + music).
 *
 * Composition modes:
 * 1. Client-side: Returns audio tracks for browser-based mixing
 * 2. Server-side: Uses FFmpeg to compose final video (future)
 *
 * For MVP, we focus on client-side audio playback synchronized with video.
 */

import type { AudioConfig, TTSVoice } from '@/lib/types';
import { musicService } from '@/lib/audio/music-service';

/**
 * Generate TTS via API route (client-safe)
 */
async function generateTTSDataUrl(options: {
  text: string;
  voice?: TTSVoice;
  speed?: number;
}): Promise<string> {
  const response = await fetch('/api/audio/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: options.text,
      voice: options.voice,
      speed: options.speed,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'TTS generation failed' }));
    throw new Error(error.error || 'TTS generation failed');
  }

  const audioBuffer = await response.arrayBuffer();
  const base64 = btoa(
    new Uint8Array(audioBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
  );
  const contentType = response.headers.get('Content-Type') || 'audio/mpeg';
  return `data:${contentType};base64,${base64}`;
}

/**
 * Composition input
 */
export interface CompositionInput {
  /** URL of the generated video */
  videoUrl: string;
  /** Full narration text for TTS (from scenario.spokenLine) */
  narrationText?: string;
  /** Audio configuration */
  audioConfig: AudioConfig;
  /** Total video duration in seconds (fixed at 10 for single-scene) */
  videoDuration: number;
}

/**
 * Composition result with separate audio tracks
 */
export interface CompositionResult {
  /** Original video URL */
  videoUrl: string;
  /** TTS narration audio as data URL (if enabled) */
  narrationDataUrl?: string;
  /** Background music URL (if enabled) */
  musicUrl?: string;
  /** Music volume level (0-1) */
  musicVolume?: number;
  /** Total duration in seconds */
  durationSeconds: number;
}


/**
 * Video Composer class
 */
export class VideoComposer {
  /**
   * Compose video with audio tracks
   *
   * For MVP, this generates separate audio tracks that the client
   * can play in sync with the video using HTML5 audio elements.
   */
  async compose(input: CompositionInput): Promise<CompositionResult> {
    const { videoUrl, narrationText, audioConfig, videoDuration } = input;

    const result: CompositionResult = {
      videoUrl,
      durationSeconds: videoDuration,
    };

    // Generate TTS narration if enabled (via API route for client-side safety)
    if (audioConfig.ttsEnabled && narrationText) {
      console.log('[VideoComposer] Generating TTS narration via API...');
      try {
        const narrationDataUrl = await generateTTSDataUrl({
          text: narrationText,
          voice: audioConfig.voice,
          speed: audioConfig.voiceSpeed,
        });
        result.narrationDataUrl = narrationDataUrl;
        console.log('[VideoComposer] TTS narration generated');
      } catch (error) {
        console.error('[VideoComposer] TTS generation failed:', error);
        // Continue without narration - don't fail the whole composition
      }
    }

    // Get background music track if enabled
    if (audioConfig.musicEnabled && audioConfig.musicTrackId) {
      const musicUrl = musicService.getTrackUrl(audioConfig.musicTrackId);
      if (musicUrl) {
        result.musicUrl = musicUrl;
        result.musicVolume = audioConfig.musicVolume;
        console.log(`[VideoComposer] Music track: ${musicUrl}, volume: ${audioConfig.musicVolume}`);
      }
    }

    return result;
  }

  /**
   * Generate audio tracks separately (for client-side composition)
   *
   * Returns individual audio buffers that can be combined client-side
   * using Web Audio API for more precise mixing.
   */
  async generateAudioTracks(input: CompositionInput): Promise<{
    narration?: ArrayBuffer;
    music?: string; // URL for music
    musicVolume: number;
  }> {
    const { narrationText, audioConfig } = input;

    let narration: ArrayBuffer | undefined;

    // Generate TTS narration via API route (client-safe)
    if (audioConfig.ttsEnabled && narrationText) {
      const response = await fetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: narrationText,
          voice: audioConfig.voice,
          speed: audioConfig.voiceSpeed,
        }),
      });

      if (response.ok) {
        narration = await response.arrayBuffer();
      }
    }

    // Get music track URL
    let music: string | undefined;
    if (audioConfig.musicEnabled && audioConfig.musicTrackId) {
      music = musicService.getTrackUrl(audioConfig.musicTrackId);
    }

    return {
      narration,
      music,
      musicVolume: audioConfig.musicVolume,
    };
  }
}

// Singleton instance
export const videoComposer = new VideoComposer();
