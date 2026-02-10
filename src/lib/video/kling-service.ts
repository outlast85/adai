// Kling AI Video & Image Generation Service (Server-side only)
import * as jwt from 'jsonwebtoken';

interface KlingGenerateResponse {
  jobId: string;
  status: string;
}

interface OmniVideoImage {
  image_url: string;  // URL or data URL (data:image/...;base64,...)
  type?: 'first_frame' | 'end_frame';
}

interface VideoGenerationOptions {
  duration?: number;
  aspectRatio?: string;
  cfgScale?: number;
  negativePrompt?: string;
  cameraControl?: string;
  advancedCameraControl?: Record<string, number>;
}

interface OmniVideoOptions extends VideoGenerationOptions {
  mode?: 'std' | 'pro';
  imageList: OmniVideoImage[];
  negativePrompt?: string;
}

interface KlingStatusResponse {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  progress?: number;
  error?: string;
}

// Image generation types
interface ImageGenerationOptions {
  prompt: string;
  negativePrompt?: string;
  aspectRatio?: '16:9' | '9:16' | '1:1' | '3:2' | '2:3' | '4:3' | '3:4';
  referenceImages?: Array<{
    base64: string;
    mimeType: string;
  }>;
  count?: number;
}

interface KlingImageResponse {
  taskId: string;
  status: string;
}

interface KlingImageStatusResponse {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  images?: string[]; // Base64 encoded images or URLs
  error?: string;
}

export class KlingService {
  private accessKey: string;
  private secretKey: string;
  private endpoint: string;
  private tokenCache: { token: string; expiresAt: number } | null = null;

  constructor() {
    const accessKey = process.env.KLING_ACCESS_KEY;
    const secretKey = process.env.KLING_SECRET_KEY;
    const endpoint = process.env.KLING_API_ENDPOINT || 'https://api.klingai.com/v1';

    if (!accessKey || !secretKey) {
      throw new Error('KLING_ACCESS_KEY and KLING_SECRET_KEY environment variables are required');
    }

    this.accessKey = accessKey;
    this.secretKey = secretKey;
    this.endpoint = endpoint;
  }

  /**
   * Generate JWT token for Kling API authentication
   * Token expires in 30 minutes, cached with 5 minute refresh buffer
   */
  private generateJWT(): string {
    const now = Math.floor(Date.now() / 1000);

    // Return cached token if still valid (with 5 minute buffer before expiry)
    if (this.tokenCache && now < this.tokenCache.expiresAt - 300) {
      return this.tokenCache.token;
    }

    const expiresAt = now + 1800; // 30 minutes from now
    const payload = {
      iss: this.accessKey,      // Issuer = Access Key
      exp: expiresAt,           // Expires in 30 minutes
      nbf: now - 5,             // Valid from 5 seconds ago
    };

    const token = jwt.sign(payload, this.secretKey, {
      algorithm: 'HS256',
      header: { alg: 'HS256', typ: 'JWT' }
    });

    // Cache the token
    this.tokenCache = { token, expiresAt };
    return token;
  }

