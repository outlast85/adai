/**
 * Multi-Shot Video Status API
 *
 * Checks the status of a multi-shot video generation job.
 */

import { NextRequest } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { getOrCreateSession } from '@/lib/session';
import { validateJobId } from '@/lib/utils/validation';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { validationError, notFoundError, internalError } from '@/lib/api/error-response';

async function handleGet(
  request: NextRequest,
) {
  try {
    // Extract jobId from URL path
    const url = new URL(request.url);
    const segments = url.pathname.split('/');
    const jobId = segments[segments.length - 1];

    if (!jobId) {
      return validationError('Job ID is required');
    }

    // Validate jobId format
    const validation = validateJobId(jobId);
    if (!validation.valid) {
      return validationError(validation.error || 'Invalid job ID');
    }

    // Get the job from storage
    const job = await jobStorage.get(jobId);
    if (!job) {
      return notFoundError('Job not found');
    }

    // Verify session ownership (return 404 to prevent information leakage)
    const sessionId = getOrCreateSession(request);
    if (job.sessionId && job.sessionId !== sessionId) {
      return notFoundError('Job not found');
    }

    // If already completed or failed, return stored result
    if (job.status === 'completed' && job.result) {
      return Response.json({
        status: 'completed',
        progress: 100,
        videoUrl: job.result.playbackUrl,
      });
    }

    if (job.status === 'failed') {
      return Response.json({
        status: 'failed',
        error: job.errorMessage || 'Video generation failed',
      });
    }

    // Check if this is a mock job
    if (job.klingJobId.startsWith('mock-')) {
      return Response.json({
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
    const updates: Parameters<typeof jobStorage.update>[1] = {
      status: klingStatus.status,
    };

    if (klingStatus.status === 'completed' && klingStatus.videoUrl) {
      updates.result = {
        videoId: job.klingJobId,
        playbackUrl: klingStatus.videoUrl,
        hlsUrl: klingStatus.videoUrl,
        thumbnailUrl: '',
      };
    }

    if (klingStatus.status === 'failed') {
      updates.errorMessage = klingStatus.error;
    }

    await jobStorage.update(jobId, updates);

    return Response.json({
      status: klingStatus.status,
      progress: klingStatus.progress || 0,
      videoUrl: klingStatus.videoUrl,
      error: klingStatus.error,
    });
  } catch (error) {
    console.error('[MultiShot Status API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Status check failed');
  }
}

// Rate limit: 100 requests per minute per IP
export const GET = withRateLimit(handleGet, getRateLimit('multishot-status'));

