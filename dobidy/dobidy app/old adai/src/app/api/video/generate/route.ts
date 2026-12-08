import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getKlingService } from '@/lib/video/kling-service';
import { jobStorage, type StoredJobInternal } from '@/lib/storage/job-storage';
import { withStrictRateLimit } from '@/lib/middleware/rate-limit';
import { ImageUploadSchema, type ImageUpload } from '@/lib/schemas';
import { withTiming } from '@/lib/monitoring/timing';

// Schema for validating negativePrompt and cfgScale parameters
const VideoParamsSchema = z.object({
  negativePrompt: z.string().max(1000).optional(),
  cfgScale: z.number().min(0).max(1).optional(),
});

const MAX_IMAGES = 4;

async function handler(request: NextRequest) {
  try {
    const { prompt, options, images, negativePrompt, cfgScale } = await request.json();

    if (!prompt?.trim()) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    if (prompt.length > 2000) {
      return NextResponse.json({ error: 'Prompt too long (max 2000 chars)' }, { status: 400 });
    }

    // Validate negativePrompt and cfgScale
    const paramsResult = VideoParamsSchema.safeParse({ negativePrompt, cfgScale });
    if (!paramsResult.success) {
      return NextResponse.json(
        { error: `Invalid parameters: ${paramsResult.error.issues[0]?.message || 'validation failed'}` },
        { status: 400 }
      );
    }
    const validatedParams = paramsResult.data;

    // Validate images array if provided
    const validatedImages: ImageUpload[] = [];
    if (images && Array.isArray(images) && images.length > 0) {
      if (images.length > MAX_IMAGES) {
        return NextResponse.json(
          { error: `Maximum ${MAX_IMAGES} images allowed` },
          { status: 400 }
        );
      }

      // Validate each image
      for (let i = 0; i < images.length; i++) {
        const imageResult = ImageUploadSchema.safeParse(images[i]);
        if (!imageResult.success) {
          return NextResponse.json(
            { error: `Invalid image ${i + 1}: ${imageResult.error.issues[0]?.message || 'validation failed'}` },
            { status: 400 }
          );
        }
        validatedImages.push(imageResult.data);
      }

      // Validate role constraints
      const firstFrameCount = validatedImages.filter(img => img.role === 'first_frame').length;
      const endFrameCount = validatedImages.filter(img => img.role === 'end_frame').length;

      if (firstFrameCount > 1) {
        return NextResponse.json(
          { error: 'Only one image can be the first frame' },
          { status: 400 }
        );
      }

      if (endFrameCount > 1) {
        return NextResponse.json(
          { error: 'Only one image can be the end frame' },
          { status: 400 }
        );
      }

      if (endFrameCount > 0 && firstFrameCount === 0) {
        return NextResponse.json(
          { error: 'End frame requires a first frame image' },
          { status: 400 }
        );
      }
    }

    // Determine generation type based on images presence
    const generationType = validatedImages.length > 0 ? 'omni-video' as const : 'text2video' as const;

    // Prepend image references to prompt if images are provided but not already referenced
    let finalPrompt = prompt.trim();
    if (validatedImages.length > 0) {
      // Build list of missing image references (check both old and new syntax)
      const missingRefs: string[] = [];
      for (let i = 1; i <= validatedImages.length; i++) {
        const newSyntax = `@image_${i}`;
        const oldSyntax = `<<<image_${i}>>>`;
        // If neither old nor new syntax found, add the new syntax reference
        if (!finalPrompt.includes(newSyntax) && !finalPrompt.includes(oldSyntax)) {
          missingRefs.push(newSyntax);
        }
      }

      // Prepend all missing references at once using new @image_N syntax
      if (missingRefs.length > 0) {
        finalPrompt = missingRefs.join(' ') + ' ' + finalPrompt;
      }
    }

    const useMockMode = process.env.USE_MOCK_VIDEOS === 'true';

    // Mock Mode: Generate instant "completed" job with demo video
    if (useMockMode) {
      const jobId = crypto.randomUUID();
      const mockVideoUrl = process.env.MOCK_VIDEO_URL || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      const mockJob: StoredJobInternal = {
        id: jobId,
        klingJobId: `mock-${jobId}`,
        prompt: finalPrompt,
        status: 'completed',
        progress: 100,
        klingVideoUrl: mockVideoUrl,
        result: {
          videoId: `mock-${jobId}`,
          playbackUrl: mockVideoUrl,
          hlsUrl: process.env.MOCK_HLS_URL || 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
          thumbnailUrl: process.env.MOCK_THUMBNAIL_URL || 'https://via.placeholder.com/1280x720.png?text=Demo+Video'
        },
        generationType: generationType,
        createdAt: new Date()
      };

      await jobStorage.set(mockJob);

      return NextResponse.json({
        jobId,
        status: 'completed',
        message: validatedImages.length > 0
          ? `Mock video generated instantly with ${validatedImages.length} image(s) (demo mode)`
          : 'Mock video generated instantly (demo mode)'
      });
    }

    // Real Mode: Use Kling AI for video generation
    const klingService = getKlingService();
    let klingResult;

    if (validatedImages.length > 0) {
      // Image+text generation via Omni-Video API
      const imageList = validatedImages.map(img => {
        const imageType = img.role === 'first_frame' || img.role === 'end_frame'
          ? img.role
          : undefined;
        // Convert base64 to full data URI format for Kling API
        const dataUri = `data:${img.mimeType};base64,${img.base64}`;
        return {
          image_url: dataUri,
          type: imageType,
        };
      });

      klingResult = await withTiming('kling.generateOmniVideo', () =>
        klingService.generateOmniVideo(finalPrompt, {
          duration: options?.duration ?? 10,
          aspectRatio: options?.aspectRatio || '9:16',
          imageList,
          negativePrompt: validatedParams.negativePrompt,
          cfgScale: validatedParams.cfgScale,
        })
      );
    } else {
      // Text-only generation via text2video API
      klingResult = await withTiming('kling.generateVideo', () =>
        klingService.generateVideo(finalPrompt, {
          duration: options?.duration ?? 10,
          aspectRatio: options?.aspectRatio || '9:16',
          negativePrompt: validatedParams.negativePrompt,
          cfgScale: validatedParams.cfgScale,
        })
      );
    }

    const jobId = crypto.randomUUID();
    await jobStorage.create({
      id: jobId,
      klingJobId: klingResult.jobId,
      prompt: finalPrompt,
      status: 'queued',
      generationType: generationType,
    });

    return NextResponse.json({
      jobId,
      status: 'queued',
      message: validatedImages.length > 0
        ? `Video generation with ${validatedImages.length} image(s) started`
        : 'Video generation started',
    });
  } catch (error) {
    console.error('Generate error:', error);
    const message = error instanceof Error ? error.message : 'Generation failed';

    if (message.includes('KLING_API_KEY')) {
      return NextResponse.json({ error: 'Video service not configured' }, { status: 503 });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Apply strict rate limiting (10 req/hour) to video generation
export const POST = withStrictRateLimit(handler);
