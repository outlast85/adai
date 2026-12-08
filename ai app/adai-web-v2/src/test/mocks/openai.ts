/**
 * Mock OpenAI module for testing services
 *
 * This module provides mock implementations for OpenAI's chat completions API,
 * supporting both regular responses and streaming responses.
 */
import { vi } from 'vitest';

/**
 * Mock non-streaming response
 */
export function createMockCompletion(content: string) {
  return {
    choices: [
      {
        message: {
          content,
          role: 'assistant',
        },
        finish_reason: 'stop',
        index: 0,
      },
    ],
    id: 'mock-completion-id',
    model: 'gpt-4o-mini',
    object: 'chat.completion',
    created: Date.now(),
    usage: {
      prompt_tokens: 10,
      completion_tokens: 20,
      total_tokens: 30,
    },
  };
}

/**
 * Mock streaming response that yields chunks
 */
export function createMockStreamingResponse(chunks: string[]) {
  return {
    [Symbol.asyncIterator]: async function* () {
      for (const chunk of chunks) {
        yield {
          choices: [
            {
              delta: {
                content: chunk,
                role: 'assistant',
              },
              index: 0,
              finish_reason: null,
            },
          ],
          id: 'mock-stream-id',
          model: 'gpt-4o-mini',
          object: 'chat.completion.chunk',
          created: Date.now(),
        };
      }
      // Final chunk with finish_reason
      yield {
        choices: [
          {
            delta: {},
            index: 0,
            finish_reason: 'stop',
          },
        ],
        id: 'mock-stream-id',
        model: 'gpt-4o-mini',
        object: 'chat.completion.chunk',
        created: Date.now(),
      };
    },
  };
}

/**
 * Create a mock OpenAI client instance
 */
export function createMockOpenAI() {
  const mockCreate = vi.fn();

  return {
    openai: {
      chat: {
        completions: {
          create: mockCreate,
        },
      },
    },
    mockCreate,
  };
}

/**
 * Generate valid scenario response JSON for testing
 * Single-scene format with spoken lines (25-30 words)
 */
export function createValidScenariosJson(): string {
  const scenarios = [
    {
      id: 'scenario-1',
      title: 'The Morning Ritual',
      conceptOverview: 'A day-in-the-life showing how the product fits naturally into morning routines',
      hook: 'What if your mornings could be effortlessly perfect?',
      sceneDescription: 'Camera slowly pushes in on a steaming cup of coffee as morning light streams through a window. Hands wrap around the cup, lifting it gently. The warm glow illuminates a peaceful face taking the first sip. Hold on the satisfied expression as brand logo fades in bottom corner.',
      onScreenText: 'YOUR PERFECT MORNING | STARTS HERE',
      spokenLine: 'Every morning deserves to start perfectly. One sip of pure bliss that changes everything. This is your moment. Your ritual. Your best self, waking up.',
      cta: 'Try it free',
      platformNotes: 'Vertical format 9:16, soft ambient sound, warm color grading',
    },
    {
      id: 'scenario-2',
      title: 'The Transformation Story',
      conceptOverview: 'Before and after narrative showcasing dramatic improvement',
      hook: 'I never thought I would see results like this',
      sceneDescription: 'A person looks into a mirror, their reflection showing confidence and vitality. They smile, run fingers through their hair, turn slightly to admire the change. Natural sunlight catches their features as they nod approvingly. Brand logo appears subtly in corner.',
      onScreenText: 'REAL RESULTS | 30 DAYS',
      spokenLine: 'I never believed it would work. But thirty days later, I barely recognize myself. The confidence, the energy, the glow. This changed everything for me.',
      cta: 'Start your journey',
      platformNotes: 'Authentic feel, warm tones, testimonial style delivery',
    },
    {
      id: 'scenario-3',
      title: 'The Expert Endorsement',
      conceptOverview: 'Authority figure explaining the science behind the product',
      hook: 'As a professional, here is what I recommend to everyone',
      sceneDescription: 'A professional in a clean, modern setting holds the product confidently. They gesture while speaking, the product catching the light. Camera slowly zooms in on the product in their hands. They smile warmly as the brand logo fades in.',
      onScreenText: 'EXPERT APPROVED | #1 RECOMMENDED',
      spokenLine: 'After twenty years in this field, I recommend one thing above all else. This product delivers real results, backed by science. Trust the expert choice.',
      cta: 'Get expert results',
      platformNotes: 'Professional setting, trust indicators, credibility focus',
    },
  ];

  return JSON.stringify({ scenarios }, null, 2);
}

