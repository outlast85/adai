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
    model: 'gpt-3.5-turbo',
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
          model: 'gpt-3.5-turbo',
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
        model: 'gpt-3.5-turbo',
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
 * Word counts are optimized for 10-second videos (80-120 words)
 */
export function createValidScenariosJson(): string {
  const scenarios = [
    {
      id: 'scenario-1',
      title: 'The Morning Ritual',
      conceptOverview: 'A day-in-the-life showing how the product fits naturally into morning routines',
      hook: 'What if your mornings could be effortlessly perfect?',
      messageFlow: 'Hook -> Problem -> Solution -> Benefit -> CTA',
      cta: 'Start your perfect morning today',
      script: generateLongScript(100),
      platformNotes: 'Use trending morning routine sounds, vertical format, quick cuts',
    },
    {
      id: 'scenario-2',
      title: 'The Transformation Story',
      conceptOverview: 'Before and after narrative showcasing dramatic improvement',
      hook: 'I never thought I would see results like this',
      messageFlow: 'Before state -> Discovery -> After state -> Proof -> CTA',
      cta: 'See your transformation',
      script: generateLongScript(110),
      platformNotes: 'Split screen comparisons work well, emotional music',
    },
    {
      id: 'scenario-3',
      title: 'The Expert Endorsement',
      conceptOverview: 'Authority figure explaining the science behind the product',
      hook: 'As a professional, here is what I recommend to everyone',
      messageFlow: 'Credibility -> Problem explanation -> Solution -> Recommendation -> CTA',
      cta: 'Get expert-recommended results',
      script: generateLongScript(90),
      platformNotes: 'Professional setting, trust indicators, testimonial style',
    },
  ];

  return JSON.stringify({ scenarios }, null, 2);
}

/**
 * Generate a script with approximately the specified word count
 */
function generateLongScript(targetWords: number): string {
  const words = [
    'This', 'is', 'an', 'amazing', 'product', 'that', 'will', 'change', 'your', 'life',
    'Every', 'morning', 'you', 'wake', 'up', 'and', 'wonder', 'how', 'to', 'start',
    'your', 'day', 'right', 'With', 'our', 'solution', 'everything', 'becomes', 'easier',
    'The', 'benefits', 'are', 'clear', 'Better', 'results', 'More', 'confidence', 'And',
    'happiness', 'that', 'lasts', 'all', 'day', 'long', 'Try', 'it', 'now', 'and', 'see',
    'the', 'difference', 'for', 'yourself', 'Your', 'future', 'self', 'will', 'thank', 'you',
  ];

  const result: string[] = [];
  while (result.length < targetWords) {
    for (const word of words) {
      result.push(word);
      if (result.length >= targetWords) break;
    }
  }
  return result.join(' ');
}

/**
 * Generate scenarios with invalid word count for testing validation
 */
export function createInvalidScenariosJson(): string {
  const scenarios = [
    {
      id: 'scenario-1',
      title: 'Too Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      messageFlow: 'Flow',
      cta: 'CTA',
      script: 'This script is way too short to pass validation.', // Only ~10 words
      platformNotes: 'Notes',
    },
    {
      id: 'scenario-2',
      title: 'Also Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      messageFlow: 'Flow',
      cta: 'CTA',
      script: 'Another short script that will fail.',
      platformNotes: 'Notes',
    },
    {
      id: 'scenario-3',
      title: 'Still Short',
      conceptOverview: 'Concept',
      hook: 'Hook',
      messageFlow: 'Flow',
      cta: 'CTA',
      script: 'Yet another short script.',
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
