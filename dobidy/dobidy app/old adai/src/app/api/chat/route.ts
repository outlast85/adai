import { NextRequest } from 'next/server';
import { streamChat } from '@/services/chat-service';
import type { Message, DiscoveryData } from '@/lib/types';
import { withRateLimit } from '@/lib/middleware/rate-limit';

async function handler(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate request body
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { messages, discoveryData } = body as {
      messages: Message[];
      discoveryData: DiscoveryData;
    };

    if (!messages || !Array.isArray(messages)) {
      return Response.json({ error: 'Messages must be an array' }, { status: 400 });
    }

    // Create streaming response using chat service
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          let previousLength = 0;
          // Stream from chat service - yields accumulated content
          for await (const accumulated of streamChat(messages, discoveryData)) {
            // Extract only the new content (delta) since last yield
            const delta = accumulated.slice(previousLength);
            if (delta) {
              controller.enqueue(encoder.encode(delta));
            }
            previousLength = accumulated.length;
          }
        } catch (error) {
          console.error('Chat stream error:', error);
          const errorMsg = error instanceof Error ? error.message : 'Stream failed';
          try {
            controller.enqueue(encoder.encode(`\n\n[ERROR: ${errorMsg}]`));
          } catch {
            // Controller already closed, ignore
          }
        } finally {
          try {
            controller.close();
          } catch {
            // Already closed, ignore
          }
        }
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Chat API error:', error);
    return Response.json(
      { error: 'Failed to process chat request' },
      { status: 500 }
    );
  }
}

// Apply moderate rate limiting (50 req per 15 min) to chat
export const POST = withRateLimit(handler, {
  limit: 50,
  window: 15 * 60 * 1000, // 15 minutes
});
