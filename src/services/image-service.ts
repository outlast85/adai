/**
 * Image Generation Service
 *
 * This service generates 1 image per beat using configured providers:
 * - fal.ai (default) - Flux models (flux-dev, flux-pro, flux-schnell)
 * - Kling AI - text-to-image with reference image support
 * - Higgsfield - Kling 3.0, Nano, Banana Pro
 */

import { getKlingService } from '@/lib/video/kling-service';
import {
  getAvailableProviders,
  getImageProvider,
  getDefaultProvider,
  type ImageProviderType,
  type ImageModel,
} from '@/services/image-providers';

/**
 * Result from image generation
 */
export interface ImageGenerationResult {
  images: string[]; // Array of base64-encoded images as data URLs
  mimeType: string;
  error?: string;
}

/**
 * Visual styles for Beat 1 image generation
 * Each style creates a distinct look while maintaining the same scene content
 */
export const BEAT_STYLES = {
  cinematic: {
    name: 'Cinematic',
    description: 'Film-like quality with dramatic lighting and depth',
    prompt: 'Cinematic film still, dramatic lighting, shallow depth of field, anamorphic lens, movie-quality color grading, professional cinematography',
  },
  lifestyle: {
    name: 'Lifestyle',
    description: 'Natural and authentic with warm, candid feel',
    prompt: 'Lifestyle photography, natural lighting, authentic candid moment, warm color tones, real-life aesthetic, relatable and genuine',
  },
  commercial: {
    name: 'Commercial',
    description: 'Clean, polished, and professional',
    prompt: 'Professional commercial photography, clean studio lighting, polished aesthetic, high-end advertising quality, crisp and sharp details',
  },
} as const;

export type BeatStyleKey = keyof typeof BEAT_STYLES;

/**
 * Input for generating images with optional reference image
 */
export interface GenerateImagesInput {
  prompt: string;
  count?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  referenceImage?: {
    base64: string;
    mimeType: 'image/jpeg' | 'image/png';
    description?: string;
  };
  negativePrompt?: string;
  previousBeatImage?: string; // base64 data URL of previous beat's selected image
  style?: BeatStyleKey; // Specific style for the image
  beatNumber?: number; // Beat number for style handling
  // Provider selection (defaults to Kling, can use fal.ai or Higgsfield)
  provider?: ImageProviderType | 'kling';
  model?: ImageModel;
  seed?: number; // Seed for visual consistency (fal.ai/Higgsfield only)
}

/**
 * Process the @image_1 reference in a prompt by incorporating the reference image description
 */
function processImageReferences(
  prompt: string,
  referenceImage?: GenerateImagesInput['referenceImage']
): { processedPrompt: string; hasReference: boolean } {
  const hasReference = prompt.includes('@image_1');

  if (!hasReference || !referenceImage) {
    // Remove @image_1 references if no image provided
    return {
      processedPrompt: prompt.replace(/@image_1/g, ''),
      hasReference: false,
    };
  }

  // Replace @image_1 with more descriptive text for the prompt
  const processedPrompt = prompt.replace(
    /@image_1/g,
    referenceImage.description || 'the provided reference product'
  );

  return { processedPrompt, hasReference: true };
}

/**
 * Extract base64 data from a data URL
 */
function extractBase64FromDataUrl(dataUrl: string): { data: string; mimeType: string } {
  const match = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  // If not a data URL, assume it's already base64
  return {
    mimeType: 'image/png',
    data: dataUrl,
  };
}

/**
 * Generate images using fal.ai or Higgsfield
 *
 * Alternative provider for image generation without reference image support.
 * Better for consistent style across multiple images using shared seed.
 */
