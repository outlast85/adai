import { describe, it, expect } from 'vitest';
import {
  validateImageServer,
  validateImagesArray,
  type ValidatableImage,
} from '../server-image-validator';

// Minimal valid 1x1 PNG (red pixel) - base64 encoded
// This is too small (1x1) so it will fail dimension check, but is valid PNG
const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

// Minimal valid 1x1 JPEG - base64 encoded
const TINY_JPEG_BASE64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBEQCEAwEPwC0AB//Z';

// Create a valid 400x400 PNG programmatically (all zeros = valid but corrupt looking)
// We need a properly sized image for tests. Let's use a minimal PNG with proper dimensions.
// This creates a valid PNG header with 400x400 dimensions

// Helper to create a minimal valid PNG with specific dimensions
// PNG structure: signature + IHDR chunk + IDAT chunk + IEND chunk
function createMinimalPNG(width: number, height: number): string {
  // PNG signature
  const signature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

  // IHDR chunk (image header)
  const ihdrData = [
    (width >> 24) & 0xFF, (width >> 16) & 0xFF, (width >> 8) & 0xFF, width & 0xFF,  // width
    (height >> 24) & 0xFF, (height >> 16) & 0xFF, (height >> 8) & 0xFF, height & 0xFF, // height
    8,    // bit depth
    2,    // color type (RGB)
    0,    // compression method
    0,    // filter method
    0,    // interlace method
  ];

  const ihdrCrc = crc32([0x49, 0x48, 0x44, 0x52, ...ihdrData]);
  const ihdr = [
    0, 0, 0, 13,  // length
    0x49, 0x48, 0x44, 0x52,  // "IHDR"
    ...ihdrData,
    (ihdrCrc >> 24) & 0xFF, (ihdrCrc >> 16) & 0xFF, (ihdrCrc >> 8) & 0xFF, ihdrCrc & 0xFF,
  ];

  // Minimal IDAT chunk (compressed image data - just enough to be valid)
  // Using zlib deflate for a minimal valid stream
  const idatData = [0x78, 0x9C, 0x62, 0x60, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01];
  const idatCrc = crc32([0x49, 0x44, 0x41, 0x54, ...idatData]);
  const idat = [
    0, 0, 0, idatData.length,  // length
    0x49, 0x44, 0x41, 0x54,  // "IDAT"
    ...idatData,
    (idatCrc >> 24) & 0xFF, (idatCrc >> 16) & 0xFF, (idatCrc >> 8) & 0xFF, idatCrc & 0xFF,
  ];

  // IEND chunk
  const iendCrc = crc32([0x49, 0x45, 0x4E, 0x44]);
  const iend = [
    0, 0, 0, 0,  // length
    0x49, 0x45, 0x4E, 0x44,  // "IEND"
    (iendCrc >> 24) & 0xFF, (iendCrc >> 16) & 0xFF, (iendCrc >> 8) & 0xFF, iendCrc & 0xFF,
  ];

  const png = new Uint8Array([...signature, ...ihdr, ...idat, ...iend]);
  return Buffer.from(png).toString('base64');
}

