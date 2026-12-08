import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { validateJobId } from '@/lib/utils/validation';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;

    // Validate UUID format
    const validation = validateJobId(jobId);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const job = await jobStorage.get(jobId);

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Return cached result if complete/failed
    if (job.status === 'completed' || job.status === 'failed') {
      return NextResponse.json({
        jobId: job.id,
        status: job.status,
        progress: job.progress,
        result: job.result,
        errorMessage: job.errorMessage,
      });
    }

    // Mock Mode: Return instant completion for mock jobs
    if (job.klingJobId.startsWith('mock-')) {
      return NextResponse.json({
        jobId: job.id,
        status: 'completed',
        progress: 100,
        klingReady: true,
        result: job.result
      });
    }

    // Check Kling status using appropriate endpoint based on generation type
    const klingService = getKlingService();
    const klingStatus = job.generationType === 'omni-video'
      ? await klingService.checkOmniVideoStatus(job.klingJobId)
      : await klingService.checkStatus(job.klingJobId);

    // If Kling is complete, use video URL directly
    if (klingStatus.status === 'completed' && klingStatus.videoUrl) {
      // Check if URL is HLS (.m3u8) or direct video (mp4, etc.)
      const isHlsUrl = klingStatus.videoUrl.includes('.m3u8') || klingStatus.videoUrl.includes('/hls/');

      const result = {
        videoId: job.klingJobId,
        playbackUrl: klingStatus.videoUrl,
        // Only set hlsUrl if it's actually an HLS stream, otherwise use playbackUrl for both
        hlsUrl: isHlsUrl ? klingStatus.videoUrl : klingStatus.videoUrl,
        thumbnailUrl: '',
      };

      await jobStorage.update(jobId, {
        status: 'completed',
        progress: 100,
        result,
      });

      return NextResponse.json({
        jobId: job.id,
        status: 'completed',
        progress: 100,
        result,
      });
    }

    // Still processing
    await jobStorage.update(jobId, {
      status: klingStatus.status,
      progress: klingStatus.progress,
      errorMessage: klingStatus.error,
    });

    return NextResponse.json({
      jobId: job.id,
      status: klingStatus.status,
      progress: klingStatus.progress,
      errorMessage: klingStatus.error,
    });
  } catch (error) {
    console.error('Status error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Status check failed' },
      { status: 500 }
    );
  }
}