async function generateImagesWithProvider(
  input: GenerateImagesInput
): Promise<ImageGenerationResult> {
  const {
    prompt,
    aspectRatio = '16:9',
    negativePrompt,
    style,
    beatNumber,
    provider,
    model,
    seed,
  } = input;

  try {
    // Get the appropriate provider
    const imageProvider = provider && provider !== 'kling'
      ? getImageProvider(provider)
      : getDefaultProvider();

    console.log(`[ImageService] Using ${imageProvider.type} provider for image generation`);

    // Get dimensions for aspect ratio
    const dimensions = aspectRatio === '9:16'
      ? { width: 768, height: 1360 }
      : aspectRatio === '1:1'
        ? { width: 1024, height: 1024 }
        : { width: 1360, height: 768 };

    const images: string[] = [];
    const usedSeed = seed ?? Math.floor(Math.random() * 2147483647);

    // Build prompt with quality guidance
    const styledPrompt = prompt + '\n\nVisual consistency: Maintain cohesive color palette, lighting style, and aesthetic.';

    const result = await imageProvider.generate({
      prompt: styledPrompt,
      negativePrompt: negativePrompt || 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
      width: dimensions.width,
      height: dimensions.height,
      seed: usedSeed,
      numImages: 1,
      model,
    });

    if (result.images && result.images.length > 0) {
      // Download image and convert to data URL
      const imageUrl = result.images[0].url;
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to download image from ${imageProvider.type}: HTTP ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      const dataUrl = `data:${result.images[0].contentType};base64,${base64}`;
      images.push(dataUrl);
      console.log(`[ImageService] Generated image for beat ${beatNumber ?? '?'} with ${imageProvider.type}`);
    }

    if (images.length === 0) {
      throw new Error(`Image generation failed (${imageProvider.type}): no image returned`);
    }

    return {
      images,
      mimeType: 'image/png',
    };
  } catch (error) {
    console.error('[ImageService] Provider image generation failed:', error);
    return {
      images: [],
      mimeType: 'image/png',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Generate images using Kling AI
 *
 * Uses the Kling AI text-to-image API to create images based on the provided prompt.
 * Supports reference images for visual continuity between beats.
 */
async function generateImagesWithKling(
  input: GenerateImagesInput
): Promise<ImageGenerationResult> {
  const {
    prompt,
    aspectRatio = '16:9',
    referenceImage,
    negativePrompt,
    previousBeatImage,
    style,
    beatNumber,
  } = input;

  // Check if Kling API is configured
  if (!process.env.KLING_ACCESS_KEY || !process.env.KLING_SECRET_KEY) {
    return {
      images: [],
      mimeType: 'image/png',
      error: 'KLING_ACCESS_KEY and KLING_SECRET_KEY environment variables are required',
    };
  }

  try {
    const klingService = getKlingService();

    // Process any @image_1 references in the prompt
    const { processedPrompt, hasReference } = processImageReferences(prompt, referenceImage);

    // Build the full prompt
    let fullPrompt = processedPrompt;

    // Add context for reference image if present
    if (hasReference && referenceImage?.description) {
      fullPrompt = `${fullPrompt}\n\nThe image should clearly feature: ${referenceImage.description}`;
    }

    // Add visual continuity instructions if previousBeatImage is provided
    if (previousBeatImage) {
      fullPrompt += '\n\nMaintain visual continuity with the reference image. Keep the same visual style, lighting, color palette, and overall aesthetic. This is part of a continuous storyboard sequence.';
    }

    // Add quality/style guidance for advertising
    fullPrompt += '\n\nStyle: High-quality, professional advertising photography, cinematic lighting, visually appealing for video ads.';

    console.log(`[ImageService] Generating images with Kling AI (beat ${beatNumber ?? '?'})`);
    console.log(`[ImageService] Prompt: ${fullPrompt.substring(0, 150)}...`);
    console.log(`[ImageService] Has reference: ${hasReference}, Has previous beat: ${!!previousBeatImage}`);

    // Collect reference images for visual continuity
    const referenceImages: Array<{ base64: string; mimeType: string }> = [];

    // Add previous beat image first (for visual continuity)
    if (previousBeatImage) {
      const { data, mimeType } = extractBase64FromDataUrl(previousBeatImage);
      referenceImages.push({ base64: data, mimeType });
    }

    // Add product/logo reference image if provided
    if (referenceImage) {
      referenceImages.push({
        base64: referenceImage.base64,
        mimeType: referenceImage.mimeType,
      });
    }

    // Generate 1 image using Kling AI
    const images: string[] = [];

    const generatedImages = await klingService.generateImagesWithPolling({
      prompt: fullPrompt,
      negativePrompt: negativePrompt || 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
      aspectRatio,
      referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
      count: 1,
    });

    if (generatedImages.length > 0) {
      // Ensure the image is a proper data URL
      const imageData = generatedImages[0];
      const dataUrl = imageData.startsWith('data:')
        ? imageData
        : `data:image/png;base64,${imageData}`;
      images.push(dataUrl);
      console.log(`[ImageService] Generated image for beat ${beatNumber ?? '?'} with Kling AI`);
    }

    if (images.length === 0) {
      throw new Error(`Image generation failed (Kling AI): no image returned`);
    }

    console.log(`[ImageService] Successfully generated ${images.length} images with Kling AI`);

    return {
      images,
      mimeType: 'image/png',
    };
  } catch (error) {
    console.error('[ImageService] Kling AI image generation failed:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      images: [],
      mimeType: 'image/png',
      error: errorMessage,
    };
  }
}

/**
 * Generate images using the configured provider
 *
 * Routes to the appropriate provider based on configuration:
 * - 'fal' (default): Uses fal.ai Flux models (flux-dev)
 * - 'higgsfield': Uses Higgsfield (Kling 3.0, Nano, Banana Pro)
 * - 'kling': Uses Kling AI with reference image support
 *
 * @param input - Generation parameters including prompt and optional reference images
 * @returns Promise resolving to generated image data URLs
 */
export async function generateImages(
  input: GenerateImagesInput
): Promise<ImageGenerationResult> {
  const { provider = 'fal' } = input;

  // Use fal.ai by default
  if (provider === 'fal' || provider === 'higgsfield') {
    const availableProviders = getAvailableProviders();
    if (availableProviders.includes(provider)) {
      console.log(`[ImageService] Using ${provider} provider`);
      return generateImagesWithProvider(input);
    } else {
      console.log(`[ImageService] ${provider} not configured, falling back to Kling AI`);
    }
  }

  // Fallback to Kling AI
  return generateImagesWithKling(input);
}

/**
 * Generate 1 image for a specific beat
 *
 * @param beatPrompt - The image prompt from the beat
 * @param beatNumber - The beat number
 * @param referenceImage - Optional reference image (product/logo from Step 3)
 * @param previousBeatImage - Optional image from previous beat for visual continuity
 * @param style - Optional style (currently unused, kept for API compat)
 * @param provider - Image provider to use ('kling', 'fal', or 'higgsfield')
 * @param model - Model to use (provider-specific)
 * @param seed - Seed for visual consistency (fal/higgsfield only)
 * @returns Promise resolving to generated image
 */
export async function generateBeatImages(
  beatPrompt: string,
  beatNumber: number,
  referenceImage?: GenerateImagesInput['referenceImage'],
  previousBeatImage?: string,
  style?: BeatStyleKey,
  provider?: ImageProviderType | 'kling',
  model?: ImageModel,
  seed?: number
): Promise<ImageGenerationResult> {
  return generateImages({
    prompt: beatPrompt,
    count: 1,
    aspectRatio: '16:9', // Video frame aspect ratio
    referenceImage,
    previousBeatImage,
    beatNumber,
    style,
    provider,
    model,
    seed,
  });
}

/**
 * Check if any image generation provider is configured
 */
export function isImageGenerationConfigured(): boolean {
  // Check Kling AI
  const hasKling = !!process.env.KLING_ACCESS_KEY && !!process.env.KLING_SECRET_KEY;

  // Check fal.ai
  const hasFal = !!process.env.FAL_KEY;

  // Check Higgsfield
  const hasHiggsfield = !!process.env.HIGGSFIELD_ACCESS_KEY && !!process.env.HIGGSFIELD_SECRET_KEY;

  return hasKling || hasFal || hasHiggsfield;
}

/**
 * Get which image providers are configured
 */
export function getConfiguredImageProviders(): Array<'kling' | ImageProviderType> {
  const providers: Array<'kling' | ImageProviderType> = [];

  if (process.env.KLING_ACCESS_KEY && process.env.KLING_SECRET_KEY) {
    providers.push('kling');
  }

  // Add fal.ai and Higgsfield from the provider abstraction
  const availableProviders = getAvailableProviders();
  providers.push(...availableProviders);

  return providers;
}
