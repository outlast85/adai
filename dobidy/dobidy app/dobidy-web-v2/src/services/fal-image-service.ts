/**
 * fal.ai Image Service for Flux Image Generation
 *
 * Uses fal.ai's Flux.1 [dev] model to generate high-quality images
 * for multi-shot video generation. Supports shared seeds for
 * visual consistency across shots.
 */

import { fal } from '@fal-ai/client';

// Configure fal.ai client with credentials
fal.config({
  credentials: process.env.FAL_KEY,
});

/**
 * Options for image generation
 */
export interface FalImageOptions {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  seed?: number;
  numImages?: number;
  guidanceScale?: number;
  numInferenceSteps?: number;
}

/**
 * Result from fal.ai image generation
 */
export interface FalImageResult {
  images: Array<{
    url: string;
    width: number;
    height: number;
    contentType: string;
  }>;
  seed: number;
  prompt: string;
}

/**
 * Generate images using fal.ai Flux.1 [dev] model
 *
 * @param options - Generation options
 * @returns Promise resolving to generated images and seed
 */
export async function generateFluxImage(
  options: FalImageOptions
): Promise<FalImageResult> {
  const {
    prompt,
    negativePrompt,
    width = 768,
    height = 1360, // 9:16 aspect ratio for vertical video
    seed,
    numImages = 1,
    guidanceScale = 3.5,
    numInferenceSteps = 28,
  } = options;

  console.log('[FalImageService] Generating image with Flux.1 [dev]:', {
    promptLength: prompt.length,
    width,
    height,
    seed: seed ?? 'random',
    numImages,
  });

  try {
    const { data } = await fal.subscribe('fal-ai/flux/dev' as string, {
      input: {
        prompt,
        negative_prompt: negativePrompt,
        image_size: {
          width,
          height,
        },
        seed,
        num_images: numImages,
        guidance_scale: guidanceScale,
        num_inference_steps: numInferenceSteps,
        enable_safety_checker: true,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === 'IN_PROGRESS' && update.logs) {
          update.logs.forEach((log) => {
            console.log('[FalImageService] Progress:', log.message);
          });
        }
      },
    });

    // Type assertion for the result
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

    console.log('[FalImageService] Generation complete:', {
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
    };
  } catch (error) {
    console.error('[FalImageService] Generation failed:', error);
    throw error;
  }
}

/**
 * Generate multiple images with shared seed for visual consistency
 *
 * @param prompts - Array of prompts (one per shot)
 * @param baseSeed - Optional base seed (random if not provided)
 * @param aspectRatio - Aspect ratio for images
 * @returns Promise resolving to array of image results
 */
export async function generateConsistentImages(
  prompts: string[],
  baseSeed?: number,
  aspectRatio: '16:9' | '9:16' | '1:1' = '9:16'
): Promise<Array<FalImageResult & { shotNumber: number }>> {
  // Generate a random seed if not provided
  const seed = baseSeed ?? Math.floor(Math.random() * 2147483647);

  // Get dimensions for aspect ratio
  const dimensions = getImageDimensions(aspectRatio);

  console.log('[FalImageService] Generating consistent images:', {
    shotCount: prompts.length,
    seed,
    aspectRatio,
    dimensions,
  });

  const results: Array<FalImageResult & { shotNumber: number }> = [];

  // Generate images sequentially to ensure consistency
  // Using the same seed across all shots
  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    const shotNumber = i + 1;

    // Add style consistency instructions to prompt
    const enhancedPrompt = `${prompt}

Style: Consistent visual style, cinematic quality, professional advertising photography, cohesive color palette, seamless visual continuity.`;

    try {
      const result = await generateFluxImage({
        prompt: enhancedPrompt,
        seed,
        width: dimensions.width,
        height: dimensions.height,
        guidanceScale: 3.5,
        numInferenceSteps: 28,
      });

      results.push({
        ...result,
        shotNumber,
      });

      console.log(`[FalImageService] Shot ${shotNumber}/${prompts.length} complete`);
    } catch (error) {
      console.error(`[FalImageService] Shot ${shotNumber} failed:`, error);
      throw new Error(`Failed to generate image for shot ${shotNumber}: ${error}`);
    }
  }

  return results;
}

/**
 * Get image dimensions for aspect ratio
 */
function getImageDimensions(aspectRatio: '16:9' | '9:16' | '1:1'): {
  width: number;
  height: number;
} {
  switch (aspectRatio) {
    case '16:9':
      return { width: 1360, height: 768 };
    case '9:16':
      return { width: 768, height: 1360 };
    case '1:1':
      return { width: 1024, height: 1024 };
    default:
      return { width: 768, height: 1360 };
  }
}

/**
 * Check if fal.ai is configured
 */
export function isFalConfigured(): boolean {
  return !!process.env.FAL_KEY;
}

/**
 * Download image from URL and convert to base64 data URL
 */
export async function imageUrlToDataUrl(
  url: string,
  mimeType: string = 'image/png'
): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return `data:${mimeType};base64,${base64}`;
}