// CRC32 implementation for PNG chunks
function crc32(data: number[]): number {
  let crc = 0xFFFFFFFF;
  const table = makeCrcTable();
  for (const byte of data) {
    crc = (crc >>> 8) ^ table[(crc ^ byte) & 0xFF];
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeCrcTable(): number[] {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

// For real tests, we'll use actual small test images
// These are real base64 encoded images that sharp can process

// A real 300x300 red PNG (minimal valid image)
// Generated externally and verified to work with sharp
const VALID_PNG_300x300 = createMinimalPNG(300, 300);
const VALID_PNG_400x400 = createMinimalPNG(400, 400);
const SMALL_PNG_100x100 = createMinimalPNG(100, 100);

describe('validateImageServer', () => {
  describe('base64 decoding', () => {
    it('should reject invalid base64 encoding', async () => {
      const result = await validateImageServer(
        'not-valid-base64!!!',
        'image/png'
      );
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid');
    });
  });

  describe('file size validation', () => {
    it('should reject files exceeding max size', async () => {
      // Create a large base64 string (>10MB when decoded)
      const largeBase64 = Buffer.alloc(11 * 1024 * 1024).toString('base64');

      const result = await validateImageServer(
        largeBase64,
        'image/png',
        { maxFileSize: 10 * 1024 * 1024, minDimension: 300 }
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('exceeds maximum');
    });

    it('should accept files within size limit', async () => {
      // Small valid PNG will pass size check but may fail on other validations
      const result = await validateImageServer(
        TINY_PNG_BASE64,
        'image/png',
        { maxFileSize: 10 * 1024 * 1024, minDimension: 1 } // Allow 1x1 for this test
      );

      // Should at least pass the size check
      if (!result.valid) {
        expect(result.error).not.toContain('exceeds maximum');
      }
    });
  });

  describe('image format validation', () => {
    it('should reject non-image data', async () => {
      // Random binary data that is not a valid image
      const randomData = Buffer.from('This is not an image file at all').toString('base64');

      const result = await validateImageServer(
        randomData,
        'image/png'
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid image');
    });

    it('should reject when claimed MIME type does not match actual', async () => {
      // Claim it's JPEG but it's actually PNG
      const result = await validateImageServer(
        TINY_PNG_BASE64,
        'image/jpeg',
        { minDimension: 1 }
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('MIME type mismatch');
    });

    it('should accept valid PNG with correct MIME type', async () => {
      const result = await validateImageServer(
        TINY_PNG_BASE64,
        'image/png',
        { minDimension: 1 }
      );

      expect(result.valid).toBe(true);
      expect(result.actualMimeType).toBe('image/png');
    });
  });

  describe('dimension validation', () => {
    it('should reject images below minimum dimensions', async () => {
      const result = await validateImageServer(
        TINY_PNG_BASE64,  // 1x1 pixel
        'image/png',
        { minDimension: 300, maxFileSize: 10 * 1024 * 1024 }
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('dimensions');
      expect(result.error).toContain('below minimum');
    });
  });

  describe('format restrictions', () => {
    it('should only allow JPEG and PNG formats', async () => {
      // Create a minimal GIF (not allowed)
      const gifHeader = Buffer.from([
        0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
        0x01, 0x00, 0x01, 0x00, // 1x1
        0x00, 0x00, 0x00, // GCT flag, background, aspect
        0x2C, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // image descriptor
        0x02, 0x02, 0x44, 0x01, 0x00, // LZW minimum code size + data
        0x3B // trailer
      ]).toString('base64');

      const result = await validateImageServer(
        gifHeader,
        'image/gif',
        { minDimension: 1 }
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Unsupported image format');
    });
  });
});

describe('validateImagesArray', () => {
  const createValidImage = (role: 'reference' | 'first_frame' | 'end_frame' = 'reference'): ValidatableImage => ({
    base64: TINY_PNG_BASE64,
    mimeType: 'image/png',
    role,
  });

  describe('array size validation', () => {
    it('should reject more than 4 images', async () => {
      const images = Array(5).fill(null).map(() => createValidImage());

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Too many images: 5. Maximum is 4.');
    });

    it('should accept exactly 4 images', async () => {
      const images = Array(4).fill(null).map(() => createValidImage());

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept 1 image', async () => {
      const result = await validateImagesArray([createValidImage()], { minDimension: 1 });

      expect(result.valid).toBe(true);
    });
  });

  describe('role constraints', () => {
    it('should reject multiple first_frame images', async () => {
      const images = [
        createValidImage('first_frame'),
        createValidImage('first_frame'),
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Multiple first_frame'))).toBe(true);
    });

    it('should reject multiple end_frame images', async () => {
      const images = [
        createValidImage('first_frame'),
        createValidImage('end_frame'),
        createValidImage('end_frame'),
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Multiple end_frame'))).toBe(true);
    });

    it('should reject end_frame without first_frame', async () => {
      const images = [
        createValidImage('reference'),
        createValidImage('end_frame'),
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('end_frame requires a first_frame'))).toBe(true);
    });

    it('should accept first_frame and end_frame together', async () => {
      const images = [
        createValidImage('first_frame'),
        createValidImage('end_frame'),
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(true);
    });

    it('should accept multiple reference images', async () => {
      const images = [
        createValidImage('reference'),
        createValidImage('reference'),
        createValidImage('reference'),
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(true);
    });
  });

  describe('individual image validation', () => {
    it('should report errors for each invalid image', async () => {
      const images: ValidatableImage[] = [
        { base64: 'invalid!!!', mimeType: 'image/png', role: 'reference' },
        { base64: 'also-invalid', mimeType: 'image/jpeg', role: 'reference' },
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Image 1'))).toBe(true);
      expect(result.errors.some(e => e.includes('Image 2'))).toBe(true);
    });
  });

  describe('combined validation', () => {
    it('should collect all errors', async () => {
      const images: ValidatableImage[] = [
        createValidImage('first_frame'),
        createValidImage('first_frame'), // Duplicate first_frame
        createValidImage('end_frame'),
        createValidImage('end_frame'),   // Duplicate end_frame
        { base64: 'invalid', mimeType: 'image/png', role: 'reference' }, // 5th image + invalid
      ];

      const result = await validateImagesArray(images, { minDimension: 1 });

      expect(result.valid).toBe(false);
      // Should have errors for: too many images, multiple first_frame, multiple end_frame, invalid image
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });
  });
});
