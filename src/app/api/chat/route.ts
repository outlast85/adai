import { NextRequest, NextResponse } from 'next/server';
import { streamChat } from '@/services/chat-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import type { Message, DiscoveryData } from '@/lib/types';

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, discoveryData } = body as {
      messages: Message[];
      discoveryData?: DiscoveryData;
    };

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: 'Messages array is required' },
        { status: 400 }
      );
    }

    // Create a readable stream from the async generator
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const delta of streamChat(messages, discoveryData)) {
            // Send deltas - the client accumulates them
            controller.enqueue(encoder.encode(delta));
          }
          controller.close();
        } catch (error) {
          console.error('Chat streaming error:', error);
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
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Rate limit: 50 requests per 15 minutes
export const POST = withRateLimit(handlePost, {
  limit: 50,
  window: 15 * 60 * 1000,
});
