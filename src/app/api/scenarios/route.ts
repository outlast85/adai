import { NextRequest } from 'next/server';
import { generateScenarios } from '@/services/scenario-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { GenerateScenariosRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError, providerError } from '@/lib/api/error-response';

// Increase max duration for scenario generation (involves multiple OpenAI calls)
export const maxDuration = 120; // 2 minutes

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = validateRequest(GenerateScenariosRequestSchema, body);
    if (!validated.success) return validated.response;

    const { creativeBrief, feedback, previousScenarios, imageContext } = validated.data;

    const scenarios = await generateScenarios({
      creativeBrief,
      feedback,
      previousScenarios,
      imageContext,
    });
    return Response.json({ scenarios });
  } catch (error) {
    console.error('Scenarios API error:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    if (message.includes('OpenAI') || message.includes('timeout')) {
      return providerError(message);
    }
    return internalError(message);
  }
}

// Rate limit: 20 requests per 15 minutes (scenario generation is expensive)
export const POST = withRateLimit(handlePost, getRateLimit('scenarios'));

