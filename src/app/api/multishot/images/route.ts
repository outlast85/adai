/**
 * Multi-Shot Image Generation API
 *
 * Generates images using fal.ai or Higgsfield for multi-shot video generation.
 * Each shot gets its own image with visual consistency via shared seed.
 */

import { NextRequest } from 'next/server';
import {
  getDefaultProvider,
  getAvailableProviders,
  getImageProvider,
} from '@/services/image-providers';
import { BEAT_STYLES } from '@/services/image-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { MultishotImagesRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError, serviceUnavailableError } from '@/lib/api/error-response';

async function handlePost(request: NextRequest) {
  try {
    // Check if any provider is configured
    const availableProviders = getAvailableProviders();
    if (availableProviders.length === 0) {
      return serviceUnavailableError(
        'No image provider configured. Set FAL_KEY or HIGGSFIELD_ACCESS_KEY + HIGGSFIELD_SECRET_KEY.'
      );
    }

    const body = await request.json();
    const validated = validateRequest(MultishotImagesRequestSchema, body);
    if (!validated.success) return validated.response;

    const { prompt, style, seed, shotNumber, aspectRatio = '9:16', provider: requestedProvider, model } = validated.data;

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

    return Response.json({
      imageUrl,
      seed: result.seed,
      shotNumber,
      provider: result.provider,
      model: result.model,
    });
  } catch (error) {
    console.error('[MultiShot Images API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Image generation failed');
  }
}

// Rate limit: 20 requests per 15 minutes (costs money)
export const POST = withRateLimit(handlePost, getRateLimit('multishot-images'));

