import { NextRequest, NextResponse } from 'next/server';
import {
  generateBeatImages,
  isImageGenerationConfigured,
  type BeatStyleKey,
} from '@/services/image-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';

// Increase max duration for image generation
export const maxDuration = 120; // 2 minutes

interface GenerateBeatImagesRequest {
  prompt: string;
  beatNumber: number;
  referenceImage?: {
    base64: string;
    mimeType: 'image/jpeg' | 'image/png';
    description?: string;
  };
  previousBeatImage?: string; // base64 data URL of previous beat's selected image
  style?: BeatStyleKey; // Style to use (required for beats after beat 1)
}

async function handlePost(request: NextRequest) {
  try {
    // Check if image generation is configured
    if (!isImageGenerationConfigured()) {
      return NextResponse.json(
        { error: 'Image generation is not configured. KLING_ACCESS_KEY and KLING_SECRET_KEY are required.' },
        { status: 503 }
      );
    }

    const body = (await request.json()) as GenerateBeatImagesRequest;
    const { prompt, beatNumber, referenceImage, previousBeatImage, style } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Image prompt is required' },
        { status: 400 }
      );
    }

    if (typeof beatNumber !== 'number' || beatNumber < 1) {
      return NextResponse.json(
        { error: 'Valid beat number is required' },
        { status: 400 }
      );
    }

    // Validate style for beats after beat 1
    if (beatNumber > 1 && !style) {
      return NextResponse.json(
        { error: 'Style is required for beats after beat 1' },
        { status: 400 }
      );
    }

    console.log(`[API] Generating images for beat ${beatNumber}${style ? ` with style: ${style}` : ' (3 styles)'}`);
    if (previousBeatImage) {
      console.log(`[API] Using previous beat image for visual continuity`);
    }

    const result = await generateBeatImages(prompt, beatNumber, referenceImage, previousBeatImage, style);

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      beatNumber,
      images: result.images,
      mimeType: result.mimeType,
    });
  } catch (error) {
    console.error('Beat images API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Rate limit: 60 requests per 15 minutes (image generation is expensive)
export const POST = withRateLimit(handlePost, {
  limit: 60,
  window: 15 * 60 * 1000,
});
