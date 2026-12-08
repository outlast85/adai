import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the openai client module to prevent OPENAI_API_KEY requirement
vi.mock('@/lib/openai/client', () => ({
  openai: {
    chat: {
      completions: {
        create: vi.fn(),
      },
    },
  },
}));

import {
  WizardOrchestrator,
  getOrchestrator,
  resetOrchestrator,
} from '../wizard-orchestrator';
import type { Message, CreativeBrief, Scenario, DiscoveryData } from '@/lib/types';

// Helper to create a mock streaming response
function createMockStreamResponse(chunks: string[]): Response {
  let chunkIndex = 0;
  const encoder = new TextEncoder();

  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: async () => {
          if (chunkIndex >= chunks.length) {
            return { done: true, value: undefined };
          }
          const chunk = chunks[chunkIndex++];
          return { done: false, value: encoder.encode(chunk) };
        },
        releaseLock: vi.fn(),
      }),
    },
  } as unknown as Response;
}

// Helper to create a mock JSON response
function createMockJsonResponse(data: object, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => data,
    body: null,
  } as unknown as Response;
}

describe('WizardOrchestrator', () => {
  beforeEach(() => {
    resetOrchestrator();
    vi.clearAllMocks();
  });

  afterEach(() => {
    resetOrchestrator();
  });

  describe('singleton', () => {
    it('getOrchestrator returns same instance', () => {
      const instance1 = getOrchestrator();
      const instance2 = getOrchestrator();
      expect(instance1).toBe(instance2);
    });

    it('resetOrchestrator creates new instance', () => {
      const instance1 = getOrchestrator();
      resetOrchestrator();
      const instance2 = getOrchestrator();
      expect(instance1).not.toBe(instance2);
    });

    it('resetOrchestrator removes all listeners', () => {
      const orchestrator = getOrchestrator();
      const listener = vi.fn();
      orchestrator.on('chat:start', listener);

      resetOrchestrator();

      // Get new instance and emit - old listener should not be called
      const newOrchestrator = getOrchestrator();
      newOrchestrator.emit('chat:start');
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('request locking', () => {
    it('prevents concurrent API calls', async () => {
      const orchestrator = new WizardOrchestrator();
      const callOrder: number[] = [];

      // Mock fetch to track call order
      vi.mocked(fetch).mockImplementation(async () => {
        callOrder.push(callOrder.length + 1);
        await new Promise((resolve) => setTimeout(resolve, 50));
        return createMockStreamResponse(['Response']);
      });

      const callbacks = {
        onStreamingStart: vi.fn(),
        onStreamingContent: vi.fn(),
        onStreamingEnd: vi.fn(),
        onUserMessage: vi.fn(),
        onAssistantMessage: vi.fn(),
        onDiscoveryUpdate: vi.fn(),
        onBriefDetected: vi.fn(),
        onError: vi.fn(),
      };

      // Start two requests at the same time
      const promise1 = orchestrator.sendMessage('First', [], {}, callbacks);
      const promise2 = orchestrator.sendMessage('Second', [], {}, callbacks);

      await Promise.all([promise1, promise2]);

      // Both calls should complete sequentially (locked)
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(callOrder).toEqual([1, 2]);
    });

    it('releases lock after completion', async () => {
      const orchestrator = new WizardOrchestrator();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Done']));

      const callbacks = {
        onStreamingStart: vi.fn(),
        onStreamingContent: vi.fn(),
        onStreamingEnd: vi.fn(),
        onUserMessage: vi.fn(),
        onAssistantMessage: vi.fn(),
        onDiscoveryUpdate: vi.fn(),
        onBriefDetected: vi.fn(),
        onError: vi.fn(),
      };

      await orchestrator.sendMessage('Test', [], {}, callbacks);

      // Should be unlocked after completion
      expect(orchestrator.isLocked).toBe(false);
    });

    it('releases lock on error', async () => {
      const orchestrator = new WizardOrchestrator();

      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      const callbacks = {
        onStreamingStart: vi.fn(),
        onStreamingContent: vi.fn(),
        onStreamingEnd: vi.fn(),
        onUserMessage: vi.fn(),
        onAssistantMessage: vi.fn(),
        onDiscoveryUpdate: vi.fn(),
        onBriefDetected: vi.fn(),
        onError: vi.fn(),
      };

      await expect(orchestrator.sendMessage('Test', [], {}, callbacks)).rejects.toThrow();

      // Should be unlocked even after error
      expect(orchestrator.isLocked).toBe(false);
    });
  });

  describe('sendMessage', () => {
    const createCallbacks = () => ({
      onStreamingStart: vi.fn(),
      onStreamingContent: vi.fn(),
      onStreamingEnd: vi.fn(),
      onUserMessage: vi.fn(),
      onAssistantMessage: vi.fn(),
      onDiscoveryUpdate: vi.fn(),
      onBriefDetected: vi.fn(),
      onError: vi.fn(),
    });

    it('calls onStreamingStart callback', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Hello']));

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(callbacks.onStreamingStart).toHaveBeenCalledTimes(1);
    });

    it('calls onStreamingContent with accumulated text', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Hello', ' World']));

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(callbacks.onStreamingContent).toHaveBeenCalledWith('Hello');
      expect(callbacks.onStreamingContent).toHaveBeenCalledWith('Hello World');
    });

    it('calls onStreamingEnd on completion', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Response']));

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(callbacks.onStreamingEnd).toHaveBeenCalled();
    });

    it('calls onUserMessage before API call', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();
      let userMessageCalledBeforeFetch = false;

      callbacks.onUserMessage.mockImplementation(() => {
        userMessageCalledBeforeFetch = !vi.mocked(fetch).mock.calls.length;
      });

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Response']));

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(userMessageCalledBeforeFetch).toBe(true);
      expect(callbacks.onUserMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'user',
          content: 'Hi',
        })
      );
    });

    it('calls onAssistantMessage after completion', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['AI response']));

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(callbacks.onAssistantMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'assistant',
          content: 'AI response',
        })
      );
    });

    it('calls onDiscoveryUpdate with extracted data', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Response']));

      const existingDiscovery: DiscoveryData = { brandName: 'Test' };
      await orchestrator.sendMessage('Our platform is TikTok', [], existingDiscovery, callbacks);

      expect(callbacks.onDiscoveryUpdate).toHaveBeenCalled();
    });

    it('calls onBriefDetected when brief found', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      const briefResponse = `
CREATIVE BRIEF

**Brand:** TestBrand
**Industry:** Tech
**Product/Service:** TestProduct
**Value Proposition:** Best product ever
**Target Audience:** Everyone
**Marketing Goal:** Brand Awareness
**Platform:** TikTok
**Tone/Style:** Fun
**Additional Notes:** None
`;

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse([briefResponse]));

      await orchestrator.sendMessage('Create brief', [], {}, callbacks);

      expect(callbacks.onBriefDetected).toHaveBeenCalledWith(
        expect.objectContaining({
          brandName: 'TestBrand',
          platform: 'TikTok',
        })
      );
    });

    it('calls onError on failure', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = createCallbacks();

      vi.mocked(fetch).mockRejectedValue(new Error('Network error'));

      await expect(orchestrator.sendMessage('Hi', [], {}, callbacks)).rejects.toThrow();

      expect(callbacks.onError).toHaveBeenCalledWith('Network error');
    });

    it('calls onError with timeout message on AbortError', async () => {
      const orchestrator = new WizardOrchestrator({ overallTimeout: 1 });
      const callbacks = createCallbacks();

      // Simulate a response that respects the abort signal
      vi.mocked(fetch).mockImplementation(async (_, options) => {
        const signal = (options as RequestInit)?.signal;
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(resolve, 100);
          if (signal) {
            signal.addEventListener('abort', () => {
              clearTimeout(timeout);
              const error = new Error('The operation was aborted');
              error.name = 'AbortError';
              reject(error);
            });
          }
        });
        return createMockStreamResponse(['Response']);
      });

      await expect(orchestrator.sendMessage('Hi', [], {}, callbacks)).rejects.toThrow();

      expect(callbacks.onError).toHaveBeenCalledWith('Request timed out');
    });
  });

  describe('generateScenarios', () => {
    const mockBrief: CreativeBrief = {
      marketingGoal: 'Goal',
      brandName: 'Test',
      product: 'Product',
      industry: 'Tech',
      targetAudience: 'Audience',
      platform: 'TikTok',
      tone: 'Fun',
    };

    const mockScenarios: Scenario[] = [
      {
        id: '1',
        title: 'Scenario 1',
        conceptOverview: 'Overview 1',
        hook: 'Hook 1',
        messageFlow: 'Flow 1',
        cta: 'CTA 1',
        script: 'Script one two three four five six seven eight nine ten eleven twelve.',
        platformNotes: 'Notes 1',
      },
      {
        id: '2',
        title: 'Scenario 2',
        conceptOverview: 'Overview 2',
        hook: 'Hook 2',
        messageFlow: 'Flow 2',
        cta: 'CTA 2',
        script: 'Script two.',
        platformNotes: 'Notes 2',
      },
      {
        id: '3',
        title: 'Scenario 3',
        conceptOverview: 'Overview 3',
        hook: 'Hook 3',
        messageFlow: 'Flow 3',
        cta: 'CTA 3',
        script: 'Script three.',
        platformNotes: 'Notes 3',
      },
    ];

    it('calls onStart callback', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockJsonResponse({ scenarios: mockScenarios })
      );

      await orchestrator.generateScenarios(mockBrief, [], callbacks);

      expect(callbacks.onStart).toHaveBeenCalledTimes(1);
    });

    it('calls onComplete with scenarios', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockJsonResponse({ scenarios: mockScenarios })
      );

      await orchestrator.generateScenarios(mockBrief, [], callbacks);

      expect(callbacks.onComplete).toHaveBeenCalledWith(mockScenarios);
    });

    it('includes image context when images provided', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockJsonResponse({ scenarios: mockScenarios })
      );

      const images = [
        {
          base64: 'abc123',
          mimeType: 'image/png' as const,
          fileName: 'test.png',
          fileSize: 1000,
          role: 'reference' as const,
          imageType: 'product' as const,
          description: 'Product image',
        },
      ];

      await orchestrator.generateScenarios(mockBrief, images, callbacks);

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('imageContext'),
        })
      );
    });

    it('calls onError on failure', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockJsonResponse({ error: 'Generation failed' }, false, 500)
      );

      await expect(
        orchestrator.generateScenarios(mockBrief, [], callbacks)
      ).rejects.toThrow();

      expect(callbacks.onError).toHaveBeenCalledWith('Generation failed');
    });
  });

  describe('generateProduction', () => {
    const mockScenario: Scenario = {
      id: '1',
      title: 'Test Scenario',
      conceptOverview: 'Overview',
      hook: 'Hook',
      messageFlow: 'Flow',
      cta: 'CTA',
      script: 'Test script content here.',
      platformNotes: 'Notes',
    };

    const mockBrief: CreativeBrief = {
      marketingGoal: 'Goal',
      brandName: 'Test',
      product: 'Product',
      industry: 'Tech',
      targetAudience: 'Audience',
      platform: 'TikTok',
      tone: 'Fun',
    };

    it('calls onStart callback', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onChunk: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockStreamResponse(['PRODUCTION PROMPT:\nTest prompt'])
      );

      await orchestrator.generateProduction(mockScenario, mockBrief, [], callbacks);

      expect(callbacks.onStart).toHaveBeenCalledTimes(1);
    });

    it('calls onChunk with streamed content', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onChunk: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockStreamResponse(['PRODUCTION', ' PROMPT:\nTest prompt'])
      );

      await orchestrator.generateProduction(mockScenario, mockBrief, [], callbacks);

      expect(callbacks.onChunk).toHaveBeenCalledWith('PRODUCTION');
      expect(callbacks.onChunk).toHaveBeenCalledWith('PRODUCTION PROMPT:\nTest prompt');
    });

    it('calls onComplete with parsed result', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onChunk: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      const response = 'PRODUCTION PROMPT:\nTest production prompt\n\nNEGATIVE PROMPT:\nNo blur';
      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse([response]));

      await orchestrator.generateProduction(mockScenario, mockBrief, [], callbacks);

      expect(callbacks.onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('Test production prompt'),
        })
      );
    });

    it('includes image context when images provided', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onChunk: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockResolvedValue(
        createMockStreamResponse(['PRODUCTION PROMPT:\nPrompt'])
      );

      const images = [
        {
          base64: 'abc123',
          mimeType: 'image/png' as const,
          fileName: 'test.png',
          fileSize: 1000,
          role: 'first_frame' as const,
          imageType: 'product' as const,
          description: 'First frame image',
        },
      ];

      await orchestrator.generateProduction(mockScenario, mockBrief, images, callbacks);

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('imageContext'),
        })
      );
    });

    it('calls onError on failure', async () => {
      const orchestrator = new WizardOrchestrator();
      const callbacks = {
        onStart: vi.fn(),
        onChunk: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      vi.mocked(fetch).mockRejectedValue(new Error('Production failed'));

      await expect(
        orchestrator.generateProduction(mockScenario, mockBrief, [], callbacks)
      ).rejects.toThrow();

      expect(callbacks.onError).toHaveBeenCalledWith('Production failed');
    });
  });

  describe('event emitting', () => {
    it('emits chat:start event', async () => {
      const orchestrator = new WizardOrchestrator();
      const listener = vi.fn();
      orchestrator.on('chat:start', listener);

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Hello']));

      const callbacks = {
        onStreamingStart: vi.fn(),
        onStreamingContent: vi.fn(),
        onStreamingEnd: vi.fn(),
        onUserMessage: vi.fn(),
        onAssistantMessage: vi.fn(),
        onDiscoveryUpdate: vi.fn(),
        onBriefDetected: vi.fn(),
        onError: vi.fn(),
      };

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(listener).toHaveBeenCalled();
    });

    it('emits chat:chunk events', async () => {
      const orchestrator = new WizardOrchestrator();
      const listener = vi.fn();
      orchestrator.on('chat:chunk', listener);

      vi.mocked(fetch).mockResolvedValue(createMockStreamResponse(['Hello', ' World']));

      const callbacks = {
        onStreamingStart: vi.fn(),
        onStreamingContent: vi.fn(),
        onStreamingEnd: vi.fn(),
        onUserMessage: vi.fn(),
        onAssistantMessage: vi.fn(),
        onDiscoveryUpdate: vi.fn(),
        onBriefDetected: vi.fn(),
        onError: vi.fn(),
      };

      await orchestrator.sendMessage('Hi', [], {}, callbacks);

      expect(listener).toHaveBeenCalledWith({ content: 'Hello' });
      expect(listener).toHaveBeenCalledWith({ content: 'Hello World' });
    });

    it('emits scenarios:complete event', async () => {
      const orchestrator = new WizardOrchestrator();
      const listener = vi.fn();
      orchestrator.on('scenarios:complete', listener);

      const mockScenarios = [
        { id: '1', title: 'S1', conceptOverview: 'O', hook: 'H', messageFlow: 'F', cta: 'C', script: 'S', platformNotes: 'N' },
        { id: '2', title: 'S2', conceptOverview: 'O', hook: 'H', messageFlow: 'F', cta: 'C', script: 'S', platformNotes: 'N' },
        { id: '3', title: 'S3', conceptOverview: 'O', hook: 'H', messageFlow: 'F', cta: 'C', script: 'S', platformNotes: 'N' },
      ];

      vi.mocked(fetch).mockResolvedValue(
        createMockJsonResponse({ scenarios: mockScenarios })
      );

      const callbacks = {
        onStart: vi.fn(),
        onComplete: vi.fn(),
        onError: vi.fn(),
      };

      const brief: CreativeBrief = {
        marketingGoal: 'T', brandName: 'T', product: 'T', industry: 'T',
        targetAudience: 'T', platform: 'T', tone: 'T',
      };

      await orchestrator.generateScenarios(brief, [], callbacks);

      expect(listener).toHaveBeenCalledWith({ scenarios: mockScenarios });
    });
  });
});
