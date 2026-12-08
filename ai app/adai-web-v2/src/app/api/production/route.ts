import { NextRequest, NextResponse } from 'next/server';
import {
  streamProductionPrompt,
  type ImageContext,
} from '@/services/production-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import type { CreativeBrief, Scenario } from '@/lib/types';

interface ProductionRequest {
  scenario: Scenario;
  creativeBrief: CreativeBrief;
  imageContext?: ImageContext;
}

async function handlePost(request: NextRequest) {
  try {
    const body = (await request.json()) as ProductionRequest;
    const { scenario, creativeBrief, imageContext } = body;

    if (!scenario || !creativeBrief) {
      return NextResponse.json(
        { error: 'Scenario and creative brief are required' },
        { status: 400 }
      );
    }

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
            imageContext,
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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Rate limit: 20 requests per 15 minutes
export const POST = withRateLimit(handlePost, {
  limit: 20,
  window: 15 * 60 * 1000,
});
