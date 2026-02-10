import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { verifySessionOwnership } from '@/lib/session';

// Type declaration for global rate limit storage
declare global {
  // eslint-disable-next-line no-var
  var __statusRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

async function handleGet(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;

    const job = await jobStorage.get(jobId);
    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Verify session ownership (prevents IDOR vulnerability)
    if (!verifySessionOwnership(request, job.sessionId)) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // If already completed or failed, return cached result
    if (job.status === 'completed' || job.status === 'failed') {
      return NextResponse.json({
        status: job.status,
        progress: job.progress,
        result: job.result,
        errorMessage: job.errorMessage,
      });
    }

    // Mock jobs: Should already be completed (created in completed state)
    // This is a fallback in case status is still 'queued'
    if (job.klingJobId.startsWith('mock-')) {
      return NextResponse.json({
        status: 'completed',
        progress: 100,
        result: job.result,
      });
    }

    // Check status with Kling
    const klingService = getKlingService();
    let klingStatus;

    if (job.generationType === 'omni-video') {
      klingStatus = await klingService.checkOmniVideoStatus(job.klingJobId);
    } else {
      klingStatus = await klingService.checkStatus(job.klingJobId);
    }

    // Update job with new status
    const updates: Parameters<typeof jobStorage.update>[1] = {
      status: klingStatus.status,
      progress: klingStatus.progress,
    };

    if (klingStatus.status === 'completed' && klingStatus.videoUrl) {
      updates.klingVideoUrl = klingStatus.videoUrl;
      updates.result = {
        videoId: job.klingJobId,
        playbackUrl: klingStatus.videoUrl,
        hlsUrl: klingStatus.videoUrl,
        thumbnailUrl: '',
      };
    } else if (klingStatus.status === 'failed') {
      updates.errorMessage = klingStatus.error || 'Video generation failed';
    }

    const updatedJob = await jobStorage.update(jobId, updates);

    return NextResponse.json({
      status: updatedJob?.status || klingStatus.status,
      progress: updatedJob?.progress || klingStatus.progress,
      result: updatedJob?.result,
      errorMessage: updatedJob?.errorMessage || klingStatus.error,
    });
  } catch (error) {
    console.error('Video status API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Rate-limited GET handler for video status
 * Limit: 100 requests per minute per IP
 * This prevents status polling abuse while allowing normal usage
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  // Apply rate limiting manually
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ||
             request.headers.get('x-real-ip') ||
             'unknown';

  // Simple in-memory rate limit check (100/min)
  const key = `status:${ip}`;
  const now = Date.now();
  const windowMs = 60 * 1000;
  const limit = 100;

  // Use a simple Map for rate limiting (shared with rate-limit.ts)
  if (!globalThis.__statusRateLimits) {
    globalThis.__statusRateLimits = new Map<string, { count: number; resetAt: number }>();
  }

  const entry = globalThis.__statusRateLimits.get(key);

  if (entry && now < entry.resetAt) {
    if (entry.count >= limit) {
      return NextResponse.json(
        { error: 'Too many requests', retryAfter: Math.ceil((entry.resetAt - now) / 1000) },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': '0',
            'Retry-After': Math.ceil((entry.resetAt - now) / 1000).toString(),
          }
        }
      );
    }
    entry.count++;
  } else {
    globalThis.__statusRateLimits.set(key, { count: 1, resetAt: now + windowMs });
  }

  // Call the actual handler
  const response = await handleGet(request, context);

  // Add rate limit headers
  const current = globalThis.__statusRateLimits.get(key);
  if (current) {
    response.headers.set('X-RateLimit-Limit', limit.toString());
    response.headers.set('X-RateLimit-Remaining', Math.max(0, limit - current.count).toString());
  }

  return response;
}
