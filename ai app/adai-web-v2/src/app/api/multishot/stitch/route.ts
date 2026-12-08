/**
 * Multi-Shot Video Stitch API
 *
 * Stitches multiple video clips with crossfade transitions using FFmpeg.
 * This endpoint is called client-side after all video clips are generated.
 *
 * Note: This is a thin wrapper - the actual stitching happens client-side
 * using FFmpeg WebAssembly. This endpoint just validates and returns
 * a placeholder response. The real stitching is done in the browser.
 */

import { NextRequest, NextResponse } from 'next/server';

interface StitchRequest {
  videoUrls: string[];
  clipDurations?: number[];
  crossfadeDuration?: number;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as StitchRequest;
    const { videoUrls, clipDurations, crossfadeDuration = 0.5 } = body;

    if (!videoUrls || videoUrls.length < 2) {
      return NextResponse.json(
        { error: 'At least 2 video URLs are required' },
        { status: 400 }
      );
    }

    if (videoUrls.length > 4) {
      return NextResponse.json(
        { error: 'Maximum 4 videos can be stitched' },
        { status: 400 }
      );
    }

    // Validate all URLs are accessible
    for (let i = 0; i < videoUrls.length; i++) {
      const url = videoUrls[i];
      try {
        const response = await fetch(url, { method: 'HEAD' });
        if (!response.ok) {
          return NextResponse.json(
            { error: `Video ${i + 1} is not accessible: ${response.status}` },
            { status: 400 }
          );
        }
      } catch (fetchError) {
        return NextResponse.json(
          { error: `Video ${i + 1} URL is invalid or inaccessible` },
          { status: 400 }
        );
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
    // This response tells the client to proceed with FFmpeg WebAssembly stitching
    return NextResponse.json({
      success: true,
      message: 'Validation passed. Proceed with client-side stitching.',
      videoCount: videoUrls.length,
      estimatedDuration,
      // Pass through the validated parameters
      videoUrls,
      clipDurations: clipDurations || videoUrls.map(() => 3),
      crossfadeDuration,
    });
  } catch (error) {
    console.error('[MultiShot Stitch API] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Stitch validation failed' },
      { status: 500 }
    );
  }
}
