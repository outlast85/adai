import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateBeats } from '../beats-service';
import type { ImageContext } from '../beats-service';
import { createMockCompletion } from '@/test/mocks/openai';
import { createScenario } from '@/test/factories';
import type { Scenario } from '@/lib/schemas';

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

/**
 * Generate valid beats JSON for testing
 */
function createValidBeatsJson(scenarioId: string = 'scenario-1'): string {
  const beatsResponse = {
    scenarioId,
    beats: [
      {
        beatNumber: 1,
        timestamp: '0-2s',
        visualDescription: 'Pattern interrupt moment - unexpected visual that stops the scroll',
        imagePrompt: 'Extreme close-up of steaming artisan coffee being poured into a pristine white ceramic cup. Rich brown liquid cascades in slow motion, creating beautiful swirls. Golden morning light catches the steam rising. Professional food photography, cinematic lighting, warm color grading. 16:9 aspect ratio, shallow depth of field.',
        cameraAngle: 'extreme close-up',
        mood: 'Warm',
        keyElements: ['coffee pour', 'steam', 'white cup', 'morning light'],
      },
      {
        beatNumber: 2,
        timestamp: '2-5s',
        visualDescription: 'Hands wrap around the cup, lifting it gently',
        imagePrompt: 'Hands gently cupping a warm white coffee cup, steam rising between fingers. Soft natural window light illuminates the scene from the side. Cozy modern kitchen background, slightly out of focus. Medium close-up shot. Lifestyle photography, authentic feel, warm tones. 16:9 aspect ratio.',
        cameraAngle: 'medium close-up',
        mood: 'Calm',
        keyElements: ['hands', 'coffee cup', 'steam', 'cozy kitchen'],
      },
      {
        beatNumber: 3,
        timestamp: '5-8s',
        visualDescription: 'Person takes first sip, eyes close in satisfaction',
        imagePrompt: 'Young woman in comfortable clothing takes a sip of coffee, eyes closed in pure enjoyment. Natural morning light from nearby window creates soft, flattering illumination. Peaceful expression, genuine moment of bliss. Medium shot, modern apartment interior. Lifestyle photography, authentic, warm color palette. 16:9 aspect ratio.',
        cameraAngle: 'medium shot',
        mood: 'Peaceful',
        keyElements: ['woman', 'coffee sip', 'closed eyes', 'satisfaction'],
      },
      {
        beatNumber: 4,
        timestamp: '8-10s',
        visualDescription: 'Brand moment - satisfied smile with brand presence',
        imagePrompt: 'Content woman smiles warmly while holding coffee cup, looking directly at camera. Clean, minimalist background with subtle brand colors. Soft rim lighting creates professional yet approachable feel. Medium close-up shot. Commercial photography, aspirational, clean aesthetic. 16:9 aspect ratio.',
        cameraAngle: 'medium close-up',
        mood: 'Warm',
        keyElements: ['smile', 'coffee cup', 'direct eye contact', 'brand space'],
      },
    ],
    styleNotes: 'Maintain warm, golden color grading throughout. Natural lighting preferred. Lifestyle photography aesthetic.',
  };

  return JSON.stringify(beatsResponse, null, 2);
}

/**
 * Generate beats JSON with product image reference
 */
function createBeatsWithProductImageJson(scenarioId: string = 'scenario-1'): string {
  const beatsResponse = {
    scenarioId,
    beats: [
      {
        beatNumber: 1,
        timestamp: '0-2s',
        visualDescription: 'Product reveal hook',
        imagePrompt: 'featuring @image_1 (the product) prominently displayed on marble surface, dramatic lighting, commercial photography style. 16:9 aspect ratio.',
        cameraAngle: 'close-up',
        mood: 'Dramatic',
        keyElements: ['product', 'marble', 'lighting'],
      },
      {
        beatNumber: 2,
        timestamp: '2-6s',
        visualDescription: 'Product in use',
        imagePrompt: 'Hands using the product, natural lighting, lifestyle photography. 16:9 aspect ratio.',
        cameraAngle: 'medium shot',
        mood: 'Authentic',
        keyElements: ['hands', 'product use'],
      },
      {
        beatNumber: 3,
        timestamp: '6-10s',
        visualDescription: 'Brand moment with CTA',
        imagePrompt: 'Satisfied customer with product, clean background, commercial photography. 16:9 aspect ratio.',
        cameraAngle: 'medium close-up',
        mood: 'Warm',
        keyElements: ['satisfaction', 'product', 'CTA space'],
      },
    ],
    styleNotes: 'Product-focused, clean aesthetic, warm tones.',
  };

  return JSON.stringify(beatsResponse, null, 2);
}

