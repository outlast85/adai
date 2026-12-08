import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { withStrictRateLimit } from '@/lib/middleware/rate-limit';
import { validateImagesArray } from '@/lib/image-validation/server-image-validator';
import { getOrCreateSession, setSessionCookie } from '@/lib/session';
import type { ImageUpload, CameraControlPreset, AdvancedCameraControl } from '@/lib/types';

interface GenerateVideoRequest {
  prompt: string;
  options?: {
    duration?: 5 | 10 | 20 | 30;
    aspectRatio?: '16:9' | '9:16' | '1:1';
    negativePrompt?: string;
    cfgScale?: number;
    images?: ImageUpload[];
    cameraControl?: CameraControlPreset;
    advancedCameraControl?: AdvancedCameraControl;
  };
}

// Demo video URL for mock mode
const MOCK_VIDEO_URL = 'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4';

async function handlePost(request: NextRequest) {
  try {
    // Get or create session for job ownership tracking
    const sessionId = getOrCreateSession(request);

    const body = (await request.json()) as GenerateVideoRequest;
    const { prompt, options } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    const images = options?.images;
    const useMockVideos = process.env.USE_MOCK_VIDEOS === 'true';

    // Log video generation request details
    console.log('[Video API] Generation request:', {
      promptLength: prompt.length,
      duration: options?.duration,
      aspectRatio: options?.aspectRatio,
      hasImages: images && images.length > 0,
      imageCount: images?.length || 0,
      cameraControl: options?.cameraControl,
      cfgScale: options?.cfgScale,
    });

    // Mock mode: Skip Kling API and create instant mock job
    if (useMockVideos) {
      const jobId = crypto.randomUUID();
      const generationType = (images && images.length > 0) ? 'omni-video' : 'text2video';

      await jobStorage.create({
        id: jobId,
        sessionId,
        klingJobId: `mock-${jobId}`, // Prefix with mock- for stream route to detect
        prompt,
        status: 'completed',
        generationType,
        result: {
          playbackUrl: MOCK_VIDEO_URL,
          duration: options?.duration || 10,
          aspectRatio: options?.aspectRatio || '9:16',
        },
      });

      const response = NextResponse.json({
        jobId,
        status: 'queued', // Return queued so client polls/streams for completion
      });
      setSessionCookie(response, sessionId);
      return response;
    }

    // Real mode: Call Kling API
    const klingService = getKlingService();

    let klingResponse;
    let generationType: 'text2video' | 'omni-video';

    if (images && images.length > 0) {
      // Validate images server-side before processing
      console.log(`[Video API] Validating ${images.length} image(s)...`);
      const validation = await validateImagesArray(images);
      if (!validation.valid) {
        console.error('[Video API] Image validation failed:', validation.errors);
        return NextResponse.json(
          { error: 'Image validation failed', details: validation.errors },
          { status: 400 }
        );
      }
      console.log('[Video API] Image validation passed');

      // Use omni-video API with images
      generationType = 'omni-video';

      // Convert images to Kling format
      // Kling API accepts Base64 data URIs (data:image/...;base64,...)
      const imageList = images.map((img: ImageUpload) => {
        // Ensure we have clean base64 data
        let base64Data = img.base64;

        // Remove data URL prefix if present to get raw base64
        if (base64Data.includes(',')) {
          base64Data = base64Data.split(',')[1];
        }

        // Clean up base64 - remove any whitespace/newlines
        base64Data = base64Data.replace(/\s/g, '');

        // Reconstruct proper data URL
        const imageUrl = `data:${img.mimeType};base64,${base64Data}`;

        console.log(`[Video API] Image: mimeType=${img.mimeType}, base64 length=${base64Data.length}`);

        const type = img.role === 'first_frame' ? 'first_frame' :
                     img.role === 'end_frame' ? 'end_frame' : undefined;
        return {
          image_url: imageUrl,  // Data URL format
          type: type as 'first_frame' | 'end_frame' | undefined,
        };
      });

      klingResponse = await klingService.generateOmniVideo(prompt, {
        duration: options?.duration,
        aspectRatio: options?.aspectRatio,
        negativePrompt: options?.negativePrompt,
        cfgScale: options?.cfgScale,
        cameraControl: options?.cameraControl,
        advancedCameraControl: options?.advancedCameraControl,
        imageList,
      });
    } else {
      // Use text2video API
      generationType = 'text2video';
      klingResponse = await klingService.generateVideo(prompt, {
        duration: options?.duration,
        aspectRatio: options?.aspectRatio,
        negativePrompt: options?.negativePrompt,
        cfgScale: options?.cfgScale,
        cameraControl: options?.cameraControl,
        advancedCameraControl: options?.advancedCameraControl,
      });
    }

    // Store job in persistent storage with session ownership
    const jobId = crypto.randomUUID();
    await jobStorage.create({
      id: jobId,
      sessionId, // Track which session owns this job
      klingJobId: klingResponse.jobId,
      prompt,
      status: 'queued',
      generationType,
    });

    // Create response with session cookie
    const response = NextResponse.json({
      jobId,
      status: 'queued',
    });
    setSessionCookie(response, sessionId);
    return response;
  } catch (error) {
    console.error('Video generation API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Strict rate limit: 10 requests per hour (video generation is very expensive)
export const POST = withStrictRateLimit(handlePost);
