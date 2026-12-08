/**
 * TTS API Route
 *
 * POST /api/audio/tts
 *
 * Generates speech audio from text using OpenAI TTS.
 *
 * Request body:
 * {
 *   text: string;       // Required: Text to convert to speech
 *   voice?: string;     // Optional: Voice ID (alloy, echo, fable, onyx, nova, shimmer)
 *   speed?: number;     // Optional: Speech speed (0.25 to 4.0, default 1.0)
 *   format?: string;    // Optional: Output format (mp3, opus, aac, flac)
 *   quality?: string;   // Optional: Quality level (fast, hd)
 * }
 *
 * Response: audio/mpeg stream
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ttsService } from '@/lib/audio/tts-service';
import { TTSVoiceSchema } from '@/lib/schemas';

// Request validation schema
const TTSRequestSchema = z.object({
  text: z.string().min(1, 'Text is required').max(4096, 'Text must be 4096 characters or less'),
  voice: TTSVoiceSchema.optional(),
  speed: z.number().min(0.25).max(4.0).optional(),
  format: z.enum(['mp3', 'opus', 'aac', 'flac']).optional(),
  quality: z.enum(['fast', 'hd']).optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();

    // Validate request
    const validationResult = TTSRequestSchema.safeParse(body);
    if (!validationResult.success) {
      const errors = validationResult.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      return NextResponse.json(
        { error: 'Validation failed', details: errors },
        { status: 400 }
      );
    }

    const { text, voice, speed, format, quality } = validationResult.data;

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
        'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
      },
    });
  } catch (error) {
    console.error('[TTS API] Error:', error);

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : 'TTS generation failed';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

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
