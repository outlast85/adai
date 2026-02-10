/**
 * fal.ai Image Provider
 *
 * Uses fal.ai's Flux models for image generation.
 * Supports Flux Dev, Pro, Schnell, and Nano Banana Pro models.
 */

import { fal } from '@fal-ai/client';
import type {
  ImageProvider,
  ImageGenerationOptions,
  ImageGenerationResult,
  FalModel,
  ImageModel,
} from './types';

// Model endpoint mappings
const FAL_MODEL_ENDPOINTS: Record<FalModel, string> = {
  'flux-dev': 'fal-ai/flux/dev',
  'flux-pro': 'fal-ai/flux-pro/v1.1',
  'flux-schnell': 'fal-ai/flux/schnell',
  'nano-banana-pro': 'fal-ai/nano-banana-pro',
  'recraft-v3': 'fal-ai/recraft/v3/text-to-image',
  'kling-v3': 'fal-ai/kling-image/v3/text-to-image',
};

// Models that use the Nano Banana Pro API schema (aspect_ratio + resolution instead of image_size + steps)
const NANO_BANANA_MODELS: Set<FalModel> = new Set(['nano-banana-pro']);

// Default parameters for Flux-style models (nano-banana-pro doesn't use these)
const FLUX_MODEL_DEFAULTS: Partial<Record<FalModel, { steps: number; guidance: number }>> = {
  'flux-dev': { steps: 28, guidance: 3.5 },
  'flux-pro': { steps: 25, guidance: 3.5 },
  'flux-schnell': { steps: 4, guidance: 0 },
  'recraft-v3': { steps: 25, guidance: 3.5 },
  'kling-v3': { steps: 25, guidance: 3.5 },
};

/**
 * Convert width/height to closest aspect ratio string for Nano Banana Pro
 */
function getAspectRatio(width: number, height: number): string {
  const ratio = width / height;
  if (ratio > 1.7) return '16:9';
  if (ratio > 1.3) return '3:2';
  if (ratio > 0.9) return '1:1';
  if (ratio > 0.65) return '2:3';
  return '9:16';
}

/**
 * fal.ai Image Provider implementation
 */
export class FalImageProvider implements ImageProvider {
  readonly type = 'fal' as const;
  private configured = false;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.FAL_KEY;
    if (key) {
      fal.config({ credentials: key });
      this.configured = true;
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  getAvailableModels(): ImageModel[] {
    return ['flux-dev', 'flux-pro', 'flux-schnell', 'nano-banana-pro', 'recraft-v3', 'kling-v3'];
  }

  async generate(options: ImageGenerationOptions): Promise<ImageGenerationResult> {
    if (!this.configured) {
      throw new Error('fal.ai is not configured. Set FAL_KEY environment variable.');
    }

    const model = (options.model as FalModel) || 'nano-banana-pro';
    const endpoint = FAL_MODEL_ENDPOINTS[model];

    if (!endpoint) {
      throw new Error(`Unknown fal.ai model: ${model}`);
    }

    const {
      prompt,
      negativePrompt,
      width = 768,
      height = 1360,
      seed,
      numImages = 1,
    } = options;

    console.log(`[FalProvider] Generating image with ${model}:`, {
      promptLength: prompt.length,
      width,
      height,
      seed: seed ?? 'random',
      numImages,
    });

    try {
      // Build model-specific input parameters
      const input = NANO_BANANA_MODELS.has(model)
        ? buildNanoBananaInput(prompt, width, height, seed, numImages)
        : buildFluxInput(prompt, negativePrompt, width, height, seed, numImages, model, options);

      const { data } = await fal.subscribe(endpoint, {
        input,
        logs: true,
        onQueueUpdate: (update) => {
          if (update.status === 'IN_PROGRESS' && update.logs) {
            update.logs.forEach((log) => {
              console.log('[FalProvider] Progress:', log.message);
            });
          }
        },
      });

      if (NANO_BANANA_MODELS.has(model)) {
        // Nano Banana Pro returns { images, description } — no seed, no width/height on images
        const typedResult = data as {
          images: Array<{
            url: string;
            width?: number;
            height?: number;
            content_type?: string;
          }>;
          description: string;
        };

        console.log('[FalProvider] Generation complete:', {
          imageCount: typedResult.images.length,
          model,
        });

        return {
          images: typedResult.images.map((img) => ({
            url: img.url,
            width: img.width || width,
            height: img.height || height,
            contentType: img.content_type || 'image/png',
          })),
          seed: seed ?? 0,
          prompt,
          provider: 'fal',
          model,
        };
      }

      // Flux models return { images, seed, prompt }
      const typedResult = data as {
        images: Array<{
          url: string;
          width: number;
          height: number;
          content_type?: string;
        }>;
        seed: number;
        prompt: string;
      };

      console.log('[FalProvider] Generation complete:', {
        imageCount: typedResult.images.length,
        seed: typedResult.seed,
      });

      return {
        images: typedResult.images.map((img) => ({
          url: img.url,
          width: img.width,
          height: img.height,
          contentType: img.content_type || 'image/png',
        })),
        seed: typedResult.seed,
        prompt: typedResult.prompt,
        provider: 'fal',
        model,
      };
    } catch (error) {
      console.error('[FalProvider] Generation failed:', error);
      throw error;
    }
  }
}

/**
 * Build input for Nano Banana Pro (uses aspect_ratio + resolution, not image_size + steps)
 */
function buildNanoBananaInput(
  prompt: string,
  width: number,
  height: number,
  seed: number | undefined,
  numImages: number
) {
  return {
    prompt,
    aspect_ratio: getAspectRatio(width, height),
    resolution: '1K' as const,
    output_format: 'png' as const,
    seed,
    num_images: numImages,
    safety_tolerance: '4' as const,
  };
}

/**
 * Build input for Flux-style models (uses image_size + steps + guidance)
 */
function buildFluxInput(
  prompt: string,
  negativePrompt: string | undefined,
  width: number,
  height: number,
  seed: number | undefined,
  numImages: number,
  model: FalModel,
  options: ImageGenerationOptions
) {
  const defaults = FLUX_MODEL_DEFAULTS[model] || { steps: 25, guidance: 3.5 };
  return {
    prompt,
    negative_prompt: negativePrompt,
    image_size: { width, height },
    seed,
    num_images: numImages,
    guidance_scale: options.guidanceScale ?? defaults.guidance,
    num_inference_steps: options.steps ?? defaults.steps,
    enable_safety_checker: true,
  };
}
