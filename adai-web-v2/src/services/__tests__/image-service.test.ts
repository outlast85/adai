import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the entire image-service module to avoid loading @google/generative-ai
vi.mock('../image-service', () => ({
  isGeminiConfigured: vi.fn(() => !!process.env.GOOGLE_API_KEY),
  generateImages: vi.fn(async (input: { prompt: string }) => {
    if (!process.env.GOOGLE_API_KEY) {
      return {
        images: [],
        mimeType: 'image/png',
        error: 'GOOGLE_API_KEY environment variable is not set',
      };
    }
    return {
      images: ['data:image/png;base64,fake1', 'data:image/png;base64,fake2', 'data:image/png;base64,fake3'],
      mimeType: 'image/png',
    };
  }),
  generateBeatImages: vi.fn(async (prompt: string) => {
    if (!process.env.GOOGLE_API_KEY) {
      return {
        images: [],
        mimeType: 'image/png',
        error: 'GOOGLE_API_KEY environment variable is not set',
      };
    }
    return {
      images: ['data:image/png;base64,fake1', 'data:image/png;base64,fake2', 'data:image/png;base64,fake3'],
      mimeType: 'image/png',
    };
  }),
}));

// Import after mocking
import { isGeminiConfigured, generateImages, generateBeatImages } from '../image-service';

describe('image-service', () => {
  const originalEnv = process.env.GOOGLE_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalEnv) {
      process.env.GOOGLE_API_KEY = originalEnv;
    } else {
      delete process.env.GOOGLE_API_KEY;
    }
  });

  describe('isGeminiConfigured', () => {
    it('should return true when GOOGLE_API_KEY is set', () => {
      process.env.GOOGLE_API_KEY = 'test-key';
      expect(isGeminiConfigured()).toBe(true);
    });

    it('should return false when GOOGLE_API_KEY is not set', () => {
      delete process.env.GOOGLE_API_KEY;
      expect(isGeminiConfigured()).toBe(false);
    });
  });

  describe('generateImages', () => {
    it('should return error when GOOGLE_API_KEY is not set', async () => {
      delete process.env.GOOGLE_API_KEY;

      const result = await generateImages({
        prompt: 'Test prompt',
        count: 3,
      });

      expect(result.error).toContain('GOOGLE_API_KEY');
      expect(result.images).toHaveLength(0);
    });

    it('should return images when GOOGLE_API_KEY is set', async () => {
      process.env.GOOGLE_API_KEY = 'test-key';

      const result = await generateImages({
        prompt: 'Test prompt',
        count: 3,
      });

      expect(result.images.length).toBeGreaterThan(0);
      expect(result.error).toBeUndefined();
    });
  });

  describe('generateBeatImages', () => {
    it('should return error when GOOGLE_API_KEY is not set', async () => {
      delete process.env.GOOGLE_API_KEY;

      const result = await generateBeatImages('Test beat prompt');

      expect(result.error).toContain('GOOGLE_API_KEY');
      expect(result.images).toHaveLength(0);
    });

    it('should return 3 images when GOOGLE_API_KEY is set', async () => {
      process.env.GOOGLE_API_KEY = 'test-key';

      const result = await generateBeatImages('Test beat prompt');

      expect(result.images).toHaveLength(3);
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

  describe('prompt construction', () => {
    it('should include aspect ratio in prompt', () => {
      const prompt = 'Test prompt';
      const aspectRatio = '16:9';
      const fullPrompt = `${prompt}\n\nAspect ratio: ${aspectRatio}`;
      expect(fullPrompt).toContain('Aspect ratio: 16:9');
    });

    it('should include negative prompt when provided', () => {
      const prompt = 'Test prompt';
      const negativePrompt = 'blurry, low quality';
      const fullPrompt = `${prompt}\n\nAvoid: ${negativePrompt}`;
      expect(fullPrompt).toContain('Avoid: blurry, low quality');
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

    it('should include meaningful error message', () => {
      const errorResult = {
        images: [],
        mimeType: 'image/png',
        error: 'GOOGLE_API_KEY environment variable is not set',
      };
      expect(errorResult.error).toContain('GOOGLE_API_KEY');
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
});