describe('beats-service', () => {
  const validScenario: Scenario = createScenario({
    id: 'scenario-1',
    title: 'The Morning Ritual',
    conceptOverview: 'A day-in-the-life showing how coffee fits into morning routines',
    hook: 'What if your mornings could be effortlessly perfect?',
    sceneDescription: 'Camera slowly pushes in on a steaming cup of coffee as morning light streams through a window. Hands wrap around the cup, lifting it gently. The warm glow illuminates a peaceful face taking the first sip.',
    onScreenText: 'YOUR PERFECT MORNING',
    spokenLine: 'Every morning deserves to start perfectly. One sip of pure bliss that changes everything.',
    cta: 'Try it free',
    platformNotes: 'Vertical format 9:16, soft ambient sound',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAgentModel.mockReturnValue('gpt-4o-mini');
    mockLoadPrompt.mockImplementation((name: string) => {
      if (name === 'dani') {
        return Promise.resolve('You are Dani, the visual beat generator.');
      }
      if (name === 'danipromptsbase') {
        return Promise.resolve('Gemini image generation best practices content.');
      }
      return Promise.resolve('Unknown prompt');
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('generateBeats', () => {
    it('should successfully generate beats from valid OpenAI response', async () => {
      const validJson = createValidBeatsJson('scenario-1');
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      const result = await generateBeats({ scenario: validScenario });

      expect(result.scenarioId).toBe('scenario-1');
      expect(result.beats).toHaveLength(4);
      expect(result.beats[0]).toHaveProperty('beatNumber');
      expect(result.beats[0]).toHaveProperty('timestamp');
      expect(result.beats[0]).toHaveProperty('visualDescription');
      expect(result.beats[0]).toHaveProperty('imagePrompt');
      expect(result.beats[0]).toHaveProperty('cameraAngle');
      expect(result.beats[0]).toHaveProperty('mood');
      expect(result.beats[0]).toHaveProperty('keyElements');
      expect(result.styleNotes).toBeDefined();
    });

    it('should load both dani.md and danipromptsbase.md prompts', async () => {
      const validJson = createValidBeatsJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateBeats({ scenario: validScenario });

      expect(mockLoadPrompt).toHaveBeenCalledWith('dani');
      expect(mockLoadPrompt).toHaveBeenCalledWith('danipromptsbase');
      expect(mockLoadPrompt).toHaveBeenCalledTimes(2);
    });

    it('should combine both prompts into system message', async () => {
      const validJson = createValidBeatsJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateBeats({ scenario: validScenario });

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('You are Dani');
      expect(systemMessage.content).toContain('Gemini Image Generation Knowledge Base');
      expect(systemMessage.content).toContain('Gemini image generation best practices');
    });

    it('should extract JSON from markdown code blocks', async () => {
      const validJson = createValidBeatsJson();
      const markdownWrapped = '```json\n' + validJson + '\n```';
      mockCreate.mockResolvedValueOnce(createMockCompletion(markdownWrapped));

      const result = await generateBeats({ scenario: validScenario });

      expect(result.beats).toHaveLength(4);
    });

    it('should throw error when scenario is missing required fields', async () => {
      const incompleteScenario = { id: '' } as Scenario;

      await expect(
        generateBeats({ scenario: incompleteScenario })
      ).rejects.toThrow(/required/i);
    });

    it('should throw error when response has no content', async () => {
      mockCreate.mockResolvedValueOnce({
        choices: [{ message: { content: '' } }],
      });

      await expect(generateBeats({ scenario: validScenario })).rejects.toThrow(
        /No content|No valid JSON/i
      );
    });

    it('should include scenario fields in user prompt', async () => {
      const validJson = createValidBeatsJson();
      mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

      await generateBeats({ scenario: validScenario });

      const callArgs = mockCreate.mock.calls[0][0];
      const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

      expect(userMessage.content).toContain('scenario-1');
      expect(userMessage.content).toContain('The Morning Ritual');
      expect(userMessage.content).toContain('morning routines');
      expect(userMessage.content).toContain('Try it free');
    });

    // Image context tests
    describe('with imageContext', () => {
      it('should include product image context with start placement instructions', async () => {
        const validJson = createBeatsWithProductImageJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 1,
          roles: ['first_frame'],
          images: [
            { role: 'first_frame', imageType: 'product', description: 'Coffee product photo' },
          ],
        };

        await generateBeats({
          scenario: validScenario,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).toContain('UPLOADED VISUAL ASSET');
        expect(userMessage.content).toContain('@image_1');
        expect(userMessage.content).toContain('Product photo');
        expect(userMessage.content).toContain('Coffee product photo');
        expect(userMessage.content).toContain('BEAT 1');
      });

      it('should include logo image context with end placement instructions', async () => {
        const beatsWithLogo = {
          scenarioId: 'scenario-1',
          beats: [
            {
              beatNumber: 1,
              timestamp: '0-3s',
              visualDescription: 'Opening hook',
              imagePrompt: 'Dynamic opening shot, commercial photography. 16:9 aspect ratio.',
              cameraAngle: 'wide shot',
              mood: 'Energetic',
              keyElements: ['action', 'energy'],
            },
            {
              beatNumber: 2,
              timestamp: '3-7s',
              visualDescription: 'Product benefit',
              imagePrompt: 'Product demonstration, lifestyle photography. 16:9 aspect ratio.',
              cameraAngle: 'medium shot',
              mood: 'Engaging',
              keyElements: ['product', 'benefit'],
            },
            {
              beatNumber: 3,
              timestamp: '7-10s',
              visualDescription: 'Brand moment with logo',
              imagePrompt: 'with @image_1 (brand logo) positioned in lower corner, clean background. 16:9 aspect ratio.',
              cameraAngle: 'medium close-up',
              mood: 'Professional',
              keyElements: ['logo', 'CTA', 'brand'],
            },
          ],
          styleNotes: 'Professional, brand-focused.',
        };

        mockCreate.mockResolvedValueOnce(createMockCompletion(JSON.stringify(beatsWithLogo)));

        const imageContext: ImageContext = {
          count: 1,
          roles: ['end_frame'],
          images: [
            { role: 'end_frame', imageType: 'logo', description: 'Brand logo' },
          ],
        };

        await generateBeats({
          scenario: validScenario,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).toContain('Brand logo');
        expect(userMessage.content).toContain('FINAL BEAT');
        expect(userMessage.content).toContain('@image_1');
      });

      it('should not include image context when none provided', async () => {
        const validJson = createValidBeatsJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        await generateBeats({
          scenario: validScenario,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).not.toContain('UPLOADED VISUAL ASSET');
        expect(userMessage.content).not.toContain('@image_');
      });

      it('should not include image context when count is 0', async () => {
        const validJson = createValidBeatsJson();
        mockCreate.mockResolvedValueOnce(createMockCompletion(validJson));

        const imageContext: ImageContext = {
          count: 0,
          roles: [],
        };

        await generateBeats({
          scenario: validScenario,
          imageContext,
        });

        const callArgs = mockCreate.mock.calls[0][0];
        const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');

        expect(userMessage.content).not.toContain('UPLOADED VISUAL ASSET');
      });
    });
  });
});
