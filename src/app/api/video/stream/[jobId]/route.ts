import { NextRequest } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { validateJobId } from '@/lib/utils/validation';
import { verifySessionOwnership } from '@/lib/session';

/**
 * SSE endpoint for real-time video generation status updates.
 *
 * Polls Kling API internally and streams status updates to the client.
 * Supports both text2video and omni-video generation types.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  // Validate UUID format
  const validation = validateJobId(jobId);
  if (!validation.valid) {
    return new Response(`data: ${JSON.stringify({ type: 'error', message: validation.error })}\n\n`, {
      status: 400,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }

  const job = await jobStorage.get(jobId);

  if (!job) {
    return new Response(`data: ${JSON.stringify({ type: 'error', message: 'Job not found' })}\n\n`, {
      status: 404,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }

  // Verify session ownership (prevents IDOR vulnerability)
  if (!verifySessionOwnership(request, job.sessionId)) {
    return new Response(`data: ${JSON.stringify({ type: 'error', message: 'Job not found' })}\n\n`, {
      status: 404,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let timeoutId: NodeJS.Timeout | null = null;
      let cancelled = false;

      const send = (data: object) => {
        if (!cancelled) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        }
      };

      // Detect client disconnect
      request.signal.addEventListener('abort', () => {
        cancelled = true;
        if (timeoutId) clearTimeout(timeoutId);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });

      // Already complete
      if (job.status === 'completed' && job.result) {
        send({ type: 'completed', video: job.result });
        controller.close();
        return;
      }

      // Already failed
      if (job.status === 'failed') {
        send({ type: 'error', message: job.errorMessage || 'Generation failed' });
        controller.close();
        return;
      }

      // Mock Mode: Send instant completion for mock jobs
      if (job.klingJobId.startsWith('mock-')) {
        send({
          type: 'completed',
          message: 'Mock video ready (demo mode)',
          video: job.result
        });
        controller.close();
        return;
      }

      const klingService = getKlingService();
      let polls = 0;
      const maxPolls = 120; // 10 min max

      const poll = async () => {
        if (cancelled) return; // Exit if cancelled

        try {
          if (++polls > maxPolls) {
            await jobStorage.update(jobId, { status: 'failed', errorMessage: 'Timeout' });
            send({ type: 'error', message: 'Generation timed out' });
            controller.close();
            return;
          }

          const currentJob = await jobStorage.get(jobId);
          if (!currentJob) {
            send({ type: 'error', message: 'Job not found' });
            controller.close();
            return;
          }

          // Use appropriate endpoint based on generation type
          const klingStatus = currentJob.generationType === 'omni-video'
            ? await klingService.checkOmniVideoStatus(currentJob.klingJobId)
            : await klingService.checkStatus(currentJob.klingJobId);

          send({
            type: 'status',
            status: klingStatus.status === 'completed' ? 'uploading' : klingStatus.status,
            progress: klingStatus.progress,
          });

          await jobStorage.update(jobId, {
            status: klingStatus.status === 'completed' ? 'uploading' : klingStatus.status,
            progress: klingStatus.progress,
            klingVideoUrl: klingStatus.videoUrl,
          });

          if (klingStatus.status === 'completed' && klingStatus.videoUrl) {
            // Check if URL is HLS (.m3u8) or direct video
            const isHlsUrl = klingStatus.videoUrl.includes('.m3u8') || klingStatus.videoUrl.includes('/hls/');

            // Use Kling's video URL directly
            const result = {
              videoId: currentJob.klingJobId,
              playbackUrl: klingStatus.videoUrl,
              hlsUrl: isHlsUrl ? klingStatus.videoUrl : klingStatus.videoUrl, // Same URL, player will detect format
              thumbnailUrl: '', // Kling doesn't provide thumbnails
            };

            await jobStorage.update(jobId, {
              status: 'completed',
              progress: 100,
              result,
            });

            send({ type: 'completed', video: result });
            controller.close();
            return;
          }

          if (klingStatus.status === 'failed') {
            await jobStorage.update(jobId, {
              status: 'failed',
              errorMessage: klingStatus.error || 'Generation failed',
            });
            send({ type: 'error', message: klingStatus.error || 'Generation failed' });
            controller.close();
            return;
          }

          if (!cancelled) {
            timeoutId = setTimeout(poll, 5000);
          }
        } catch (err) {
          console.error('Poll error:', err);
          send({ type: 'error', message: err instanceof Error ? err.message : 'Unknown error' });
          controller.close();
        }
      };

      poll();
    },
    cancel() {
      // Called when client closes connection
      // (cleanup already handled by abort listener)
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
