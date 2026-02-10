/**
 * Multi-Shot Video Status API
 *
 * Checks the status of a multi-shot video generation job.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { getOrCreateSession } from '@/lib/session';
import { validateJobId } from '@/lib/utils/validation';

// Type declaration for global rate limit storage
declare global {
  // eslint-disable-next-line no-var
  var __multishotStatusRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

interface RouteParams {
  params: Promise<{ jobId: string }>;
}

async function handleGet(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { jobId } = await params;

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      );
    }

    // Validate jobId format
    const validation = validateJobId(jobId);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Get the job from storage
    const job = await jobStorage.get(jobId);
    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Verify session ownership (return 404 to prevent information leakage)
    const sessionId = getOrCreateSession(request);
    if (job.sessionId && job.sessionId !== sessionId) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // If already completed or failed, return stored result
    if (job.status === 'completed' && job.result) {
      return NextResponse.json({
        status: 'completed',
        progress: 100,
        videoUrl: job.result.playbackUrl,
      });
    }

    if (job.status === 'failed') {
      return NextResponse.json({
        status: 'failed',
        error: job.errorMessage || 'Video generation failed',
      });
    }

    // Check if this is a mock job
    if (job.klingJobId.startsWith('mock-')) {
      // Mock jobs complete instantly
      return NextResponse.json({
        status: 'completed',
        progress: 100,
        videoUrl: job.result?.playbackUrl,
      });
    }

    // Check Kling API for status
    const klingService = getKlingService();
    const klingStatus = job.generationType === 'omni-video'
      ? await klingService.checkOmniVideoStatus(job.klingJobId)
      : await klingService.checkStatus(job.klingJobId);

    // Update job in storage
    const updatedJob = {
      ...job,
      status: klingStatus.status,
      ...(klingStatus.status === 'completed' && klingStatus.videoUrl
        ? {
            result: {
              playbackUrl: klingStatus.videoUrl,
              duration: 5,
              aspectRatio: '9:16',
            },
          }
        : {}),
      ...(klingStatus.status === 'failed'
        ? { errorMessage: klingStatus.error }
        : {}),
    };
    await jobStorage.update(jobId, updatedJob);

    return NextResponse.json({
      status: klingStatus.status,
      progress: klingStatus.progress || 0,
      videoUrl: klingStatus.videoUrl,
      error: klingStatus.error,
    });
  } catch (error) {
    console.error('[MultiShot Status API] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Status check failed' },
      { status: 500 }
    );
  }
}

/**
 * Rate-limited GET handler for multishot video status
 * Limit: 100 requests per minute per IP
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ||
             request.headers.get('x-real-ip') ||
             'unknown';

  const key = `multishot-status:${ip}`;
  const now = Date.now();
  const windowMs = 60 * 1000;
  const limit = 100;

  if (!globalThis.__multishotStatusRateLimits) {
    globalThis.__multishotStatusRateLimits = new Map<string, { count: number; resetAt: number }>();
  }

  const entry = globalThis.__multishotStatusRateLimits.get(key);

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
    globalThis.__multishotStatusRateLimits.set(key, { count: 1, resetAt: now + windowMs });
  }

  const response = await handleGet(request, context);

  const current = globalThis.__multishotStatusRateLimits.get(key);
  if (current) {
    response.headers.set('X-RateLimit-Limit', limit.toString());
    response.headers.set('X-RateLimit-Remaining', Math.max(0, limit - current.count).toString());
  }

  return response;
}
