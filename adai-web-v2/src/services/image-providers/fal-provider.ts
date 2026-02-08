/**
 * fal.ai Image Provider
 *
 * Uses fal.ai's Flux models for image generation.
 * Supports Flux Dev, Pro, and Schnell models.
 */

import * as fal from '@fal-ai/serverless-client';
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
  'flux-pro': 'fal-ai/flux-pro',
  'flux-schnell': 'fal-ai/flux/schnell',
  'nano-banana-pro': 'fal-ai/nano-banana-pro',
  'recraft-v3': 'fal-ai/recraft/v3/text-to-image',
  'kling-v3': 'fal-ai/kling-image/v3/text-to-image',
};

// Default parameters per model
const MODEL_DEFAULTS: Record<FalModel, { steps: number; guidance: number }> = {
  'flux-dev': { steps: 28, guidance: 3.5 },
  'flux-pro': { steps: 25, guidance: 3.5 },
  'flux-schnell': { steps: 4, guidance: 0 }, // Schnell doesn't use guidance
  'nano-banana-pro': { steps: 25, guidance: 3.5 },
  'recraft-v3': { steps: 25, guidance: 3.5 },
  'kling-v3': { steps: 25, guidance: 3.5 },
};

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
    return ['nano-banana-pro', 'flux-dev', 'flux-pro', 'flux-schnell', 'recraft-v3', 'kling-v3'];
  }

  async generate(options: ImageGenerationOptions): Promise<ImageGenerationResult> {
    if (!this.configured) {
      throw new Error('fal.ai is not configured. Set FAL_KEY environment variable.');
    }

    const model = (options.model as FalModel) || 'nano-banana-pro';
    const endpoint = FAL_MODEL_ENDPOINTS[model];
    const defaults = MODEL_DEFAULTS[model];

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
      guidanceScale = defaults.guidance,
      steps = defaults.steps,
    } = options;

    console.log(`[FalProvider] Generating image with ${model}:`, {
      promptLength: prompt.length,
      width,
      height,
      seed: seed ?? 'random',
      numImages,
    });

    try {
      const result = await fal.subscribe(endpoint, {
        input: {
          prompt,
          negative_prompt: negativePrompt,
          image_size: { width, height },
          seed,
          num_images: numImages,
          guidance_scale: guidanceScale,
          num_inference_steps: steps,
          enable_safety_checker: true,
        },
        logs: true,
        onQueueUpdate: (update) => {
          if (update.status === 'IN_PROGRESS' && update.logs) {
            update.logs.forEach((log) => {
              console.log('[FalProvider] Progress:', log.message);
            });
          }
        },
      });

      const typedResult = result as {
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
