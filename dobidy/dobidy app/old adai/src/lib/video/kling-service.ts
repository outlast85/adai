// Kling AI Video Generation Service (Server-side only)
import * as jwt from 'jsonwebtoken';
import { withTiming } from '@/lib/monitoring/timing';

interface KlingGenerateResponse {
  jobId: string;
  status: string;
}

interface OmniVideoImage {
  image_url: string;
  type?: 'first_frame' | 'end_frame';
}

interface OmniVideoOptions {
  duration?: number;
  aspectRatio?: string;
  mode?: 'std' | 'pro';
  imageList: OmniVideoImage[];
  negativePrompt?: string;
  cfgScale?: number;
}

interface KlingStatusResponse {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  progress?: number;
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
    options: { duration?: number; aspectRatio?: string; negativePrompt?: string; cfgScale?: number } = {}
  ): Promise<KlingGenerateResponse> {
    const convertedPrompt = this.convertImageSyntax(prompt);
    const requestBody = {
      prompt: convertedPrompt,
      duration: options.duration ?? 10,
      aspect_ratio: options.aspectRatio || '9:16',
      mode: 'std',
      negative_prompt: options.negativePrompt || '',
      cfg_scale: options.cfgScale ?? 0.5,
    };

    console.log('[KLING API] Text2Video Request:', {
      endpoint: `${this.endpoint}/videos/text2video`,
      body: requestBody,
    });

    const response = await withTiming('kling.api.text2video', () =>
      fetch(`${this.endpoint}/videos/text2video`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(requestBody),
      })
    );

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
    const requestBody = {
      prompt: convertedPrompt,
      duration: options.duration ?? 10,
      aspect_ratio: options.aspectRatio || '9:16',
      mode: options.mode || 'std',
      image_list: options.imageList,
      negative_prompt: options.negativePrompt || '',
      cfg_scale: options.cfgScale ?? 0.5,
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

    const response = await withTiming('kling.api.omniVideo', () =>
      fetch(`${this.endpoint}/videos/omni-video`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(requestBody),
      })
    );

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
    const response = await withTiming('kling.api.checkStatus', () =>
      fetch(`${this.endpoint}/videos/text2video/${jobId}`, {
        headers: this.getAuthHeaders(),
      })
    );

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
    const response = await withTiming('kling.api.checkOmniStatus', () =>
      fetch(`${this.endpoint}/videos/omni-video/${jobId}`, {
        headers: this.getAuthHeaders(),
      })
    );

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
}

let instance: KlingService | null = null;
export function getKlingService(): KlingService {
  if (!instance) instance = new KlingService();
  return instance;
}
