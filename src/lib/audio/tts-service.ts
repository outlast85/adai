/**
 * Text-to-Speech Service using OpenAI TTS API
 *
 * Generates narration audio from text using OpenAI's TTS models.
 * Supports multiple voices and speed adjustments.
 */

import { openai } from '@/lib/openai/client';
import type { TTSVoice } from '@/lib/types';

/**
 * TTS generation options
 */
export interface TTSOptions {
  /** Text to convert to speech */
  text: string;
  /** Voice to use for synthesis */
  voice?: TTSVoice;
  /** Speech speed (0.25 to 4.0, default 1.0) */
  speed?: number;
  /** Model to use: tts-1 (fast) or tts-1-hd (quality) */
  model?: 'tts-1' | 'tts-1-hd';
  /** Response format */
  format?: 'mp3' | 'opus' | 'aac' | 'flac';
}

/**
 * TTS generation result
 */
export interface TTSResult {
  /** Audio buffer containing the generated speech */
  audioBuffer: ArrayBuffer;
  /** Duration of the audio in seconds (estimated) */
  durationSeconds: number;
  /** Content type of the audio */
  contentType: string;
}

/**
 * Voice characteristics for each OpenAI TTS voice
 */
export const VOICE_INFO: Record<TTSVoice, { name: string; description: string; gender: 'male' | 'female' | 'neutral' }> = {
  alloy: {
    name: 'Alloy',
    description: 'Neutral, balanced voice suitable for most content',
    gender: 'neutral',
  },
  echo: {
    name: 'Echo',
    description: 'Warm, engaging male voice',
    gender: 'male',
  },
  fable: {
    name: 'Fable',
    description: 'Expressive, storytelling British voice',
    gender: 'neutral',
  },
  onyx: {
    name: 'Onyx',
    description: 'Deep, authoritative male voice',
    gender: 'male',
  },
  nova: {
    name: 'Nova',
    description: 'Warm, friendly female voice',
    gender: 'female',
  },
  shimmer: {
    name: 'Shimmer',
    description: 'Soft, gentle female voice',
    gender: 'female',
  },
};

/**
 * Estimate audio duration based on text length and speech speed
 * Average speaking rate is ~150 words per minute
 */
function estimateAudioDuration(text: string, speed: number = 1.0): number {
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const wordsPerSecond = (150 / 60) * speed;
  return Math.ceil(wordCount / wordsPerSecond);
}

/**
 * Text-to-Speech Service
 */
export class TTSService {
  private defaultVoice: TTSVoice = 'alloy';
  private defaultModel: 'tts-1' | 'tts-1-hd' = 'tts-1';

  /**
   * Generate speech audio from text
   *
   * @param options - TTS generation options
   * @returns Promise with audio buffer and metadata
   */
  async generateNarration(options: TTSOptions): Promise<TTSResult> {
    const {
      text,
      voice = this.defaultVoice,
      speed = 1.0,
      model = this.defaultModel,
      format = 'mp3',
    } = options;

    if (!text || text.trim().length === 0) {
      throw new Error('Text is required for TTS generation');
    }

    // Validate speed range
    const clampedSpeed = Math.max(0.25, Math.min(4.0, speed));
    if (clampedSpeed !== speed) {
      console.warn(`[TTS] Speed ${speed} clamped to ${clampedSpeed} (valid range: 0.25-4.0)`);
    }

    console.log(`[TTS] Generating audio: ${text.length} chars, voice=${voice}, speed=${clampedSpeed}, model=${model}`);

    // Call OpenAI TTS API
    const response = await openai.audio.speech.create({
      model,
      voice,
      input: text,
      speed: clampedSpeed,
      response_format: format,
    });

    // Get audio as ArrayBuffer
    const audioBuffer = await response.arrayBuffer();

    // Map format to content type
    const contentTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      opus: 'audio/opus',
      aac: 'audio/aac',
      flac: 'audio/flac',
    };

    const result: TTSResult = {
      audioBuffer,
      durationSeconds: estimateAudioDuration(text, clampedSpeed),
      contentType: contentTypes[format] || 'audio/mpeg',
    };

    console.log(`[TTS] Generated ${audioBuffer.byteLength} bytes, ~${result.durationSeconds}s estimated duration`);

    return result;
  }

  /**
   * Generate narration and return as base64 data URL
   * Useful for client-side playback
   */
  async generateNarrationDataUrl(options: TTSOptions): Promise<string> {
    const result = await this.generateNarration(options);
    const base64 = Buffer.from(result.audioBuffer).toString('base64');
    return `data:${result.contentType};base64,${base64}`;
  }
}

// Singleton instance for convenience
export const ttsService = new TTSService();
