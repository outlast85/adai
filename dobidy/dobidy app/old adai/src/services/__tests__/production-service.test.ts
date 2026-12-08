import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamProductionPrompt, parseCarmenOutput } from '../production-service';
import type { ImageContext } from '../production-service';
import { createMockStreamingResponse } from '@/test/mocks/openai';
import type { CreativeBrief, Scenario } from '@/lib/types';

// Mock the openai client module
vi.mock('@/lib/openai/client', () => ({
  openai: {
    chat: {
      completions: {
        create: vi.fn(),
      },
    },
  },
}));

// Mock the AI models config
vi.mock('@/lib/config/ai-models', () => ({
  getAgentModel: vi.fn().mockReturnValue('gpt-4o-mini'),
}));

// Mock the prompt loader
vi.mock('@/lib/prompts/loader', () => ({
  loadPrompt: vi.fn().mockImplementation((name: string) => {
    if (name === 'carmen') {
      return Promise.resolve('You are Carmen, the production prompt specialist.');
    }
    if (name === 'carmenpromptsbase') {
      return Promise.resolve('Knowledge base for AI video generation.');
    }
    return Promise.resolve('Unknown prompt');
  }),
}));

// Get the mocked modules
import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
const mockCreate = openai.chat.completions.create as ReturnType<typeof vi.fn>;
const mockLoadPrompt = loadPrompt as ReturnType<typeof vi.fn>;

