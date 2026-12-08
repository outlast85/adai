/**
 * Higgsfield Image Provider
 *
 * Uses Higgsfield API for image generation.
 * Supports Kling 3.0, Nano, and Banana Pro models.
 *
 * Authentication: Uses API Key + Secret for JWT-style auth
 */

import type {
  ImageProvider,
  ImageGenerationOptions,
  ImageGenerationResult,
  HiggsFieldModel,
  ImageModel,
} from './types';

// Higgsfield API endpoints
const HIGGSFIELD_API_BASE = process.env.HIGGSFIELD_API_ENDPOINT || 'https://api.higgsfield.ai/v1';

// Model identifiers for Higgsfield API
const HIGGSFIELD_MODEL_IDS: Record<HiggsFieldModel, string> = {
  'kling-3.0': 'kling-3.0',
  'nano': 'nano',
  'banana-pro': 'banana-pro',
};

// Default parameters per model
const MODEL_DEFAULTS: Record<HiggsFieldModel, { steps: number; guidance: number }> = {
  'kling-3.0': { steps: 30, guidance: 7.5 },
  'nano': { steps: 20, guidance: 5.0 },
  'banana-pro': { steps: 25, guidance: 7.0 },
};

/**
 * Higgsfield API response types
 */
interface HiggsFieldImageResponse {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  images?: Array<{
    url: string;
    width: number;
    height: number;
  }>;
  seed?: number;
  error?: string;
}

/**
 * Generate JWT token for Higgsfield API authentication
 */
async function generateHiggsFieldToken(accessKey: string, secretKey: string): Promise<string> {
  // Import jose for JWT signing (similar to Kling auth)
  const { SignJWT } = await import('jose');

  const now = Math.floor(Date.now() / 1000);
  const exp = now + 1800; // 30 minutes expiry

  const token = await new SignJWT({
    iss: accessKey,
    iat: now,
    exp,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .sign(new TextEncoder().encode(secretKey));

  return token;
}

/**
 * Higgsfield Image Provider implementation
 */
export class HiggsFieldImageProvider implements ImageProvider {
  readonly type = 'higgsfield' as const;
  private accessKey: string | null = null;
  private secretKey: string | null = null;
  private cachedToken: string | null = null;
  private tokenExpiry: number = 0;

  constructor(accessKey?: string, secretKey?: string) {
    this.accessKey = accessKey || process.env.HIGGSFIELD_ACCESS_KEY || null;
    this.secretKey = secretKey || process.env.HIGGSFIELD_SECRET_KEY || null;
  }

  /**
   * Get or refresh the auth token
   */
  private async getAuthToken(): Promise<string> {
    if (!this.accessKey || !this.secretKey) {
      throw new Error('Higgsfield credentials not configured');
    }

    const now = Math.floor(Date.now() / 1000);

    // Return cached token if still valid (with 5 min buffer)
    if (this.cachedToken && this.tokenExpiry > now + 300) {
      return this.cachedToken;
    }

    // Generate new token
    this.cachedToken = await generateHiggsFieldToken(this.accessKey, this.secretKey);
    this.tokenExpiry = now + 1800;

    return this.cachedToken;
  }

  isConfigured(): boolean {
    return !!(this.accessKey && this.secretKey);
  }

  getAvailableModels(): ImageModel[] {
    return ['kling-3.0', 'nano', 'banana-pro'];
  }

  async generate(options: ImageGenerationOptions): Promise<ImageGenerationResult> {
    if (!this.isConfigured()) {
      throw new Error('Higgsfield is not configured. Set HIGGSFIELD_ACCESS_KEY and HIGGSFIELD_SECRET_KEY environment variables.');
    }

    const authToken = await this.getAuthToken();

    const model = (options.model as HiggsFieldModel) || 'kling-3.0';
    const modelId = HIGGSFIELD_MODEL_IDS[model];
    const defaults = MODEL_DEFAULTS[model];

    if (!modelId) {
      throw new Error(`Unknown Higgsfield model: ${model}`);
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

    console.log(`[HiggsFieldProvider] Generating image with ${model}:`, {
      promptLength: prompt.length,
      width,
      height,
      seed: seed ?? 'random',
      numImages,
    });

    try {
      // Start generation job
      const createResponse = await fetch(`${HIGGSFIELD_API_BASE}/images/generate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          prompt,
          negative_prompt: negativePrompt,
          width,
          height,
          seed,
          num_images: numImages,
          guidance_scale: guidanceScale,
          num_inference_steps: steps,
        }),
      });

      if (!createResponse.ok) {
        const errorText = await createResponse.text();
        throw new Error(`Higgsfield API error: ${createResponse.status} - ${errorText}`);
      }

      const createResult = await createResponse.json() as HiggsFieldImageResponse;
      console.log('[HiggsFieldProvider] Job created:', createResult.id);

      // Poll for completion
      const result = await this.pollForCompletion(createResult.id);

      if (!result.images || result.images.length === 0) {
        throw new Error('No images returned from Higgsfield');
      }

      console.log('[HiggsFieldProvider] Generation complete:', {
        imageCount: result.images.length,
        seed: result.seed,
      });

      return {
        images: result.images.map((img) => ({
          url: img.url,
          width: img.width,
          height: img.height,
          contentType: 'image/png',
        })),
        seed: result.seed || seed || Math.floor(Math.random() * 2147483647),
        prompt,
        provider: 'higgsfield',
        model,
      };
    } catch (error) {
      console.error('[HiggsFieldProvider] Generation failed:', error);
      throw error;
    }
  }

  /**
   * Poll for job completion
   */
  private async pollForCompletion(
    jobId: string,
    maxAttempts = 60,
    intervalMs = 2000
  ): Promise<HiggsFieldImageResponse> {
    const authToken = await this.getAuthToken();

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const response = await fetch(`${HIGGSFIELD_API_BASE}/images/${jobId}`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to check job status: ${response.status}`);
      }

      const result = await response.json() as HiggsFieldImageResponse;

      if (result.status === 'completed') {
        return result;
      }

      if (result.status === 'failed') {
        throw new Error(result.error || 'Image generation failed');
      }

      console.log(`[HiggsFieldProvider] Job ${jobId} status: ${result.status}, attempt ${attempt + 1}/${maxAttempts}`);
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    throw new Error('Timeout waiting for image generation');
  }
}