  /**
   * Get authorization headers with fresh JWT token
   */
  private getAuthHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.generateJWT()}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Convert old image syntax <<<image_N>>> to new @image_N format
   */
  private convertImageSyntax(prompt: string): string {
    return prompt.replace(/<<<image_(\d+)>>>/g, '@image_$1');
  }

  async generateVideo(
    prompt: string,
    options: VideoGenerationOptions = {}
  ): Promise<KlingGenerateResponse> {
    const convertedPrompt = this.convertImageSyntax(prompt);
    const duration = options.duration ?? 10;

    // Use 'pro' mode for videos longer than 10 seconds (Kling requirement)
    const mode = duration > 10 ? 'pro' : 'std';

    const requestBody: Record<string, unknown> = {
      model: 'kling-v2-master',
      prompt: convertedPrompt,
      negative_prompt: options.negativePrompt || 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
      duration,
      fps: 24,
      aspect_ratio: options.aspectRatio || '9:16',
      style: 'cinematic',
      motion_strength: 0.7,
      camera_movement: 'slow_dolly_in',
      quality: 'ultra',
      guidance_scale: 7.5,
    };

    console.log('[KLING API] Text2Video Request:', {
      endpoint: `${this.endpoint}/videos/text2video`,
      body: requestBody,
    });

    const response = await fetch(`${this.endpoint}/videos/text2video`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      let errorMessage = `Kling API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    console.log('[KLING API] Text2Video Response:', data);

    return {
      jobId: data.data?.task_id || data.task_id || data.id,
      status: data.data?.task_status || data.status || 'queued',
    };
  }

  async generateOmniVideo(
    prompt: string,
    options: OmniVideoOptions
  ): Promise<KlingGenerateResponse> {
    const convertedPrompt = this.convertImageSyntax(prompt);
    const duration = options.duration ?? 10;

    // Use 'pro' mode for videos longer than 10 seconds (Kling requirement)
    const mode = options.mode || (duration > 10 ? 'pro' : 'std');

    const requestBody: Record<string, unknown> = {
      model: 'kling-v2-master',
      prompt: convertedPrompt,
      negative_prompt: options.negativePrompt || 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
      duration,
      fps: 24,
      aspect_ratio: options.aspectRatio || '9:16',
      style: 'cinematic',
      motion_strength: 0.7,
      camera_movement: 'slow_dolly_in',
      quality: 'ultra',
      guidance_scale: 7.5,
      image_list: options.imageList,
    };

    console.log('[KLING API] Omni-Video Request:', {
      endpoint: `${this.endpoint}/videos/omni-video`,
      body: {
        ...requestBody,
        // Truncate base64 image data for readability
        image_list: options.imageList.map((img) => ({
          type: img.type,
          image_url_length: img.image_url.length,
          image_url_preview: img.image_url.substring(0, 50) + '...',
        })),
      },
    });

    const response = await fetch(`${this.endpoint}/videos/omni-video`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      let errorMessage = `Kling API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    console.log('[KLING API] Omni-Video Response:', data);

    return {
      jobId: data.data?.task_id || data.task_id || data.id,
      status: data.data?.task_status || data.status || 'queued',
    };
  }

  async checkStatus(jobId: string): Promise<KlingStatusResponse> {
    const response = await fetch(`${this.endpoint}/videos/text2video/${jobId}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      let errorMessage = `Kling API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    const taskData = data.data || data;
    const status = taskData.task_status || taskData.status;

    // Normalize status
    let normalizedStatus: KlingStatusResponse['status'];
    switch (status) {
      case 'submitted':
      case 'pending':
        normalizedStatus = 'queued';
        break;
      case 'processing':
      case 'running':
        normalizedStatus = 'processing';
        break;
      case 'succeed':
      case 'completed':
      case 'success':
        normalizedStatus = 'completed';
        break;
      default:
        normalizedStatus = status === 'failed' ? 'failed' : 'processing';
    }

    return {
      status: normalizedStatus,
      videoUrl: taskData.task_result?.videos?.[0]?.url || taskData.video_url,
      progress: taskData.progress,
      error: taskData.task_status_msg || taskData.error,
    };
  }

  async checkOmniVideoStatus(jobId: string): Promise<KlingStatusResponse> {
    const response = await fetch(`${this.endpoint}/videos/omni-video/${jobId}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      let errorMessage = `Kling API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    const taskData = data.data || data;
    const status = taskData.task_status || taskData.status;

    // Normalize status
    let normalizedStatus: KlingStatusResponse['status'];
    switch (status) {
      case 'submitted':
      case 'pending':
        normalizedStatus = 'queued';
        break;
      case 'processing':
      case 'running':
        normalizedStatus = 'processing';
        break;
      case 'succeed':
      case 'completed':
      case 'success':
        normalizedStatus = 'completed';
        break;
      default:
        normalizedStatus = status === 'failed' ? 'failed' : 'processing';
    }

    return {
      status: normalizedStatus,
      videoUrl: taskData.task_result?.videos?.[0]?.url || taskData.video_url,
      progress: taskData.progress,
      error: taskData.task_status_msg || taskData.error,
    };
  }

  async downloadVideo(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download video: ${response.status}`);
    }
    return response.arrayBuffer();
  }

  // ==================== IMAGE GENERATION ====================

  /**
   * Map aspect ratio to Kling image dimensions
   */
  private getImageDimensions(aspectRatio: string): { width: number; height: number } {
    switch (aspectRatio) {
      case '16:9':
        return { width: 1360, height: 768 };
      case '9:16':
        return { width: 768, height: 1360 };
      case '1:1':
        return { width: 1024, height: 1024 };
      case '3:2':
        return { width: 1248, height: 832 };
      case '2:3':
        return { width: 832, height: 1248 };
      case '4:3':
        return { width: 1168, height: 880 };
      case '3:4':
        return { width: 880, height: 1168 };
      default:
        return { width: 1360, height: 768 }; // Default to 16:9
    }
  }

  /**
   * Generate images using Kling AI text-to-image API
   * Supports reference images for visual continuity
   */
  async generateImage(options: ImageGenerationOptions): Promise<KlingImageResponse> {
    const { prompt, negativePrompt, aspectRatio = '16:9', referenceImages, count = 1 } = options;
    const dimensions = this.getImageDimensions(aspectRatio);

    // Build request body
    const requestBody: Record<string, unknown> = {
      model_name: 'kling-v1',
      prompt,
      negative_prompt: negativePrompt || 'blurry, low quality, distorted, bad lighting, watermark',
      n: count,
      ...dimensions,
    };

    // Add reference images if provided (for visual continuity)
    if (referenceImages && referenceImages.length > 0) {
      // Kling API accepts reference images as base64 data URLs
      requestBody.image = referenceImages.map((img) => {
        // Ensure proper data URL format
        if (img.base64.startsWith('data:')) {
          return img.base64;
        }
        return `data:${img.mimeType};base64,${img.base64}`;
      });
      // When using reference images, increase image fidelity for better continuity
      requestBody.image_fidelity = 0.7;
    }

    console.log('[KLING API] Image Generation Request:', {
      endpoint: `${this.endpoint}/images/generations`,
      prompt: prompt.substring(0, 100) + '...',
      hasReferenceImages: referenceImages && referenceImages.length > 0,
      referenceCount: referenceImages?.length || 0,
      dimensions,
      count,
    });

    const response = await fetch(`${this.endpoint}/images/generations`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      let errorMessage = `Kling Image API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    console.log('[KLING API] Image Generation Response:', {
      taskId: data.data?.task_id,
      status: data.data?.task_status,
    });

    return {
      taskId: data.data?.task_id || data.task_id || data.id,
      status: data.data?.task_status || data.status || 'queued',
    };
  }

  /**
   * Check the status of an image generation task
   */
  async checkImageStatus(taskId: string): Promise<KlingImageStatusResponse> {
    const response = await fetch(`${this.endpoint}/images/generations/${taskId}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      let errorMessage = `Kling Image API error: ${response.status}`;
      try {
        const err = await response.json();
        errorMessage = err.message || err.error || errorMessage;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) errorMessage = `${errorMessage}: ${text.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    const taskData = data.data || data;
    const status = taskData.task_status || taskData.status;

    // Normalize status
    let normalizedStatus: KlingImageStatusResponse['status'];
    switch (status) {
      case 'submitted':
      case 'pending':
        normalizedStatus = 'queued';
        break;
      case 'processing':
      case 'running':
        normalizedStatus = 'processing';
        break;
      case 'succeed':
      case 'completed':
      case 'success':
        normalizedStatus = 'completed';
        break;
      default:
        normalizedStatus = status === 'failed' ? 'failed' : 'processing';
    }

    // Extract images from result
    let images: string[] | undefined;
    if (normalizedStatus === 'completed') {
      const taskResult = taskData.task_result || taskData.result;
      if (taskResult?.images) {
        images = taskResult.images.map((img: { url?: string; base64?: string }) => {
          if (img.url) return img.url;
          if (img.base64) return `data:image/png;base64,${img.base64}`;
          return '';
        }).filter(Boolean);
      }
    }

    return {
      status: normalizedStatus,
      images,
      error: taskData.task_status_msg || taskData.error,
    };
  }

  /**
   * Generate images and wait for completion (polling)
   * Returns base64 data URLs of generated images
   */
  async generateImagesWithPolling(
    options: ImageGenerationOptions,
    maxAttempts = 60,
    pollInterval = 2000
  ): Promise<string[]> {
    // Start the generation task
    const { taskId } = await this.generateImage(options);

    // Poll for completion
    let attempts = 0;
    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));
      attempts++;

      const status = await this.checkImageStatus(taskId);

      if (status.status === 'completed' && status.images) {
        console.log(`[KLING API] Image generation completed after ${attempts} polls`);
        return status.images;
      }

      if (status.status === 'failed') {
        throw new Error(status.error || 'Image generation failed');
      }

      console.log(`[KLING API] Image generation status: ${status.status} (attempt ${attempts}/${maxAttempts})`);
    }

    throw new Error('Image generation timed out');
  }
}

let instance: KlingService | null = null;
export function getKlingService(): KlingService {
  if (!instance) instance = new KlingService();
  return instance;
}
