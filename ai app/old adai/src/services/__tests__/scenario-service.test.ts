import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateScenarios } from '../scenario-service';
import {
  createMockCompletion,
  createValidScenariosJson,
  createInvalidScenariosJson,
} from '@/test/mocks/openai';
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
  getAgentModel: vi.fn().mockReturnValue('gpt-4o-mini'),
}));

// Mock the prompt loader
vi.mock('@/lib/prompts/loader', () => ({
  loadPrompt: vi.fn().mockResolvedValue('You are Bisli, the ad scenario generator.'),
}));

// Get the mocked module
import { openai } from '@/lib/openai/client';
const mockCreate = openai.chat.completions.create as ReturnType<typeof vi.fn>;

describe('scenario-service', () => {
  const validBrief: CreativeBrief = {
    brandName: 'TestBrand',
    industry: 'Technology',
    product: 'Mobile App',
    valueProposition: 'Save time and money',
    targetAudience: 'Young professionals',
    marketingGoal: 'Increase downloads',
    platform: 'TikTok',
    tone: 'Professional',
    additionalNotes: 'Focus on ease of use',
  };

  beforeEach(() => {
    vi.clearAllMocks();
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
      expect(result[0]).toHaveProperty('script');
      expect(result[0]).toHaveProperty('conceptOverview');
      expect(result[0]).toHaveProperty('hook');
      expect(result[0]).toHaveProperty('messageFlow');
      expect(result[0]).toHaveProperty('cta');
      expect(result[0]).toHaveProperty('platformNotes');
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
      // The service retries when word count is invalid, but on final attempt
      // it proceeds to schema validation which passes (schema doesn't validate word count)
      mockCreate.mockResolvedValue(createMockCompletion(invalidJson));

      // After all retries, service accepts if schema validation passes
      // Note: Word count validation is at service level, not schema level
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
      // Service has MAX_RETRIES = 2, so we need to mock all 3 attempts (0, 1, 2)
      mockCreate.mockResolvedValue(createMockCompletion('This is not JSON at all'));

      await expect(generateScenarios({ creativeBrief: validBrief })).rejects.toThrow(
        /No valid JSON|Invalid JSON/i
      );
    });

    it('should throw error when response is missing scenarios array', async () => {
      const noScenariosJson = JSON.stringify({ data: 'wrong structure' });
      // Service has MAX_RETRIES = 2, so we need to mock all 3 attempts (0, 1, 2)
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
        })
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
  });
});
