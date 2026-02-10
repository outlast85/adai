import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { streamChat } from '@/services/chat-service';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { MessageSchema, DiscoveryDataSchema } from '@/lib/schemas';

const ChatRequestSchema = z.object({
  messages: z.array(MessageSchema).min(1, 'At least one message is required'),
  discoveryData: DiscoveryDataSchema.optional(),
});

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ChatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: parsed.error.issues.map(i => i.message) },
        { status: 400 }
      );
    }

    const { messages, discoveryData } = parsed.data;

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
