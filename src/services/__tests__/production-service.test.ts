import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamProductionPrompt, parseCarmenOutput } from '../production-service';
import type { ImageContext } from '../production-service';
import { createMockStreamingResponse } from '@/test/mocks/openai';
import { createCreativeBrief, createScenario } from '@/test/factories';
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
  getAgentModel: vi.fn(),
}));

// Mock the prompt loader
vi.mock('@/lib/prompts/loader', () => ({
  loadPrompt: vi.fn(),
}));

// Get the mocked modules
import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
const mockCreate = openai.chat.completions.create as ReturnType<typeof vi.fn>;
const mockLoadPrompt = loadPrompt as ReturnType<typeof vi.fn>;
const mockGetAgentModel = getAgentModel as ReturnType<typeof vi.fn>;

describe('production-service', () => {
  const sampleScenario: Scenario = createScenario({
    id: 'scenario-1',
    title: 'The Morning Ritual',
    conceptOverview: 'A day-in-the-life showing how the product fits naturally into morning routines',
    hook: 'What if your mornings could be effortlessly perfect?',
    sceneDescription: 'Camera slowly pushes in on a steaming cup of coffee as morning light streams through a window. Hands wrap around the cup, lifting it gently. The warm glow illuminates a peaceful face taking the first sip. Hold on the satisfied expression as brand logo fades in bottom corner.',
    onScreenText: 'YOUR PERFECT MORNING | STARTS HERE',
    spokenLine: 'Every morning deserves to start perfectly. One sip of pure bliss that changes everything. This is your moment. Your ritual. Your best self, waking up.',
    cta: 'Start your perfect morning today',
    platformNotes: 'Vertical format 9:16, soft ambient sound, warm color grading',
  });

  const sampleCreativeBrief: CreativeBrief = createCreativeBrief({
    marketingGoal: 'Increase brand awareness',
    brandName: 'BrewMaster Coffee',
    product: 'Premium Coffee Beans',
    industry: 'Food & Beverage',
    targetAudience: 'Coffee enthusiasts aged 25-45',
    platform: 'TikTok',
    tone: 'Warm and inviting',
    additionalNotes: 'Focus on morning routines',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // Re-setup mock implementations after clearAllMocks
    mockGetAgentModel.mockReturnValue('gpt-4o-mini');
    mockLoadPrompt.mockImplementation((name: string) => {
      if (name === 'carmen') {
        return Promise.resolve('You are Carmen, the production prompt specialist with Kling AI optimizations.');
      }
      if (name === 'carmenpromptsbase') {
        return Promise.resolve('Carmen knowledge base content.');
      }
      return Promise.resolve('Unknown prompt');
    });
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

    it('should trim whitespace from prompts', () => {
      const input = `PRODUCTION PROMPT:
   A cinematic shot with extra whitespace.

NEGATIVE PROMPT:
   Avoid blurry footage.   `;

      const result = parseCarmenOutput(input);
      expect(result.prompt).toBe('A cinematic shot with extra whitespace.');
      expect(result.negativePrompt).toBe('Avoid blurry footage.');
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

    it('should use carmen prompt as system prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('You are Carmen, the production prompt specialist');
      expect(systemMessage.content).toContain('Kling AI optimizations');
    });

    it('should include product image with start placement instructions', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['first_frame'],
        images: [
          { role: 'first_frame', imageType: 'product', description: 'Coffee product shot' },
        ],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Reference Image Available');
      expect(userMessage.content).toContain('1 image');
      expect(userMessage.content).toContain('@image_1');
      expect(userMessage.content).toContain('Product photo');
      expect(userMessage.content).toContain('Coffee product shot');
      expect(userMessage.content).toContain('VIDEO START');
    });

    it('should include logo image with end placement instructions', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['end_frame'],
        images: [
          { role: 'end_frame', imageType: 'logo', description: 'Brand logo' },
        ],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Reference Image Available');
      expect(userMessage.content).toContain('1 image');
      expect(userMessage.content).toContain('@image_1');
      expect(userMessage.content).toContain('Brand logo');
      expect(userMessage.content).toContain('VIDEO END');
    });

    it('should include image description in context', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['first_frame'],
        images: [
          { role: 'first_frame', imageType: 'product', description: 'Coffee cup close-up with steam rising' },
        ],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Product photo');
      expect(userMessage.content).toContain('Coffee cup close-up with steam rising');
    });

    it('should not include image context when none provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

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
        images: [],
      };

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

    it('should include scenario details in user prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Approved Script');
      expect(userMessage.content).toContain(sampleScenario.sceneDescription);
      expect(userMessage.content).toContain(sampleScenario.spokenLine);
    });

    it('should include creative brief fields in user prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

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
        for await (const _ of streamProductionPrompt({
          scenario: sampleScenario,
          creativeBrief: sampleCreativeBrief,
        })) {
          // Should not reach here
        }
      }).rejects.toThrow('OpenAI API Error: Rate limit exceeded');
    });

    it('should use max_tokens of 1500', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          max_tokens: 1500,
        })
      );
    });

    it('should include CRITICAL REQUIREMENTS in user prompt when image provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['first_frame'],
        images: [
          { role: 'first_frame', imageType: 'product' },
        ],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('CRITICAL REQUIREMENTS');
      expect(userMessage.content).toContain('MUST include @image_1');
    });

    it('should mention image references syntax when images provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['reference'],
        images: [{ role: 'reference', imageType: 'product' }],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('Image references');
      expect(userMessage.content).toContain('@image_N');
    });

    it('should not mention image references when no images provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).not.toContain('@image_N');
    });

    it('should handle image without description', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const imageContext: ImageContext = {
        count: 1,
        roles: ['first_frame'],
        images: [
          { role: 'first_frame', imageType: 'product' }, // No description
        ],
      };

      for await (const _ of streamProductionPrompt({
        scenario: sampleScenario,
        creativeBrief: sampleCreativeBrief,
        imageContext,
      })) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('@image_1');
      expect(userMessage.content).toContain('Product photo');
    });
  });
});
