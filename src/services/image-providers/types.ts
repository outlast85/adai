/**
 * Image Provider Abstraction Types
 *
 * Defines the common interface for image generation providers
 * (fal.ai, Higgsfield, etc.)
 */

/**
 * Supported image generation providers
 */
export type ImageProviderType = 'fal' | 'higgsfield';

/**
 * Available models for each provider
 */
export type FalModel = 'flux-dev' | 'flux-pro' | 'flux-schnell' | 'nano-banana-pro' | 'recraft-v3' | 'kling-v3';
export type HiggsFieldModel = 'kling-3.0' | 'nano' | 'banana-pro';
export type ImageModel = FalModel | HiggsFieldModel;

/**
 * Common image generation options
 */
export interface ImageGenerationOptions {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  seed?: number;
  numImages?: number;
  /** Provider-specific model selection */
  model?: ImageModel;
  /** Guidance scale / CFG scale */
  guidanceScale?: number;
  /** Number of inference steps */
  steps?: number;
}

/**
 * Generated image result
 */
export interface GeneratedImage {
  url: string;
  width: number;
  height: number;
  contentType: string;
}

/**
 * Result from image generation
 */
export interface ImageGenerationResult {
  images: GeneratedImage[];
  seed: number;
  prompt: string;
  provider: ImageProviderType;
  model: string;
}

/**
 * Image provider interface
 */
export interface ImageProvider {
  /** Provider type identifier */
  readonly type: ImageProviderType;

  /** Check if provider is configured */
  isConfigured(): boolean;

  /** Get available models for this provider */
  getAvailableModels(): ImageModel[];

  /** Generate an image */
  generate(options: ImageGenerationOptions): Promise<ImageGenerationResult>;
}

/**
 * Provider configuration
 */
export interface ImageProviderConfig {
  /** Which provider to use */
  provider: ImageProviderType;
  /** Default model for the provider */
  defaultModel?: ImageModel;
  /** API key override (uses env var if not provided) */
  apiKey?: string;
}
