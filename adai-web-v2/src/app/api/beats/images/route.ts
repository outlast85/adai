import { NextRequest, NextResponse } from 'next/server';
import {
  generateBeatImages,
  isGeminiConfigured,
  type GenerateImagesInput,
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
}

async function handlePost(request: NextRequest) {
  try {
    // Check if Gemini is configured
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: 'Image generation is not configured. GOOGLE_API_KEY is missing.' },
        { status: 503 }
      );
    }

    const body = (await request.json()) as GenerateBeatImagesRequest;
    const { prompt, beatNumber, referenceImage } = body;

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

    console.log(`[API] Generating images for beat ${beatNumber}`);

    const result = await generateBeatImages(prompt, referenceImage);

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