describe('production-service', () => {
  const sampleScenario: Scenario = {
    id: 'scenario-1',
    title: 'The Morning Ritual',
    conceptOverview: 'A day-in-the-life showing how the product fits naturally into morning routines',
    hook: 'What if your mornings could be effortlessly perfect?',
    messageFlow: 'Hook -> Problem -> Solution -> Benefit -> CTA',
    cta: 'Start your perfect morning today',
    script: 'This is an amazing product that will change your life. Every morning you wake up and wonder how to start your day right. With our solution, everything becomes easier. The benefits are clear. Better results. More confidence. And happiness that lasts all day long. Try it now and see the difference for yourself.',
    platformNotes: 'Use trending morning routine sounds, vertical format, quick cuts',
  };

  const sampleCreativeBrief: CreativeBrief = {
    brandName: 'BrewMaster Coffee',
    industry: 'Food & Beverage',
    product: 'Premium Coffee Beans',
    valueProposition: 'The smoothest coffee for discerning tastes',
    targetAudience: 'Coffee enthusiasts aged 25-45',
    marketingGoal: 'Increase brand awareness',
    platform: 'TikTok',
    tone: 'Warm and inviting',
    additionalNotes: 'Focus on morning routines',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('parseCarmenOutput', () => {
    it('should parse production prompt and negative prompt correctly', () => {
      const input = `PRODUCTION PROMPT:
A cinematic shot of coffee being poured into a pristine white cup.

NEGATIVE PROMPT:
Avoid blurry footage, text overlays, logos.`;

      const result = parseCarmenOutput(input);
      expect(result.prompt).toBe('A cinematic shot of coffee being poured into a pristine white cup.');
      expect(result.negativePrompt).toBe('Avoid blurry footage, text overlays, logos.');
    });

    it('should handle production prompt without negative prompt', () => {
      const input = `PRODUCTION PROMPT:
A beautiful sunrise over coffee beans.`;

      const result = parseCarmenOutput(input);
      expect(result.prompt).toBe('A beautiful sunrise over coffee beans.');
      expect(result.negativePrompt).toBeUndefined();
    });

    it('should fallback to treating whole content as production prompt', () => {
      const input = 'Just a simple prompt without any markers.';

      const result = parseCarmenOutput(input);
      expect(result.prompt).toBe('Just a simple prompt without any markers.');
      expect(result.negativePrompt).toBeUndefined();
    });
  });

  describe('streamProductionPrompt', () => {
    it('should stream response chunks and yield accumulated content', async () => {
      const chunks = ['PRODUCTION', ' PROMPT:\n', 'A cinematic', ' video of', ' coffee.'];
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(chunks));

      const results: string[] = [];
      for await (const content of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        results.push(content);
      }

      // Each yield should be the accumulated content
      expect(results[0]).toBe('PRODUCTION');
      expect(results[1]).toBe('PRODUCTION PROMPT:\n');
      expect(results[results.length - 1]).toBe('PRODUCTION PROMPT:\nA cinematic video of coffee.');
    });

    it('should load carmen.md and carmenpromptsbase.md prompts', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      expect(mockLoadPrompt).toHaveBeenCalledWith('carmen');
      expect(mockLoadPrompt).toHaveBeenCalledWith('carmenpromptsbase');
      expect(mockLoadPrompt).toHaveBeenCalledTimes(2);
    });

    it('should include image context with 1 reference image', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['reference'],
      };

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Reference Images Available');
      expect(userMessage.content).toContain('1 image(s)');
      expect(userMessage.content).toContain('@image_1');
      expect(userMessage.content).toContain('reference image (product/logo)');
    });

    it('should include image context with 4 images of mixed roles', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 4,
        roles: ['first_frame', 'reference', 'reference', 'end_frame'],
      };

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('4 image(s)');
      expect(userMessage.content).toContain('@image_1');
      expect(userMessage.content).toContain('@image_2');
      expect(userMessage.content).toContain('@image_3');
      expect(userMessage.content).toContain('@image_4');
      expect(userMessage.content).toContain('first frame image (opens the video)');
      expect(userMessage.content).toContain('reference image (product/logo)');
      expect(userMessage.content).toContain('end frame image (closes the video)');
    });

    it('should not include image context when none provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).not.toContain('Reference Images Available');
      expect(userMessage.content).not.toContain('@image_');
    });

    it('should not include image context when count is 0', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 0,
        roles: [],
      };

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).not.toContain('Reference Images Available');
    });

    it('should call OpenAI with streaming enabled', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          stream: true,
          model: 'gpt-4o-mini',
        })
      );
    });

    it('should include scenario script in user prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Approved Script');
      expect(userMessage.content).toContain(sampleScenario.script);
    });

    it('should include creative brief fields in user prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('BrewMaster Coffee');
      expect(userMessage.content).toContain('Premium Coffee Beans');
      expect(userMessage.content).toContain('TikTok');
      expect(userMessage.content).toContain('Warm and inviting');
      expect(userMessage.content).toContain('Coffee enthusiasts aged 25-45');
    });

    it('should combine carmen prompt with knowledge base in system prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('You are Carmen, the production prompt specialist.');
      expect(systemMessage.content).toContain('AI Video Generation Knowledge Base');
      expect(systemMessage.content).toContain('Knowledge base for AI video generation.');
    });

    it('should handle empty streaming response', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse([]));

      const results: string[] = [];
      for await (const content of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        results.push(content);
      }

      expect(results).toHaveLength(0);
    });

    it('should propagate OpenAI API errors', async () => {
      const apiError = new Error('OpenAI API Error: Rate limit exceeded');
      mockCreate.mockRejectedValueOnce(apiError);

      await expect(async () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
        for await (const _ of streamProductionPrompt({
          scenario: sampleScenario,
          creativeBrief: sampleCreativeBrief,
        })) {
          // Should not reach here
        }
      }).rejects.toThrow('OpenAI API Error: Rate limit exceeded');
    });

    it('should use max_tokens of 900', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          max_tokens: 900,
        })
      );
    });

    it('should throw error when scenario is missing', async () => {
      await expect(async () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
        for await (const _ of streamProductionPrompt({
          scenario: undefined as unknown as Scenario,
          creativeBrief: sampleCreativeBrief,
        })) {
          // Should not reach here
        }
      }).rejects.toThrow();
    });

    it('should throw error when creativeBrief is missing', async () => {
      await expect(async () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consume generator
        for await (const _ of streamProductionPrompt({
          scenario: sampleScenario,
          creativeBrief: undefined as unknown as CreativeBrief,
        })) {
          // Should not reach here
        }
      }).rejects.toThrow();
    });
  });
});
