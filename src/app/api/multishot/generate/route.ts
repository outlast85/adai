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

interface GenerateVideoRequest {
  shotNumber: number;
  prompt: string;
  imageUrl?: string;
  duration?: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
}

// Demo video URLs for mock mode (3-second clips)
const MOCK_VIDEO_URLS = [
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
  'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4',
];

export async function POST(request: NextRequest) {
  try {
    // Get or create session
    const sessionId = getOrCreateSession(request);

    const body = (await request.json()) as GenerateVideoRequest;
    const { shotNumber, prompt, imageUrl, duration = 5, aspectRatio = '9:16' } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    if (!shotNumber || shotNumber < 1 || shotNumber > 4) {
      return NextResponse.json(
        { error: 'Shot number must be between 1 and 4' },
        { status: 400 }
      );
    }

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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Video generation failed' },
      { status: 500 }
    );
  }
}
