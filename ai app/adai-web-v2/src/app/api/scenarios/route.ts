import { NextRequest, NextResponse } from 'next/server';
import {
  generateScenarios,
  type ImageContext,
} from '@/services/scenario-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import type { CreativeBrief, Scenario } from '@/lib/types';

// Increase max duration for scenario generation (involves multiple OpenAI calls)
export const maxDuration = 120; // 2 minutes

interface GenerateScenariosRequest {
  creativeBrief: CreativeBrief;
  feedback?: string;
  previousScenarios?: Scenario[];
  imageContext?: ImageContext;
}

async function handlePost(request: NextRequest) {
  try {
    const body = (await request.json()) as GenerateScenariosRequest;
    const {
      creativeBrief,
      feedback,
      previousScenarios,
      imageContext,
    } = body;

    if (!creativeBrief) {
      return NextResponse.json(
        { error: 'Creative brief is required' },
        { status: 400 }
      );
    }

    const scenarios = await generateScenarios({
      creativeBrief,
      feedback,
      previousScenarios,
      imageContext,
    });
    return NextResponse.json({ scenarios });
  } catch (error) {
    console.error('Scenarios API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Rate limit: 20 requests per 15 minutes (scenario generation is expensive)
export const POST = withRateLimit(handlePost, {
  limit: 20,
  window: 15 * 60 * 1000,
});
