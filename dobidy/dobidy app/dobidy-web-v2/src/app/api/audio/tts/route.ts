/**
 * TTS API Route
 *
 * POST /api/audio/tts - Generates speech audio from text using OpenAI TTS.
 * GET /api/audio/tts - Returns available voices and configuration limits.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ttsService } from '@/lib/audio/tts-service';
import { TTSVoiceSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { validationError, internalError } from '@/lib/api/error-response';

// Request validation schema
const TTSRequestSchema = z.object({
  text: z.string().min(1, 'Text is required').max(4096, 'Text must be 4096 characters or less'),
  voice: TTSVoiceSchema.optional(),
  speed: z.number().min(0.25).max(4.0).optional(),
  format: z.enum(['mp3', 'opus', 'aac', 'flac']).optional(),
  quality: z.enum(['fast', 'hd']).optional(),
});

async function handlePost(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return validationError('Invalid JSON in request body');
    }

    const validated = validateRequest(TTSRequestSchema, body);
    if (!validated.success) return validated.response;

    const { text, voice, speed, format, quality } = validated.data;

    // Generate TTS audio
    const result = await ttsService.generateNarration({
      text,
      voice,
      speed,
      format,
      model: quality === 'hd' ? 'tts-1-hd' : 'tts-1',
    });

    // Return audio stream
    return new NextResponse(result.audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'Content-Length': result.audioBuffer.byteLength.toString(),
        'X-Audio-Duration': result.durationSeconds.toString(),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error) {
    console.error('[TTS API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'TTS generation failed');
  }
}

// Rate limit: 30 requests per 15 minutes (costs money per call)
export const POST = withRateLimit(handlePost, getRateLimit('tts'));


// GET endpoint for voice info
export async function GET() {
  const { VOICE_INFO } = await import('@/lib/audio/tts-service');

  return NextResponse.json({
    voices: VOICE_INFO,
    limits: {
      maxTextLength: 4096,
      speedRange: { min: 0.25, max: 4.0, default: 1.0 },
      formats: ['mp3', 'opus', 'aac', 'flac'],
      qualities: ['fast', 'hd'],
    },
  });
}
