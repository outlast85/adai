import { NextRequest } from 'next/server';
import { streamProductionPrompt, type ImageContext } from '@/services/production-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { GenerateProductionRequestSchema } from '@/lib/schemas';
import { validateRequest } from '@/lib/api/validate-request';
import { internalError } from '@/lib/api/error-response';

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = validateRequest(GenerateProductionRequestSchema, body);
    if (!validated.success) return validated.response;

    const { scenario, creativeBrief, imageContext } = validated.data;

    // Create a readable stream from the async generator
    // Generator yields ACCUMULATED content on each chunk,
    // so we need to compute deltas to avoid client double-accumulation
    const encoder = new TextEncoder();
    let lastSentLength = 0;

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const generator = streamProductionPrompt({
            scenario,
            creativeBrief,
            imageContext: imageContext as ImageContext | undefined,
          });

          for await (const accumulated of generator) {
            // Send only the new content (delta) since last chunk
            const delta = accumulated.slice(lastSentLength);
            if (delta) {
              controller.enqueue(encoder.encode(delta));
              lastSentLength = accumulated.length;
            }
          }
          controller.close();
        } catch (error) {
          console.error('Production streaming error:', error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Production API error:', error);
    return internalError(error instanceof Error ? error.message : 'Internal server error');
  }
}

// Rate limit: 20 requests per 15 minutes
export const POST = withRateLimit(handlePost, getRateLimit('production'));

