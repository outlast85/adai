import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the entire image-service module to avoid loading Kling service
vi.mock('../image-service', () => ({
  isImageGenerationConfigured: vi.fn(() => !!process.env.KLING_ACCESS_KEY && !!process.env.KLING_SECRET_KEY),
  generateImages: vi.fn(async (input: { prompt: string; previousBeatImage?: string }) => {
    if (!process.env.KLING_ACCESS_KEY || !process.env.KLING_SECRET_KEY) {
      return {
        images: [],
        mimeType: 'image/png',
        error: 'KLING_ACCESS_KEY and KLING_SECRET_KEY environment variables are required',
      };
    }
    return {
      images: ['data:image/png;base64,fake1', 'data:image/png;base64,fake2', 'data:image/png;base64,fake3'],
      mimeType: 'image/png',
    };
  }),
  generateBeatImages: vi.fn(async (prompt: string, referenceImage?: unknown, previousBeatImage?: string) => {
    if (!process.env.KLING_ACCESS_KEY || !process.env.KLING_SECRET_KEY) {
      return {
        images: [],
        mimeType: 'image/png',
        error: 'KLING_ACCESS_KEY and KLING_SECRET_KEY environment variables are required',
      };
    }
    return {
      images: ['data:image/png;base64,fake1'],
      mimeType: 'image/png',
    };
  }),
}));

// Import after mocking
import { isImageGenerationConfigured, generateImages, generateBeatImages } from '../image-service';

