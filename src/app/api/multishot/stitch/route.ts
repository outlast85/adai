/**
 * Multi-Shot Video Stitch API
 *
 * Validates video URLs for multi-shot stitching.
 * Actual stitching happens client-side using FFmpeg WebAssembly.
 */

import { NextRequest } from 'next/server';
import { MultishotStitchRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { validationError, internalError } from '@/lib/api/error-response';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = validateRequest(MultishotStitchRequestSchema, body);
    if (!validated.success) return validated.response;

    const { videoUrls, clipDurations, crossfadeDuration = 0.5 } = validated.data;

    // Validate all URLs are accessible
    for (let i = 0; i < videoUrls.length; i++) {
      const url = videoUrls[i];
      try {
        const response = await fetch(url, { method: 'HEAD' });
        if (!response.ok) {
          return validationError(`Video ${i + 1} is not accessible`, { status: response.status });
        }
      } catch {
        return validationError(`Video ${i + 1} URL is invalid or inaccessible`);
      }
    }

    console.log('[MultiShot Stitch API] Validation passed:', {
      videoCount: videoUrls.length,
      clipDurations,
      crossfadeDuration,
    });

    // Calculate expected final duration
    const totalClipDuration = clipDurations
      ? clipDurations.reduce((sum, d) => sum + d, 0)
      : videoUrls.length * 3;
    const totalCrossfadeTime = (videoUrls.length - 1) * crossfadeDuration;
    const estimatedDuration = totalClipDuration - totalCrossfadeTime;

    // Return validation success - actual stitching happens client-side
    return Response.json({
      success: true,
      message: 'Validation passed. Proceed with client-side stitching.',
      videoCount: videoUrls.length,
      estimatedDuration,
      videoUrls,
      clipDurations: clipDurations || videoUrls.map(() => 3),
      crossfadeDuration,
    });
  } catch (error) {
    console.error('[MultiShot Stitch API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Stitch validation failed');
  }
}
