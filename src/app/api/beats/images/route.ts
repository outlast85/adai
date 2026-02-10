import { NextRequest, NextResponse } from 'next/server';
import {
  generateBeatImages,
  isImageGenerationConfigured,
  getConfiguredImageProviders,
  type BeatStyleKey,
} from '@/services/image-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import type { ImageProviderType, ImageModel } from '@/lib/types';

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
  // Provider selection
  provider?: ImageProviderType | 'kling';
  model?: ImageModel;
  seed?: number;
}

async function handlePost(request: NextRequest) {
  try {
    // Check if image generation is configured
    if (!isImageGenerationConfigured()) {
      const configuredProviders = getConfiguredImageProviders();
      return NextResponse.json(
        {
          error: 'Image generation is not configured. Configure at least one provider: KLING_ACCESS_KEY/SECRET_KEY, FAL_KEY, or HIGGSFIELD_ACCESS_KEY/SECRET_KEY.',
          configuredProviders,
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as GenerateBeatImagesRequest;
    const { prompt, beatNumber, referenceImage, previousBeatImage, style, provider, model, seed } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Image prompt is required' },
        { status: 400 }
      );
    }

    if (typeof beatNumber !== 'number' || beatNumber < 1 || beatNumber > 4) {
      return NextResponse.json(
        { error: 'Valid beat number is required (1-4)' },
        { status: 400 }
      );
    }

    console.log(`[API] Generating image for beat ${beatNumber}`, {
      provider: provider || 'default',
      model: model || 'default',
      seed: seed ?? 'random',
    });
    if (previousBeatImage) {
      console.log(`[API] Using previous beat image for visual continuity`);
    }

    const result = await generateBeatImages(
      prompt,
      beatNumber,
      referenceImage,
      previousBeatImage,
      style,
      provider,
      model,
      seed
    );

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
      provider: provider || 'fal',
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