/**
 * Generate scenarios with invalid spoken line word count for testing validation
 */
export function createInvalidScenariosJson(): string {
  const scenarios = [
    {
      id: 'scenario-1',
      title: 'Too Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      sceneDescription: 'Scene description here',
      onScreenText: 'TEXT',
      spokenLine: 'Too short.', // Only 2 words - below 15 minimum
      cta: 'CTA',
      platformNotes: 'Notes',
    },
    {
      id: 'scenario-2',
      title: 'Also Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      sceneDescription: 'Scene description here',
      onScreenText: 'TEXT',
      spokenLine: 'Another short one.',
      cta: 'CTA',
      platformNotes: 'Notes',
    },
    {
      id: 'scenario-3',
      title: 'Still Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      sceneDescription: 'Scene description here',
      onScreenText: 'TEXT',
      spokenLine: 'Yet another.',
      cta: 'CTA',
      platformNotes: 'Notes',
    },
  ];

  return JSON.stringify({ scenarios }, null, 2);
}

// ============================================================================
// Video API Mocks
// ============================================================================

/**
 * Mock video job for testing
 */
export interface MockVideoJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  prompt: string;
  createdAt: string;
  klingTaskId?: string;
  videoUrl?: string;
  playbackUrl?: string;
  error?: string;
}

/**
 * Create a mock video job
 */
export function createMockVideoJob(overrides: Partial<MockVideoJob> = {}): MockVideoJob {
  return {
    id: 'mock-job-' + Math.random().toString(36).substring(7),
    status: 'pending',
    prompt: 'A cinematic video of a product showcase',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create a mock video generation response
 */
export function createMockVideoGenerateResponse(jobId: string = 'mock-job-123') {
  return {
    jobId,
    message: 'Video generation started',
  };
}

/**
 * Create a mock video status response
 */
export function createMockVideoStatusResponse(
  status: MockVideoJob['status'] = 'processing',
  jobId: string = 'mock-job-123'
) {
  const base = {
    jobId,
    status,
    createdAt: new Date().toISOString(),
    progress: status === 'processing' ? 50 : status === 'completed' ? 100 : 0,
  };

  if (status === 'completed') {
    return {
      ...base,
      videoUrl: 'https://example.com/video.mp4',
      playbackUrl: 'https://stream.example.com/hls/video.m3u8',
    };
  }

  if (status === 'failed') {
    return {
      ...base,
      error: 'Video generation failed',
    };
  }

  return base;
}

/**
 * Create a mock video generation response (from Kling AI)
 */
export function createMockVideoResponse(jobId: string = 'mock-job-123') {
  return {
    jobId,
    videoId: 'kling-' + Math.random().toString(36).substring(7),
    playbackUrl: 'https://example.com/videos/sample-video.mp4',
    hlsUrl: 'https://example.com/videos/sample-video.m3u8',
    thumbnailUrl: 'https://example.com/videos/sample-thumbnail.jpg',
  };
}

/**
 * Create a mock SSE event stream for video status updates
 */
export function createMockVideoSSEStream(events: Array<{ type: string; data: unknown }>) {
  const encoder = new TextEncoder();

  return new ReadableStream({
    start(controller) {
      for (const event of events) {
        const data = `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
        controller.enqueue(encoder.encode(data));
      }
      controller.close();
    },
  });
}

/**
 * Create a mock fetch response for video API endpoints
 */
export function createMockVideoFetchResponse(data: unknown, ok = true) {
  return {
    ok,
    status: ok ? 200 : 500,
    json: () => Promise.resolve(data),
    body: null,
  };
}
