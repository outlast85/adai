import { NextRequest, NextResponse } from 'next/server';
import {
  generateBeats,
  type ImageContext,
} from '@/services/beats-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import type { Scenario } from '@/lib/types';

// Increase max duration for beat generation (involves OpenAI calls)
export const maxDuration = 120; // 2 minutes

interface GenerateBeatsRequest {
  scenario: Scenario;
  imageContext?: ImageContext;
}

async function handlePost(request: NextRequest) {
  try {
    const body = (await request.json()) as GenerateBeatsRequest;
    const { scenario, imageContext } = body;

    if (!scenario) {
      return NextResponse.json(
        { error: 'Scenario is required' },
        { status: 400 }
      );
    }

    if (!scenario.id || !scenario.sceneDescription) {
      return NextResponse.json(
        { error: 'Scenario must have id and sceneDescription' },
        { status: 400 }
      );
    }

    const beatsResponse = await generateBeats({
      scenario,
      imageContext,
    });

    return NextResponse.json(beatsResponse);
  } catch (error) {
    console.error('Beats API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Rate limit: 30 requests per 15 minutes (beat generation is moderately expensive)
export const POST = withRateLimit(handlePost, {
  limit: 30,
  window: 15 * 60 * 1000,
});
