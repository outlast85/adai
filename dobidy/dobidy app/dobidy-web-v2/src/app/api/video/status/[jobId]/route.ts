import { NextRequest } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { verifySessionOwnership } from '@/lib/session';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { notFoundError, internalError } from '@/lib/api/error-response';

async function handleGet(
  request: NextRequest,
) {
  try {
    // Extract jobId from URL path
    const url = new URL(request.url);
    const segments = url.pathname.split('/');
    const jobId = segments[segments.length - 1];

    const job = await jobStorage.get(jobId);
    if (!job) {
      return notFoundError('Job not found');
    }

    // Verify session ownership (prevents IDOR vulnerability)
    if (!verifySessionOwnership(request, job.sessionId)) {
      return notFoundError('Job not found');
    }

    // If already completed or failed, return cached result
    if (job.status === 'completed' || job.status === 'failed') {
      return Response.json({
        status: job.status,
        progress: job.progress,
        result: job.result,
        errorMessage: job.errorMessage,
      });
    }

    // Mock jobs: Should already be completed (created in completed state)
    if (job.klingJobId.startsWith('mock-')) {
      return Response.json({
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

    return Response.json({
      status: updatedJob?.status || klingStatus.status,
      progress: updatedJob?.progress || klingStatus.progress,
      result: updatedJob?.result,
      errorMessage: updatedJob?.errorMessage || klingStatus.error,
    });
  } catch (error) {
    console.error('Video status API error:', error);
    return internalError(error instanceof Error ? error.message : 'Internal server error');
  }
}

// Rate limit: 100 requests per minute per IP
export const GET = withRateLimit(handleGet, getRateLimit('video-status'));

