/**
 * Image Generation Service using Kling AI
 *
 * This service generates images for beats using Kling AI's text-to-image API.
 * Each beat can generate 3 image options for user selection.
 *
 * Key feature: Visual continuity - each beat can reference the previous beat's
 * selected image to maintain consistent visual style across the storyboard.
 */

import { getKlingService } from '@/lib/video/kling-service';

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
 * Generate images using Kling AI
 *
 * Uses the Kling AI text-to-image API to create images based on the provided prompt.
 * Supports reference images for visual continuity between beats.
 *
 * @param input - Generation parameters including prompt and optional reference images
 * @returns Promise resolving to generated image data URLs
 */
export async function generateImages(
  input: GenerateImagesInput
): Promise<ImageGenerationResult> {
  const {
    prompt,
    count = 3,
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

    console.log(`[ImageService] Generating ${count} images with Kling AI`);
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

    // Generate images using Kling AI
    const images: string[] = [];

    // Determine styles to use based on beat number
    const stylesToGenerate: (BeatStyleKey | undefined)[] = beatNumber === 1
      ? ['cinematic', 'lifestyle', 'commercial'] // Beat 1: 3 different styles
      : [style]; // Other beats: single style (passed from beat 1 selection)

    for (let i = 0; i < stylesToGenerate.length; i++) {
      try {
        const currentStyle = stylesToGenerate[i];
        let styledPrompt = fullPrompt;

        // Add style-specific prompt enhancement
        if (currentStyle && BEAT_STYLES[currentStyle]) {
          styledPrompt = `${fullPrompt}\n\nStyle: ${BEAT_STYLES[currentStyle].prompt}`;
          console.log(`[ImageService] Using style: ${BEAT_STYLES[currentStyle].name}`);
        }

        const generatedImages = await klingService.generateImagesWithPolling({
          prompt: styledPrompt,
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
          console.log(`[ImageService] Generated image ${i + 1}/${stylesToGenerate.length}${currentStyle ? ` (${currentStyle})` : ''}`);
        }
      } catch (genError) {
        console.error(`[ImageService] Error generating image ${i + 1}:`, genError);
        // Continue trying to generate other images
      }
    }

    if (images.length === 0) {
      throw new Error('No images were generated');
    }

    console.log(`[ImageService] Successfully generated ${images.length} images`);

    return {
      images,
      mimeType: 'image/png',
    };
  } catch (error) {
    console.error('[ImageService] Image generation failed:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      images: [],
      mimeType: 'image/png',
      error: errorMessage,
    };
  }
}

/**
 * Generate images for a specific beat
 *
 * Beat 1: Generates 3 images with different styles (cinematic, lifestyle, commercial)
 * Other beats: Generates 1 image using the style selected in Beat 1
 *
 * @param beatPrompt - The image prompt from the beat
 * @param beatNumber - The beat number (1 = 3 styles, others = 1 image)
 * @param referenceImage - Optional reference image (product/logo from Step 3)
 * @param previousBeatImage - Optional image from previous beat for visual continuity
 * @param style - Style to use (required for beats after beat 1)
 * @returns Promise resolving to image options
 */
export async function generateBeatImages(
  beatPrompt: string,
  beatNumber: number,
  referenceImage?: GenerateImagesInput['referenceImage'],
  previousBeatImage?: string,
  style?: BeatStyleKey
): Promise<ImageGenerationResult> {
  return generateImages({
    prompt: beatPrompt,
    count: beatNumber === 1 ? 3 : 1, // Beat 1 gets 3 styles, others get 1
    aspectRatio: '16:9', // Video frame aspect ratio
    referenceImage,
    previousBeatImage,
    beatNumber,
    style,
  });
}

/**
 * Check if image generation is configured
 */
export function isImageGenerationConfigured(): boolean {
  return !!process.env.KLING_ACCESS_KEY && !!process.env.KLING_SECRET_KEY;
}