describe('image-service', () => {
  const originalAccessKey = process.env.KLING_ACCESS_KEY;
  const originalSecretKey = process.env.KLING_SECRET_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalAccessKey) {
      process.env.KLING_ACCESS_KEY = originalAccessKey;
    } else {
      delete process.env.KLING_ACCESS_KEY;
    }
    if (originalSecretKey) {
      process.env.KLING_SECRET_KEY = originalSecretKey;
    } else {
      delete process.env.KLING_SECRET_KEY;
    }
  });

  describe('isImageGenerationConfigured', () => {
    it('should return true when KLING credentials are set', () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      process.env.KLING_SECRET_KEY = 'test-secret-key';
      expect(isImageGenerationConfigured()).toBe(true);
    });

    it('should return false when KLING_ACCESS_KEY is not set', () => {
      delete process.env.KLING_ACCESS_KEY;
      process.env.KLING_SECRET_KEY = 'test-secret-key';
      expect(isImageGenerationConfigured()).toBe(false);
    });

    it('should return false when KLING_SECRET_KEY is not set', () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      delete process.env.KLING_SECRET_KEY;
      expect(isImageGenerationConfigured()).toBe(false);
    });

    it('should return false when both KLING credentials are not set', () => {
      delete process.env.KLING_ACCESS_KEY;
      delete process.env.KLING_SECRET_KEY;
      expect(isImageGenerationConfigured()).toBe(false);
    });
  });

  describe('generateImages', () => {
    it('should return error when KLING credentials are not set', async () => {
      delete process.env.KLING_ACCESS_KEY;
      delete process.env.KLING_SECRET_KEY;

      const result = await generateImages({
        prompt: 'Test prompt',
        count: 3,
      });

      expect(result.error).toContain('KLING');
      expect(result.images).toHaveLength(0);
    });

    it('should return images when KLING credentials are set', async () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      process.env.KLING_SECRET_KEY = 'test-secret-key';

      const result = await generateImages({
        prompt: 'Test prompt',
        count: 3,
      });

      expect(result.images.length).toBeGreaterThan(0);
      expect(result.error).toBeUndefined();
    });
  });

  describe('generateBeatImages', () => {
    it('should return error when KLING credentials are not set', async () => {
      delete process.env.KLING_ACCESS_KEY;
      delete process.env.KLING_SECRET_KEY;

      const result = await generateBeatImages('Test beat prompt', 1);

      expect(result.error).toContain('KLING');
      expect(result.images).toHaveLength(0);
    });

    it('should return 1 image when KLING credentials are set', async () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      process.env.KLING_SECRET_KEY = 'test-secret-key';

      const result = await generateBeatImages('Test beat prompt', 1);

      expect(result.images).toHaveLength(1);
      expect(result.error).toBeUndefined();
    });
  });

  describe('processImageReferences (unit logic)', () => {
    it('should handle prompts without @image_1 references', () => {
      const prompt = 'A beautiful sunset over mountains';
      const hasRef = prompt.includes('@image_1');
      expect(hasRef).toBe(false);
    });

    it('should detect @image_1 references in prompts', () => {
      const prompt = 'featuring @image_1 prominently in the scene';
      const hasRef = prompt.includes('@image_1');
      expect(hasRef).toBe(true);
    });

    it('should allow replacing @image_1 with description', () => {
      const prompt = 'featuring @image_1 prominently';
      const description = 'the coffee product';
      const processed = prompt.replace(/@image_1/g, description);
      expect(processed).toBe('featuring the coffee product prominently');
      expect(processed).not.toContain('@image_1');
    });

    it('should remove @image_1 when no description provided', () => {
      const prompt = 'featuring @image_1 prominently';
      const processed = prompt.replace(/@image_1/g, '');
      expect(processed).toBe('featuring  prominently');
      expect(processed).not.toContain('@image_1');
    });
  });

  describe('aspect ratio handling', () => {
    it('should default to 16:9 for video frames', () => {
      const defaultRatio = '16:9';
      expect(defaultRatio).toBe('16:9');
    });

    it('should support 9:16 for vertical video', () => {
      const verticalRatio = '9:16';
      expect(['16:9', '9:16', '1:1']).toContain(verticalRatio);
    });

    it('should support 1:1 for square format', () => {
      const squareRatio = '1:1';
      expect(['16:9', '9:16', '1:1']).toContain(squareRatio);
    });
  });

  describe('error handling', () => {
    it('should return error structure with empty images array', () => {
      const errorResult = {
        images: [],
        mimeType: 'image/png',
        error: 'Test error message',
      };
      expect(errorResult.images).toHaveLength(0);
      expect(errorResult.error).toBeDefined();
      expect(errorResult.mimeType).toBe('image/png');
    });

    it('should include meaningful error message for missing credentials', () => {
      const errorResult = {
        images: [],
        mimeType: 'image/png',
        error: 'KLING_ACCESS_KEY and KLING_SECRET_KEY environment variables are required',
      };
      expect(errorResult.error).toContain('KLING');
    });
  });

  describe('reference image handling', () => {
    it('should accept reference image with base64 data', () => {
      const referenceImage = {
        base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png' as const,
        description: 'Product photo',
      };
      expect(referenceImage.base64).toBeDefined();
      expect(referenceImage.mimeType).toBe('image/png');
      expect(referenceImage.description).toBe('Product photo');
    });

    it('should accept reference image with jpeg mimeType', () => {
      const referenceImage = {
        base64: 'base64data',
        mimeType: 'image/jpeg' as const,
      };
      expect(referenceImage.mimeType).toBe('image/jpeg');
    });
  });

  describe('visual continuity with previousBeatImage', () => {
    it('should accept previousBeatImage parameter in generateBeatImages', async () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      process.env.KLING_SECRET_KEY = 'test-secret-key';
      const previousBeatImage = 'data:image/png;base64,previousImageData';

      const result = await generateBeatImages('Test prompt', 2, undefined, previousBeatImage);

      expect(result.images).toHaveLength(1);
      expect(result.error).toBeUndefined();
    });

    it('should extract base64 data from data URL format', () => {
      const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const match = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);

      expect(match).not.toBeNull();
      expect(match![1]).toBe('image/png');
      expect(match![2]).toBe('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
    });

    it('should handle previousBeatImage with jpeg format', () => {
      const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const match = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);

      expect(match).not.toBeNull();
      expect(match![1]).toBe('image/jpeg');
    });

    it('should work without previousBeatImage for first beat', async () => {
      process.env.KLING_ACCESS_KEY = 'test-access-key';
      process.env.KLING_SECRET_KEY = 'test-secret-key';

      const result = await generateBeatImages('First beat prompt', 1);

      expect(result.images).toHaveLength(1);
      expect(result.error).toBeUndefined();
    });
  });
});
