/**
 * Multi-Shot Image Generation API
 *
 * Generates images using fal.ai or Higgsfield for multi-shot video generation.
 * Each shot gets its own image with visual consistency via shared seed.
 *
 * Supports providers:
 * - fal.ai (Flux models)
 * - Higgsfield (Kling 3.0, Nano, Banana Pro)
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getDefaultProvider,
  getAvailableProviders,
  getImageProvider,
  type ImageProviderType,
  type ImageModel,
} from '@/services/image-providers';
import { BEAT_STYLES, type BeatStyleKey } from '@/services/image-service';

interface GenerateImageRequest {
  prompt: string;
  style: BeatStyleKey;
  seed?: number;
  shotNumber: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  /** Optional: specify provider (fal or higgsfield) */
  provider?: ImageProviderType;
  /** Optional: specify model */
  model?: ImageModel;
}

export async function POST(request: NextRequest) {
  try {
    // Check if any provider is configured
    const availableProviders = getAvailableProviders();
    if (availableProviders.length === 0) {
      return NextResponse.json(
        {
          error: 'No image provider configured. Set FAL_KEY or HIGGSFIELD_ACCESS_KEY + HIGGSFIELD_SECRET_KEY.',
        },
        { status: 500 }
      );
    }

    const body = (await request.json()) as GenerateImageRequest;
    const { prompt, style, seed, shotNumber, aspectRatio = '9:16', provider: requestedProvider, model } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    if (!shotNumber || shotNumber < 1 || shotNumber > 4) {
      return NextResponse.json(
        { error: 'Shot number must be between 1 and 4' },
        { status: 400 }
      );
    }

    // Get the provider (requested or default)
    let imageProvider;
    if (requestedProvider && availableProviders.includes(requestedProvider)) {
      imageProvider = getImageProvider(requestedProvider);
    } else {
      imageProvider = getDefaultProvider();
    }

    console.log(`[MultiShot Images API] Generating image for shot ${shotNumber}:`, {
      requestedProvider: requestedProvider || 'default',
      actualProvider: imageProvider.type,
      model: model || 'default',
      promptLength: prompt.length,
      style,
      seed: seed ?? 'random',
      aspectRatio,
    });

    // Get dimensions for aspect ratio
    const dimensions = aspectRatio === '9:16'
      ? { width: 768, height: 1360 }
      : aspectRatio === '16:9'
        ? { width: 1360, height: 768 }
        : { width: 1024, height: 1024 };

    // Enhance prompt with style
    const stylePrompt = BEAT_STYLES[style]?.prompt || '';
    const enhancedPrompt = `${prompt}

Style: ${stylePrompt}
Visual consistency: Maintain cohesive color palette, lighting style, and aesthetic across all shots in sequence.`;

    // Generate image using selected provider
    const result = await imageProvider.generate({
      prompt: enhancedPrompt,
      seed,
      width: dimensions.width,
      height: dimensions.height,
      numImages: 1,
      model,
      guidanceScale: 3.5,
      steps: 28,
    });

    if (!result.images || result.images.length === 0) {
      throw new Error('No image generated');
    }

    const imageUrl = result.images[0].url;

    console.log(`[MultiShot Images API] Shot ${shotNumber} image generated:`, {
      provider: result.provider,
      model: result.model,
      imageUrl: imageUrl.substring(0, 50) + '...',
      seed: result.seed,
    });

    return NextResponse.json({
      imageUrl,
      seed: result.seed,
      shotNumber,
      provider: result.provider,
      model: result.model,
    });
  } catch (error) {
    console.error('[MultiShot Images API] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Image generation failed' },
      { status: 500 }
    );
  }
}
