/**
 * Image Generation Service using Google Gemini 3 (Imagen)
 *
 * This service generates images for beats using Google's Gemini 3 API.
 * Each beat can generate 3 image options for user selection.
 */

/**
 * Configuration for image generation
 */
export interface ImageGenerationConfig {
  aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3' | '3:4';
  numberOfImages?: 1 | 2 | 3 | 4;
  negativePrompt?: string;
  safetyFilterLevel?: 'block_low_and_above' | 'block_medium_and_above' | 'block_only_high';
}

/**
 * Result from image generation
 */
export interface ImageGenerationResult {
  images: string[]; // Array of base64-encoded images or URLs
  mimeType: string;
  error?: string;
}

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
}

/**
 * Process the @image_1 reference in a prompt by incorporating the reference image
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
  // The actual image will be passed separately to the API
  const processedPrompt = prompt.replace(
    /@image_1/g,
    referenceImage.description || 'the provided reference image'
  );

  return { processedPrompt, hasReference: true };
}

/**
 * Generate images using Gemini 3 (Imagen 3)
 *
 * Uses the Gemini API's image generation capabilities to create images
 * based on the provided prompt. Supports reference images for style/content matching.
 *
 * @param input - Generation parameters including prompt and optional reference image
 * @returns Promise resolving to generated image URLs or base64 data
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
  } = input;

  // Check if API key is configured
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return {
      images: [],
      mimeType: 'image/png',
      error: 'GOOGLE_API_KEY environment variable is not set',
    };
  }

  try {
    // Dynamic import to handle cases where package isn't installed
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);

    // Process any @image_1 references in the prompt
    const { processedPrompt, hasReference } = processImageReferences(prompt, referenceImage);

    // Build the full prompt
    let fullPrompt = processedPrompt;
    if (negativePrompt) {
      fullPrompt += `\n\nAvoid: ${negativePrompt}`;
    }

    // Add aspect ratio to prompt
    fullPrompt += `\n\nAspect ratio: ${aspectRatio}`;

    console.log(`[ImageService] Generating ${count} images with prompt: ${fullPrompt.substring(0, 100)}...`);
    console.log(`[ImageService] Has reference image: ${hasReference}`);

    // Use Gemini's imagen-3 model for image generation
    const model = genAI.getGenerativeModel({
      model: 'imagen-3.0-generate-002', // Imagen 3 Fast model
    });

    const images: string[] = [];

    // Generate multiple images (Imagen generates one at a time)
    for (let i = 0; i < count; i++) {
      try {
        let result;

        if (hasReference && referenceImage) {
          // Include reference image in the generation request
          result = await model.generateContent([
            {
              inlineData: {
                mimeType: referenceImage.mimeType,
                data: referenceImage.base64,
              },
            },
            { text: `Using the provided image as reference: ${fullPrompt}` },
          ]);
        } else {
          result = await model.generateContent(fullPrompt);
        }

        const response = result.response;
        const candidates = response.candidates;

        if (candidates && candidates.length > 0) {
          const parts = candidates[0].content.parts;
          for (const part of parts) {
            if ('inlineData' in part && part.inlineData) {
              // Image is returned as base64
              const imageData = part.inlineData.data;
              if (imageData) {
                images.push(`data:${part.inlineData.mimeType};base64,${imageData}`);
              }
            }
          }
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
 * This is a convenience wrapper that handles beat-specific requirements
 * including proper aspect ratio for video frames.
 *
 * @param beatPrompt - The image prompt from the beat
 * @param referenceImage - Optional reference image (product/logo from Step 3)
 * @returns Promise resolving to 3 image options
 */
export async function generateBeatImages(
  beatPrompt: string,
  referenceImage?: GenerateImagesInput['referenceImage']
): Promise<ImageGenerationResult> {
  return generateImages({
    prompt: beatPrompt,
    count: 3,
    aspectRatio: '16:9', // Video frame aspect ratio
    referenceImage,
  });
}

/**
 * Check if Gemini API is configured
 */
export function isGeminiConfigured(): boolean {
  return !!process.env.GOOGLE_API_KEY;
}
