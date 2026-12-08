import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { ImageUpload } from '@/lib/types';

// Use vi.hoisted to create mocks that can be referenced in vi.mock
const { mockGenerateVideo, mockGenerateOmniVideo, mockJobStorageSet, mockJobStorageCreate } = vi.hoisted(() => ({
  mockGenerateVideo: vi.fn(),
  mockGenerateOmniVideo: vi.fn(),
  mockJobStorageSet: vi.fn(),
  mockJobStorageCreate: vi.fn(),
}));

// Mock modules before imports
vi.mock('@/lib/video/kling-service', () => ({
  getKlingService: vi.fn(() => ({
    generateVideo: mockGenerateVideo,
    generateOmniVideo: mockGenerateOmniVideo,
  })),
}));

vi.mock('@/lib/storage/job-storage', () => ({
  jobStorage: {
    set: mockJobStorageSet,
    create: mockJobStorageCreate,
  },
}));

vi.mock('@/lib/middleware/rate-limit', () => ({
  withStrictRateLimit: <T extends (...args: unknown[]) => unknown>(handler: T) => handler,
}));

// Import after mocks
import { POST } from '../route';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';

// Helper to create NextRequest
function createRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/video/generate', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

// Helper to create valid image
function createValidImage(overrides: Partial<ImageUpload> = {}): ImageUpload {
  return {
    base64: 'dGVzdGltYWdlZGF0YQ==', // base64 encoded test data
    mimeType: 'image/jpeg',
    fileName: 'test.jpg',
    fileSize: 1024,
    role: 'reference',
    ...overrides,
  };
}

