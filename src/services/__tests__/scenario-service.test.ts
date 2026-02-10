import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateScenarios } from '../scenario-service';
import type { ImageContext } from '../scenario-service';
import {
  createMockCompletion,
  createValidScenariosJson,
  createInvalidScenariosJson,
} from '@/test/mocks/openai';
import { createCreativeBrief, createImageContext } from '@/test/factories';
import type { CreativeBrief } from '@/lib/schemas';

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

// Mock the prompt loader - V2 loads TWO prompts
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

describe('scenario-service', () => {
  const validBrief: CreativeBrief = createCreativeBrief({
    marketingGoal: 'Increase downloads',
    brandName: 'TestBrand',
    product: 'Mobile App',
    industry: 'Technology',
    targetAudience: 'Young professionals',
    platform: 'TikTok',
    tone: 'Professional',
    additionalNotes: 'Focus on ease of use',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // Re-setup mock implementations after clearAllMocks
    mockGetAgentModel.mockReturnValue('gpt-4o-mini');
    mockLoadPrompt.mockImplementation((name: string) => {
      if (name === 'bisli') {
        return Promise.resolve('You are Bisli, the ad scenario generator.');
      }
      if (name === 'bislipromptsbase') {
        return Promise.resolve('Ad script knowledge base content.');
      }
      return Promise.resolve('Unknown prompt');
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('generateScenarios', () => {
    it('should successfully generate scenarios from valid OpenAI response', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      const result = await generateScenarios({ creativeBrief: validBrief });

      expect(result).toHaveLength(3);
      expect(result[0]).toHaveProperty('id');
      expect(result[0]).toHaveProperty('title');
      expect(result[0]).toHaveProperty('conceptOverview');
      expect(result[0]).toHaveProperty('hook');
      expect(result[0]).toHaveProperty('sceneDescription');
      expect(result[0]).toHaveProperty('onScreenText');
      expect(result[0]).toHaveProperty('spokenLine');
      expect(result[0]).toHaveProperty('cta');
      expect(result[0]).toHaveProperty('platformNotes');
    });

    it('should load both bisli.md and bislipromptsbase.md prompts', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateScenarios({ creativeBrief: validBrief });

      expect(mockLoadPrompt).toHaveBeenCalledWith('bisli');
      expect(mockLoadPrompt).toHaveBeenCalledWith('bislipromptsbase');
      expect(mockLoadPrompt).toHaveBeenCalledTimes(2);
    });

    it('should combine both prompts into system message', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateScenarios({ creativeBrief: validBrief });

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('You are Bisli');
      expect(systemMessage.content).toContain('Ad Script Knowledge Base');
      expect(systemMessage.content).toContain('Ad script knowledge base content');
    });

    it('should extract JSON from markdown code blocks', async () => {
      const validJson = createValidScenariosJson();
      const markdownWrapped = '```json\n' + validJson + '\n```';
      mockCreate.mockResolvedValueOnce(createMockCompletion(markdownWrapped));

      const result = await generateScenarios({ creativeBrief: validBrief });

      expect(result).toHaveLength(3);
    });

    it('should extract JSON from markdown code blocks without language specifier', async () => {
      const validJson = createValidScenariosJson();
      const markdownWrapped = '```\n' + validJson + '\n```';
      mockCreate.mockResolvedValueOnce(createMockCompletion(markdownWrapped));

      const result = await generateScenarios({ creativeBrief: validBrief });

      expect(result).toHaveLength(3);
    });

    it('should extract JSON with surrounding text', async () => {
      const validJson = createValidScenariosJson();
      const withText = 'Here are the scenarios:\n\n' + validJson + '\n\nI hope these work!';
      mockCreate.mockResolvedValueOnce(createMockCompletion(withText));

      const result = await generateScenarios({ creativeBrief: validBrief });

      expect(result).toHaveLength(3);
    });

    it('should retry on word count issues but eventually accept after max retries', async () => {
      const invalidJson = createInvalidScenariosJson();
      // Service has MAX_RETRIES = 2, so we need to mock all 3 attempts (0, 1, 2)
      mockCreate.mockResolvedValue(createMockCompletion(invalidJson));

      // After all retries, service accepts if schema validation passes
      const result = await generateScenarios({ creativeBrief: validBrief });
      expect(result).toHaveLength(3);
      // Verify retries were attempted
      expect(mockCreate).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    it('should throw error when creativeBrief is missing required fields', async () => {
      const incompleteBrief = { brandName: 'Test' } as CreativeBrief;

      await expect(
        generateScenarios({ creativeBrief: incompleteBrief })
      ).rejects.toThrow(/required/i);
    });

    it('should throw error when response has no content', async () => {
      mockCreate.mockResolvedValueOnce({
        choices: [{ message: { content: '' } }],
      });

      await expect(generateScenarios({ creativeBrief: validBrief })).rejects.toThrow(
        /No content|No valid JSON/i
      );
    });

    it('should throw error when response has invalid JSON', async () => {
      // Service has MAX_RETRIES = 2, so we need to mock all 3 attempts
      mockCreate.mockResolvedValue(createMockCompletion('This is not JSON at all'));

      await expect(generateScenarios({ creativeBrief: validBrief })).rejects.toThrow(
        /No valid JSON|Invalid JSON/i
      );
    });

    it('should throw error when response is missing scenarios array', async () => {
      const noScenariosJson = JSON.stringify({ data: 'wrong structure' });
      // Service has MAX_RETRIES = 2, so we need to mock all 3 attempts
      mockCreate.mockResolvedValue(createMockCompletion(noScenariosJson));

      await expect(generateScenarios({ creativeBrief: validBrief })).rejects.toThrow(
        /missing.*scenarios/i
      );
    });

    it('should include feedback in revision requests', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      const previousScenarios = [
        {
          id: 'old-1',
          title: 'Old Scenario',
          script: 'Old script content here',
          conceptOverview: 'Old concept',
          hook: 'Old hook',
          messageFlow: 'Old flow',
          cta: 'Old CTA',
          platformNotes: 'Old notes',
        },
      ];

      await generateScenarios({
        creativeBrief: validBrief,
        feedback: 'Make it more humorous',
        previousScenarios,
      });

      expect(mockCreate).toHaveBeenCalledTimes(1);
      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('REVISION REQUEST');
      expect(userMessage.content).toContain('Make it more humorous');
      expect(userMessage.content).toContain('Old Scenario');
    });

    it('should call OpenAI with correct model and system prompt', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateScenarios({ creativeBrief: validBrief });

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-4o-mini',
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({ role: 'user' }),
          ]),
        }),
        expect.anything()
      );
    });

    it('should include all brief fields in user prompt', async () => {
      const validJson = createValidScenariosJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateScenarios({ creativeBrief: validBrief });

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('TestBrand');
      expect(userMessage.content).toContain('Technology');
      expect(userMessage.content).toContain('Mobile App');
      expect(userMessage.content).toContain('Young professionals');
      expect(userMessage.content).toContain('TikTok');
    });

    // Image context tests (V2 feature)
    describe('with imageContext', () => {
      it('should include image context with 1 product image', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = createImageContext(1, ['first_frame']);

        await generateScenarios({
          creativeBrief: validBrief,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).toContain('UPLOADED VISUAL ASSET');
        expect(userMessage.content).toContain('1 image');
        expect(userMessage.content).toContain('@image_1');
      });

      it('should include product image with start placement instructions', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 1,
          roles: ['first_frame'],
          images: [
            { role: 'first_frame', imageType: 'product', description: 'Coffee cup close-up' },
          ],
        };

        await generateScenarios({
          creativeBrief: validBrief,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).toContain('1 image');
        expect(userMessage.content).toContain('@image_1');
        expect(userMessage.content).toContain('Product photo');
        expect(userMessage.content).toContain('Coffee cup close-up');
        expect(userMessage.content).toContain('START');
        expect(userMessage.content).toContain('0-2s');
      });

      it('should include logo image with end placement instructions', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 1,
          roles: ['end_frame'],
          images: [
            { role: 'end_frame', imageType: 'logo', description: 'Brand logo' },
          ],
        };

        await generateScenarios({
          creativeBrief: validBrief,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).toContain('1 image');
        expect(userMessage.content).toContain('@image_1');
        expect(userMessage.content).toContain('Brand logo');
        expect(userMessage.content).toContain('LATER');
        expect(userMessage.content).toContain('7-10s');
      });

      it('should not include image context when none provided', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        await generateScenarios({
          creativeBrief: validBrief,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).not.toContain('UPLOADED VISUAL ASSETS');
        expect(userMessage.content).not.toContain('@image_');
      });

      it('should not include image context when count is 0', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 0,
          roles: [],
        };

        await generateScenarios({
          creativeBrief: validBrief,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).not.toContain('UPLOADED VISUAL ASSETS');
      });

      it('should not include image context when images array is empty', async () => {
        const validJson = createValidScenariosJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 1,
          roles: ['first_frame'],
          // No images array provided
        };

        await generateScenarios({
          creativeBrief: validBrief,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        // Without images array, no image context is added
        expect(userMessage.content).not.toContain('UPLOADED VISUAL ASSET');
      });
    });
  });
});
