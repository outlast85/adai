import { NextRequest } from 'next/server';
import {
  generateBeatImages,
  isImageGenerationConfigured,
  getConfiguredImageProviders,
} from '@/services/image-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { GenerateBeatImagesRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError, providerError, serviceUnavailableError } from '@/lib/api/error-response';

// Increase max duration for image generation
export const maxDuration = 120; // 2 minutes

async function handlePost(request: NextRequest) {
  try {
    // Check if image generation is configured
    if (!isImageGenerationConfigured()) {
      const configuredProviders = getConfiguredImageProviders();
      return serviceUnavailableError(
        'Image generation is not configured. Configure at least one provider: KLING_ACCESS_KEY/SECRET_KEY, FAL_KEY, or HIGGSFIELD_ACCESS_KEY/SECRET_KEY.',
        { configuredProviders }
      );
    }

    const body = await request.json();
    const validated = validateRequest(GenerateBeatImagesRequestSchema, body);
    if (!validated.success) return validated.response;

    const { prompt, beatNumber, referenceImage, previousBeatImage, style, provider, model, seed } = validated.data;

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
      return providerError(result.error);
    }

    return Response.json({
      beatNumber,
      images: result.images,
      mimeType: result.mimeType,
      provider: provider || 'fal',
    });
  } catch (error) {
    console.error('Beat images API error:', error);
    return internalError(error instanceof Error ? error.message : 'Internal server error');
  }
}

// Rate limit: 60 requests per 15 minutes (image generation is expensive)
export const POST = withRateLimit(handlePost, getRateLimit('beats-images'));

