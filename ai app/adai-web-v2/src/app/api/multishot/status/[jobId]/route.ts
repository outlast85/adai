/**
 * Multi-Shot Video Status API
 *
 * Checks the status of a multi-shot video generation job.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { getOrCreateSession } from '@/lib/session';

interface RouteParams {
  params: Promise<{ jobId: string }>;
}

export async function GET(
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

    // Get the job from storage
    const job = await jobStorage.get(jobId);
    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Verify session ownership
    const sessionId = getOrCreateSession(request);
    if (job.sessionId !== sessionId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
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
