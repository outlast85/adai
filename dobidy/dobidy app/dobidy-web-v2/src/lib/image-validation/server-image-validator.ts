import sharp from 'sharp';
import type { ImageRole } from '@/lib/schemas';

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  width?: number;
  height?: number;
  actualMimeType?: string;
}

export interface ArrayValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ValidatableImage {
  base64: string;
  mimeType: string;
  role?: ImageRole;
}

interface ValidationOptions {
  maxFileSize: number;      // Max decoded size in bytes
  minDimension: number;     // Min width/height in pixels
}

const DEFAULT_OPTIONS: ValidationOptions = {
  maxFileSize: 10 * 1024 * 1024, // 10MB
  minDimension: 300,             // 300x300 minimum
};

/**
 * Maps sharp format strings to MIME types
 */
function formatToMimeType(format: string): string {
  const mimeMap: Record<string, string> = {
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    tiff: 'image/tiff',
  };
  return mimeMap[format] || `image/${format}`;
}

/**
 * Validates a single image on the server.
 *
 * Steps:
 * 1. Decode base64 to buffer
 * 2. Check decoded size against maxFileSize
 * 3. Use sharp to get actual format and dimensions
 * 4. Verify claimed MIME matches actual
 * 5. Check dimensions >= minDimension
 */
export async function validateImageServer(
  base64Data: string,
  claimedMimeType: string,
  options: Partial<ValidationOptions> = {}
): Promise<ImageValidationResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // 1. Decode base64 to buffer
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Data, 'base64');
  } catch {
    return {
      valid: false,
      error: 'Invalid base64 encoding',
    };
  }

  // 2. Check decoded size
  if (buffer.length > opts.maxFileSize) {
    return {
      valid: false,
      error: `File size (${Math.round(buffer.length / 1024 / 1024 * 100) / 100}MB) exceeds maximum (${opts.maxFileSize / 1024 / 1024}MB)`,
    };
  }

  // 3. Use sharp to get actual format and dimensions
  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    return {
      valid: false,
      error: 'Invalid image file or corrupted data',
    };
  }

  if (!metadata.format || !metadata.width || !metadata.height) {
    return {
      valid: false,
      error: 'Could not determine image format or dimensions',
    };
  }

  const actualMimeType = formatToMimeType(metadata.format);

  // 4. Verify claimed MIME matches actual
  // Normalize both for comparison (jpeg vs jpg)
  const normalizedClaimed = claimedMimeType.toLowerCase().replace('image/jpg', 'image/jpeg');
  const normalizedActual = actualMimeType.toLowerCase();

  if (normalizedClaimed !== normalizedActual) {
    return {
      valid: false,
      error: `MIME type mismatch: claimed ${claimedMimeType}, actual ${actualMimeType}`,
      actualMimeType,
      width: metadata.width,
      height: metadata.height,
    };
  }

  // 5. Check dimensions
  if (metadata.width < opts.minDimension || metadata.height < opts.minDimension) {
    return {
      valid: false,
      error: `Image dimensions (${metadata.width}x${metadata.height}) below minimum (${opts.minDimension}x${opts.minDimension})`,
      actualMimeType,
      width: metadata.width,
      height: metadata.height,
    };
  }

  // 6. Verify it's an allowed format (only JPEG and PNG)
  if (normalizedActual !== 'image/jpeg' && normalizedActual !== 'image/png') {
    return {
      valid: false,
      error: `Unsupported image format: ${actualMimeType}. Only JPEG and PNG are allowed.`,
      actualMimeType,
      width: metadata.width,
      height: metadata.height,
    };
  }

  return {
    valid: true,
    actualMimeType,
    width: metadata.width,
    height: metadata.height,
  };
}

/**
 * Validates an array of images with role constraints.
 *
 * Checks:
 * 1. Max 4 images
 * 2. Only 1 first_frame allowed
 * 3. Only 1 end_frame allowed
 * 4. end_frame requires first_frame
 * 5. Each individual image passes validation
 */
export async function validateImagesArray(
  images: ValidatableImage[],
  options: Partial<ValidationOptions> = {}
): Promise<ArrayValidationResult> {
  const errors: string[] = [];

  // 1. Check max images (don't return early - collect all errors)
  if (images.length > 4) {
    errors.push(`Too many images: ${images.length}. Maximum is 4.`);
  }

  // 2. Check role constraints
  const roles = images.map(img => img.role || 'reference');
  const firstFrameCount = roles.filter(r => r === 'first_frame').length;
  const endFrameCount = roles.filter(r => r === 'end_frame').length;

  if (firstFrameCount > 1) {
    errors.push(`Multiple first_frame images not allowed. Found: ${firstFrameCount}`);
  }

  if (endFrameCount > 1) {
    errors.push(`Multiple end_frame images not allowed. Found: ${endFrameCount}`);
  }

  // 3. end_frame requires first_frame
  if (endFrameCount > 0 && firstFrameCount === 0) {
    errors.push('end_frame requires a first_frame image');
  }

  // 4. Validate each image
  const validationPromises = images.map(async (img, index) => {
    const result = await validateImageServer(img.base64, img.mimeType, options);
    if (!result.valid) {
      return `Image ${index + 1}: ${result.error}`;
    }
    return null;
  });

  const imageErrors = await Promise.all(validationPromises);
  const filteredImageErrors = imageErrors.filter((e): e is string => e !== null);
  errors.push(...filteredImageErrors);

  return {
    valid: errors.length === 0,
    errors,
  };
}
