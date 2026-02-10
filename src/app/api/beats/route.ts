import { NextRequest } from 'next/server';
import { generateBeats } from '@/services/beats-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { GenerateBeatsRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError, providerError } from '@/lib/api/error-response';

// Increase max duration for beat generation (involves OpenAI calls)
export const maxDuration = 120; // 2 minutes

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = validateRequest(GenerateBeatsRequestSchema, body);
    if (!validated.success) return validated.response;

    const { scenario, imageContext } = validated.data;

    const beatsResponse = await generateBeats({
      scenario,
      imageContext,
    });

    return Response.json(beatsResponse);
  } catch (error) {
    console.error('Beats API error:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    if (message.includes('OpenAI') || message.includes('timeout')) {
      return providerError(message);
    }
    return internalError(message);
  }
}

// Rate limit: 30 requests per 15 minutes (beat generation is moderately expensive)
export const POST = withRateLimit(handlePost, getRateLimit('beats'));