describe('POST /api/video/generate', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    // Ensure mock mode is off by default
    delete process.env.USE_MOCK_VIDEOS;

    // Setup default mock implementations
    mockGenerateVideo.mockResolvedValue({ jobId: 'kling-text2video-123' });
    mockGenerateOmniVideo.mockResolvedValue({ jobId: 'kling-omni-456' });
    mockJobStorageSet.mockResolvedValue({});
    mockJobStorageCreate.mockResolvedValue({});
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('Input validation', () => {
    it('should reject request without prompt', async () => {
      const request = createRequest({});
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Prompt is required');
    });

    it('should reject empty prompt', async () => {
      const request = createRequest({ prompt: '' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Prompt is required');
    });

    it('should reject whitespace-only prompt', async () => {
      const request = createRequest({ prompt: '   ' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Prompt is required');
    });

    it('should reject prompt over 2000 characters', async () => {
      const longPrompt = 'a'.repeat(2001);
      const request = createRequest({ prompt: longPrompt });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Prompt too long (max 2000 chars)');
    });

    it('should accept prompt exactly 2000 characters', async () => {
      const maxPrompt = 'a'.repeat(2000);
      const request = createRequest({ prompt: maxPrompt });
      const response = await POST(request);

      expect(response.status).toBe(200);
    });
  });

  describe('Image validation', () => {
    it('should reject more than 4 images', async () => {
      const images = [
        createValidImage(),
        createValidImage(),
        createValidImage(),
        createValidImage(),
        createValidImage(), // 5th image
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Maximum 4 images allowed');
    });

    it('should reject image with invalid mimeType', async () => {
      const images = [createValidImage({ mimeType: 'image/gif' as 'image/jpeg' })];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid image 1');
    });

    it('should reject image with file size over 10MB', async () => {
      const images = [createValidImage({ fileSize: 11 * 1024 * 1024 })];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid image 1');
      expect(data.error).toContain('File size must be 10MB or less');
    });

    it('should reject image with empty base64', async () => {
      const images = [createValidImage({ base64: '' })];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid image 1');
    });

    it('should reject multiple first_frame images', async () => {
      const images = [
        createValidImage({ role: 'first_frame' }),
        createValidImage({ role: 'first_frame' }),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Only one image can be the first frame');
    });

    it('should reject multiple end_frame images', async () => {
      const images = [
        createValidImage({ role: 'first_frame' }),
        createValidImage({ role: 'end_frame' }),
        createValidImage({ role: 'end_frame' }),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Only one image can be the end frame');
    });

    it('should reject end_frame without first_frame', async () => {
      const images = [
        createValidImage({ role: 'reference' }),
        createValidImage({ role: 'end_frame' }),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('End frame requires a first frame image');
    });

    it('should accept valid images with first_frame and end_frame', async () => {
      const images = [
        createValidImage({ role: 'first_frame' }),
        createValidImage({ role: 'end_frame' }),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);

      expect(response.status).toBe(200);
    });

    it('should accept valid single image', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);

      expect(response.status).toBe(200);
    });

    it('should accept 4 valid reference images', async () => {
      const images = [
        createValidImage(),
        createValidImage(),
        createValidImage(),
        createValidImage(),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);

      expect(response.status).toBe(200);
    });
  });

  describe('Routing to correct Kling API', () => {
    it('should call generateVideo for text-only request', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateVideo).toHaveBeenCalledWith(
        'Test prompt',
        expect.objectContaining({
          duration: 10,
          aspectRatio: '9:16',
        })
      );
      expect(klingService.generateOmniVideo).not.toHaveBeenCalled();
    });

    it('should call generateOmniVideo when images are provided', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateOmniVideo).toHaveBeenCalled();
      expect(klingService.generateVideo).not.toHaveBeenCalled();
    });

    it('should pass imageList to generateOmniVideo', async () => {
      const images = [
        createValidImage({ role: 'first_frame' }),
        createValidImage({ role: 'reference' }),
      ];
      const request = createRequest({ prompt: 'Test prompt', images });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateOmniVideo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          imageList: expect.arrayContaining([
            expect.objectContaining({ type: 'first_frame' }),
            expect.objectContaining({ type: undefined }),
          ]),
        })
      );
    });
  });

  describe('Image reference prepending', () => {
    it('should prepend image references if not in prompt', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'A beautiful sunset', images });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateOmniVideo).toHaveBeenCalledWith(
        expect.stringContaining('@image_1'),
        expect.any(Object)
      );
    });

    it('should prepend multiple image references', async () => {
      const images = [createValidImage(), createValidImage()];
      const request = createRequest({ prompt: 'A beautiful sunset', images });
      await POST(request);

      const klingService = getKlingService();
      const call = (klingService.generateOmniVideo as ReturnType<typeof vi.fn>).mock.calls[0];
      const finalPrompt = call[0] as string;

      expect(finalPrompt).toContain('@image_1');
      expect(finalPrompt).toContain('@image_2');
    });

    it('should not prepend if prompt already contains image references (new syntax)', async () => {
      const images = [createValidImage()];
      const request = createRequest({
        prompt: '@image_1 appears in the scene',
        images,
      });
      await POST(request);

      const klingService = getKlingService();
      const call = (klingService.generateOmniVideo as ReturnType<typeof vi.fn>).mock.calls[0];
      const finalPrompt = call[0] as string;

      // Should not double the reference
      expect(finalPrompt).toBe('@image_1 appears in the scene');
    });

    it('should not prepend if prompt already contains image references (old syntax)', async () => {
      const images = [createValidImage()];
      const request = createRequest({
        prompt: '<<<image_1>>> appears in the scene',
        images,
      });
      await POST(request);

      const klingService = getKlingService();
      const call = (klingService.generateOmniVideo as ReturnType<typeof vi.fn>).mock.calls[0];
      const finalPrompt = call[0] as string;

      // Should not double the reference (old syntax is also recognized)
      expect(finalPrompt).toBe('<<<image_1>>> appears in the scene');
    });

    it('should prepend only missing image references', async () => {
      const images = [createValidImage(), createValidImage()];
      const request = createRequest({
        prompt: '@image_1 appears with another object',
        images,
      });
      await POST(request);

      const klingService = getKlingService();
      const call = (klingService.generateOmniVideo as ReturnType<typeof vi.fn>).mock.calls[0];
      const finalPrompt = call[0] as string;

      // Should prepend image_2 but not image_1
      expect(finalPrompt).toContain('@image_2');
      // Original prompt should be preserved
      expect(finalPrompt).toContain('@image_1 appears with another object');
    });
  });

  describe('Job storage', () => {
    it('should store job with generationType text2video for text-only request', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      await POST(request);

      expect(jobStorage.create).toHaveBeenCalledWith(
        expect.objectContaining({
          generationType: 'text2video',
        })
      );
    });

    it('should store job with generationType omni-video for image request', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      await POST(request);

      expect(jobStorage.create).toHaveBeenCalledWith(
        expect.objectContaining({
          generationType: 'omni-video',
        })
      );
    });

    it('should store the final prompt with image references', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'Original prompt', images });
      await POST(request);

      expect(jobStorage.create).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('@image_1'),
        })
      );
    });
  });

  describe('Mock mode', () => {
    beforeEach(() => {
      process.env.USE_MOCK_VIDEOS = 'true';
    });

    it('should return instant completion in mock mode', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('completed');
      expect(data.message).toContain('Mock video generated instantly');
    });

    it('should mention image count in mock mode message', async () => {
      const images = [createValidImage(), createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(data.message).toContain('2 image(s)');
    });

    it('should store mock job with correct generationType', async () => {
      const images = [createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      await POST(request);

      expect(jobStorage.set).toHaveBeenCalledWith(
        expect.objectContaining({
          generationType: 'omni-video',
          status: 'completed',
        })
      );
    });

    it('should not call Kling API in mock mode', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateVideo).not.toHaveBeenCalled();
      expect(klingService.generateOmniVideo).not.toHaveBeenCalled();
    });
  });

  describe('Response format', () => {
    it('should return jobId and status for text-only request', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      const response = await POST(request);
      const data = await response.json();

      expect(data).toHaveProperty('jobId');
      expect(data).toHaveProperty('status');
      expect(data).toHaveProperty('message');
      expect(data.message).toBe('Video generation started');
    });

    it('should mention image count in response message', async () => {
      const images = [createValidImage(), createValidImage(), createValidImage()];
      const request = createRequest({ prompt: 'Test prompt', images });
      const response = await POST(request);
      const data = await response.json();

      expect(data.message).toBe('Video generation with 3 image(s) started');
    });
  });

  describe('Options handling', () => {
    it('should pass duration option to Kling service', async () => {
      const request = createRequest({
        prompt: 'Test prompt',
        options: { duration: 10 },
      });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateVideo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ duration: 10 })
      );
    });

    it('should pass aspectRatio option to Kling service', async () => {
      const request = createRequest({
        prompt: 'Test prompt',
        options: { aspectRatio: '16:9' },
      });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateVideo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ aspectRatio: '16:9' })
      );
    });

    it('should use default values when options not provided', async () => {
      const request = createRequest({ prompt: 'Test prompt' });
      await POST(request);

      const klingService = getKlingService();
      expect(klingService.generateVideo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          duration: 10,
          aspectRatio: '9:16',
        })
      );
    });
  });
});
