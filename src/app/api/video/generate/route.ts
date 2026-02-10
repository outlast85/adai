import { NextRequest, NextResponse } from 'next/server';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage } from '@/lib/storage/job-storage';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { validateImagesArray } from '@/lib/image-validation/server-image-validator';
import { getOrCreateSession, setSessionCookie } from '@/lib/session';
import { GenerateVideoRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { validationError, internalError } from '@/lib/api/error-response';
import type { ImageUpload } from '@/lib/types';

// Demo video URL for mock mode
const MOCK_VIDEO_URL = 'https://videos.pexels.com/video-files/3571264/3571264-uhd_1440_2560_30fps.mp4';

async function handlePost(request: NextRequest) {
  try {
    // Get or create session for job ownership tracking
    const sessionId = getOrCreateSession(request);

    const body = await request.json();
    const validated = validateRequest(GenerateVideoRequestSchema, body);
    if (!validated.success) return validated.response;

    const { prompt, options } = validated.data;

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
        klingJobId: `mock-${jobId}`,
        prompt,
        status: 'completed',
        generationType,
        result: {
          videoId: jobId,
          playbackUrl: MOCK_VIDEO_URL,
          hlsUrl: MOCK_VIDEO_URL,
          thumbnailUrl: '',
        },
      });

      const response = NextResponse.json({
        jobId,
        status: 'queued',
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
      const imageValidation = await validateImagesArray(images);
      if (!imageValidation.valid) {
        console.error('[Video API] Image validation failed:', imageValidation.errors);
        return validationError('Image validation failed', imageValidation.errors);
      }
      console.log('[Video API] Image validation passed');

      // Use omni-video API with images
      generationType = 'omni-video';

      // Convert images to Kling format
      const imageList = images.map((img: ImageUpload) => {
        let base64Data = img.base64;
        if (base64Data.includes(',')) {
          base64Data = base64Data.split(',')[1];
        }
        base64Data = base64Data.replace(/\s/g, '');
        const imageUrl = `data:${img.mimeType};base64,${base64Data}`;

        console.log(`[Video API] Image: mimeType=${img.mimeType}, base64 length=${base64Data.length}`);

        const type = img.role === 'first_frame' ? 'first_frame' :
                     img.role === 'end_frame' ? 'end_frame' : undefined;
        return {
          image_url: imageUrl,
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
      sessionId,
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
    return internalError(error instanceof Error ? error.message : 'Internal server error');
  }
}

// Strict rate limit: 10 requests per hour (video generation is very expensive)
export const POST = withRateLimit(handlePost, getRateLimit('video-generate'));
