/**
 * Image Provider Factory
 *
 * Creates and manages image generation providers.
 * Supports fal.ai and Higgsfield APIs.
 */

import { FalImageProvider } from './fal-provider';
import { HiggsFieldImageProvider } from './higgsfield-provider';
import type {
  ImageProvider,
  ImageProviderType,
  ImageProviderConfig,
  ImageGenerationOptions,
  ImageGenerationResult,
  ImageModel,
} from './types';

// Re-export types
export * from './types';
export { FalImageProvider } from './fal-provider';
export { HiggsFieldImageProvider } from './higgsfield-provider';

// Singleton instances
let falProvider: FalImageProvider | null = null;
let higgsFieldProvider: HiggsFieldImageProvider | null = null;

/**
 * Get or create the fal.ai provider
 */
export function getFalProvider(apiKey?: string): FalImageProvider {
  if (!falProvider) {
    falProvider = new FalImageProvider(apiKey);
  }
  return falProvider;
}

/**
 * Get or create the Higgsfield provider
 */
export function getHiggsFieldProvider(accessKey?: string, secretKey?: string): HiggsFieldImageProvider {
  if (!higgsFieldProvider) {
    higgsFieldProvider = new HiggsFieldImageProvider(accessKey, secretKey);
  }
  return higgsFieldProvider;
}

/**
 * Get a provider by type
 */
export function getImageProvider(type: ImageProviderType, apiKey?: string): ImageProvider {
  switch (type) {
    case 'fal':
      return getFalProvider(apiKey);
    case 'higgsfield':
      return getHiggsFieldProvider(apiKey);
    default:
      throw new Error(`Unknown image provider: ${type}`);
  }
}

/**
 * Get the default/configured provider based on environment
 */
export function getDefaultProvider(): ImageProvider {
  // Check environment variable for preferred provider
  const preferredProvider = process.env.IMAGE_PROVIDER as ImageProviderType | undefined;

  if (preferredProvider) {
    const provider = getImageProvider(preferredProvider);
    if (provider.isConfigured()) {
      return provider;
    }
    console.warn(`[ImageProviders] Preferred provider ${preferredProvider} is not configured, falling back...`);
  }

  // Try providers in order of preference
  const higgsField = getHiggsFieldProvider();
  if (higgsField.isConfigured()) {
    console.log('[ImageProviders] Using Higgsfield provider');
    return higgsField;
  }

  const fal = getFalProvider();
  if (fal.isConfigured()) {
    console.log('[ImageProviders] Using fal.ai provider');
    return fal;
  }

  throw new Error(
    'No image provider configured. Set FAL_KEY or HIGGSFIELD_API_KEY environment variable.'
  );
}

/**
 * Check which providers are available
 */
export function getAvailableProviders(): ImageProviderType[] {
  const available: ImageProviderType[] = [];

  if (getFalProvider().isConfigured()) {
    available.push('fal');
  }

  if (getHiggsFieldProvider().isConfigured()) {
    available.push('higgsfield');
  }

  return available;
}

/**
 * Get the default model for a provider
 */
export function getDefaultModel(provider: ImageProviderType): ImageModel {
  switch (provider) {
    case 'fal':
      return (process.env.FAL_DEFAULT_MODEL as ImageModel) || 'nano-banana-pro';
    case 'higgsfield':
      return (process.env.HIGGSFIELD_DEFAULT_MODEL as ImageModel) || 'kling-3.0';
    default:
      return 'nano-banana-pro';
  }
}

/**
 * Generate an image using the specified or default provider
 */
export async function generateImage(
  options: ImageGenerationOptions,
  config?: Partial<ImageProviderConfig>
): Promise<ImageGenerationResult> {
  const provider = config?.provider
    ? getImageProvider(config.provider, config.apiKey)
    : getDefaultProvider();

  // Set default model if not specified
  if (!options.model) {
    options.model = config?.defaultModel || getDefaultModel(provider.type);
  }

  return provider.generate(options);
}

/**
 * Generate multiple images with visual consistency (shared seed)
 */
export async function generateConsistentImages(
  prompts: string[],
  options: {
    baseSeed?: number;
    aspectRatio?: '16:9' | '9:16' | '1:1';
    style?: string;
    provider?: ImageProviderType;
    model?: ImageModel;
  } = {}
): Promise<Array<ImageGenerationResult & { shotNumber: number }>> {
  const {
    baseSeed,
    aspectRatio = '9:16',
    style,
    provider: providerType,
    model,
  } = options;

  const provider = providerType
    ? getImageProvider(providerType)
    : getDefaultProvider();

  const seed = baseSeed ?? Math.floor(Math.random() * 2147483647);
  const dimensions = getImageDimensions(aspectRatio);

  console.log(`[ImageProviders] Generating ${prompts.length} consistent images:`, {
    provider: provider.type,
    model: model || getDefaultModel(provider.type),
    seed,
    aspectRatio,
  });

  const results: Array<ImageGenerationResult & { shotNumber: number }> = [];

  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    const shotNumber = i + 1;

    // Enhance prompt with style and consistency instructions
    const enhancedPrompt = style
      ? `${prompt}\n\nStyle: ${style}\nVisual consistency: Maintain cohesive color palette, lighting style, and aesthetic.`
      : `${prompt}\n\nVisual consistency: Maintain cohesive color palette, lighting style, and aesthetic.`;

    const result = await provider.generate({
      prompt: enhancedPrompt,
      seed,
      width: dimensions.width,
      height: dimensions.height,
      model,
      numImages: 1,
    });

    results.push({
      ...result,
      shotNumber,
    });

    console.log(`[ImageProviders] Shot ${shotNumber}/${prompts.length} complete`);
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
