/**
 * Multi-Shot Video Generation API
 *
 * Starts video generation for a single shot in multi-shot mode.
 * Uses Kling AI with the shot's image as first_frame.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { getOrCreateSession, setSessionCookie } from '@/lib/session';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { MultishotGenerateRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError } from '@/lib/api/error-response';

// Demo video URLs for mock mode (3-second clips)
const MOCK_VIDEO_URLS = [
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
];

async function handlePost(request: NextRequest) {
  try {
    // Get or create session
    const sessionId = getOrCreateSession(request);

    const body = await request.json();
    const validated = validateRequest(MultishotGenerateRequestSchema, body);
    if (!validated.success) return validated.response;

    const { shotNumber, prompt, imageUrl, duration = 5, aspectRatio = '9:16' } = validated.data;

    console.log(`[MultiShot Generate API] Starting video generation for shot ${shotNumber}:`, {
      promptLength: prompt.length,
      hasImage: !!imageUrl,
      duration,
      aspectRatio,
    });

    const useMockVideos = process.env.USE_MOCK_VIDEOS === 'true';

    // Generate a unique job ID
    const jobId = `multishot-${shotNumber}-${crypto.randomUUID()}`;

    if (useMockVideos) {
      // Mock mode: Create instant completed job
      await jobStorage.create({
        id: jobId,
        sessionId,
        klingJobId: `mock-${jobId}`,
        prompt,
        status: 'completed',
        generationType: imageUrl ? 'omni-video' : 'text2video',
        result: {
          videoId: jobId,
          playbackUrl: MOCK_VIDEO_URLS[shotNumber - 1] || MOCK_VIDEO_URLS[0],
          hlsUrl: '',
          thumbnailUrl: '',
        },
      });

      const response = NextResponse.json({
        jobId,
        shotNumber,
        status: 'queued',
      });
      setSessionCookie(response, sessionId);
      return response;
    }

    // Real mode: Call Kling API
    const klingService = getKlingService();
    let klingResponse;
    let generationType: 'text2video' | 'omni-video';

    if (imageUrl) {
      // Use omni-video with the Flux image as first_frame
      generationType = 'omni-video';

      // Fetch image and convert to base64 if it's a URL
      let imageData = imageUrl;
      if (imageUrl.startsWith('http')) {
        const imageResponse = await fetch(imageUrl);
        const arrayBuffer = await imageResponse.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString('base64');
        const mimeType = imageResponse.headers.get('content-type') || 'image/png';
        imageData = `data:${mimeType};base64,${base64}`;
      }

      klingResponse = await klingService.generateOmniVideo(prompt, {
        duration,
        aspectRatio,
        negativePrompt: 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
        imageList: [
          {
            image_url: imageData,
            type: 'first_frame',
          },
        ],
      });
    } else {
      // Use text2video
      generationType = 'text2video';
      klingResponse = await klingService.generateVideo(prompt, {
        duration,
        aspectRatio,
        negativePrompt: 'blurry, low quality, distorted, bad lighting, watermark, text, logo',
      });
    }

    // Store job
    await jobStorage.create({
      id: jobId,
      sessionId,
      klingJobId: klingResponse.jobId,
      prompt,
      status: 'queued',
      generationType,
    });

    console.log(`[MultiShot Generate API] Shot ${shotNumber} job created:`, jobId);

    const response = NextResponse.json({
      jobId,
      shotNumber,
      status: 'queued',
    });
    setSessionCookie(response, sessionId);
    return response;
  } catch (error) {
    console.error('[MultiShot Generate API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Video generation failed');
  }
}

// Strict rate limit: 10 requests per hour (very expensive)
export const POST = withRateLimit(handlePost, getRateLimit('multishot-generate'));
