import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ConversationOrchestrator,
  getOrchestrator,
  resetOrchestrator,
} from '../conversation-orchestrator';

// Helper to create a mock streaming response
function createMockStreamResponse(content: string, ok = true) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(content));
      controller.close();
    },
  });

  return {
    ok,
    status: ok ? 200 : 500,
    body: stream,
    json: () =>
      Promise.resolve(ok ? { content } : { error: 'Server error' }),
  };
}

// Helper to create mock JSON response
function createMockJsonResponse(data: unknown, ok = true) {
  return {
    ok,
    status: ok ? 200 : 400,
    body: null,
    json: () => Promise.resolve(data),
  };
}

describe('ConversationOrchestrator', () => {
  let orchestrator: ConversationOrchestrator;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // Clear localStorage to prevent state leakage between tests
    localStorage.clear();

    // Reset singleton and create fresh instance
    resetOrchestrator();
    orchestrator = new ConversationOrchestrator();

    // Mock crypto.randomUUID
    vi.stubGlobal('crypto', {
      randomUUID: () => 'test-uuid-' + Math.random().toString(36).substring(7),
    });

    // Set up mock fetch
    mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe('getState', () => {
    it('should return initial state', () => {
      const state = orchestrator.getState();
      expect(state.messages).toEqual([]);
      expect(state.stage).toBe('discovery');
      expect(state.isStreaming).toBe(false);
      expect(state.error).toBeNull();
      expect(state.creativeBrief).toBeNull();
      expect(state.scenarios).toEqual([]);
      expect(state.selectedScenario).toBeNull();
      expect(state.productionPrompt).toBeNull();
    });

    it('should return a copy of state, not the original', () => {
      const state1 = orchestrator.getState();
      const state2 = orchestrator.getState();
      expect(state1).not.toBe(state2);
      expect(state1).toEqual(state2);
    });
  });

  describe('startConversation', () => {
    it('should call the chat API with initial greeting', async () => {
      mockFetch.mockResolvedValueOnce(
        createMockStreamResponse('Hello! I am Abil, your creative strategist.')
      );

      await orchestrator.startConversation();

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('Hello, I want to create a video ad.'),
        signal: expect.any(AbortSignal),
      });
    });

    it('should add assistant message to state after response', async () => {
      const responseContent = 'Hello! I am Abil, your creative strategist.';
      mockFetch.mockResolvedValueOnce(createMockStreamResponse(responseContent));

      await orchestrator.startConversation();

      const state = orchestrator.getState();
      expect(state.messages).toHaveLength(1);
      expect(state.messages[0].role).toBe('assistant');
      expect(state.messages[0].content).toBe(responseContent);
    });

    it('should emit state_changed event', async () => {
      mockFetch.mockResolvedValueOnce(
        createMockStreamResponse('Hello!')
      );

      const stateChangedCallback = vi.fn();
      orchestrator.on('state_changed', stateChangedCallback);

      await orchestrator.startConversation();

      expect(stateChangedCallback).toHaveBeenCalled();
    });

    it('should emit stream_chunk events during streaming', async () => {
      mockFetch.mockResolvedValueOnce(createMockStreamResponse('Hello!'));

      const streamChunkCallback = vi.fn();
      orchestrator.on('stream_chunk', streamChunkCallback);

      await orchestrator.startConversation();

      expect(streamChunkCallback).toHaveBeenCalledWith('Hello!');
    });

    it('should set isStreaming to true during call and false after', async () => {
      let streamingDuringCall = false;
      mockFetch.mockImplementation(() => {
        streamingDuringCall = orchestrator.getState().isStreaming;
        return Promise.resolve(createMockStreamResponse('Hello!'));
      });

      await orchestrator.startConversation();

      expect(streamingDuringCall).toBe(true);
      expect(orchestrator.getState().isStreaming).toBe(false);
    });

    it('should not allow starting conversation while already streaming', async () => {
      mockFetch.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve(createMockStreamResponse('Hello!')), 100)
          )
      );

      const promise1 = orchestrator.startConversation();
      const promise2 = orchestrator.startConversation();

      await Promise.all([promise1, promise2]);

      // Should only have made one API call
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('should handle API errors gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Server error' }),
      });

      const errorCallback = vi.fn();
      orchestrator.on('error', errorCallback);

      await orchestrator.startConversation();

      expect(errorCallback).toHaveBeenCalled();
      expect(orchestrator.getState().error).toBeTruthy();
      expect(orchestrator.getState().isStreaming).toBe(false);
    });
  });

  describe('sendMessage', () => {
    it('should add user message before making API call', async () => {
      mockFetch.mockResolvedValueOnce(
        createMockStreamResponse('Sure, tell me about your brand.')
      );

      await orchestrator.sendMessage('I want to promote my coffee brand.');

      const state = orchestrator.getState();
      expect(state.messages).toHaveLength(2);
      expect(state.messages[0].role).toBe('user');
      expect(state.messages[0].content).toBe('I want to promote my coffee brand.');
      expect(state.messages[1].role).toBe('assistant');
    });

    it('should call the chat API with all previous messages', async () => {
      // First, start a conversation
      mockFetch.mockResolvedValueOnce(createMockStreamResponse('Hello!'));
      await orchestrator.startConversation();

      // Then send a message
      mockFetch.mockResolvedValueOnce(
        createMockStreamResponse('Great! Tell me more.')
      );
      await orchestrator.sendMessage('I want to create an ad.');

      expect(mockFetch).toHaveBeenCalledTimes(2);
      const lastCall = mockFetch.mock.calls[1];
      const body = JSON.parse(lastCall[1].body);
      expect(body.messages).toHaveLength(2); // Assistant greeting + user message
    });

    it('should emit message_added event for both user and assistant messages', async () => {
      mockFetch.mockResolvedValueOnce(createMockStreamResponse('Response'));

      const messageAddedCallback = vi.fn();
      orchestrator.on('message_added', messageAddedCallback);

      await orchestrator.sendMessage('Hello');

      // Should be called twice: once for user message, once for assistant
      expect(messageAddedCallback).toHaveBeenCalledTimes(2);
    });

    it('should detect CREATIVE BRIEF in response and transition to brief-review stage', async () => {
      const briefContent = `Here's your **CREATIVE BRIEF**

**Brand Name:** TestBrand
**Industry:** Technology
**Product:** Mobile App
**Value Proposition:** Save time and money
**Target Audience:** Young professionals
**Marketing Goal:** Increase downloads
**Platform:** TikTok
**Tone:** Professional`;

      mockFetch.mockResolvedValueOnce(createMockStreamResponse(briefContent));

      await orchestrator.sendMessage('Here is my brand info');

      const state = orchestrator.getState();
      // Should have detected and parsed the brief
      expect(state.stage).toBe('brief-review');
      expect(state.creativeBrief).not.toBeNull();
    });

    it('should serialize concurrent sendMessage calls using lock', async () => {
      // Track the order of operations
      const operationOrder: string[] = [];

      // Create delayed responses - second message starts first but message 1 response is faster
      mockFetch
        .mockImplementationOnce(async () => {
          operationOrder.push('fetch1-start');
          await new Promise((resolve) => setTimeout(resolve, 50));
          operationOrder.push('fetch1-end');
          return createMockStreamResponse('Response 1');
        })
        .mockImplementationOnce(async () => {
          operationOrder.push('fetch2-start');
          await new Promise((resolve) => setTimeout(resolve, 20));
          operationOrder.push('fetch2-end');
          return createMockStreamResponse('Response 2');
        });

      // Send two messages concurrently (simulating double-click)
      const promise1 = orchestrator.sendMessage('Message 1');
      const promise2 = orchestrator.sendMessage('Message 2');

      await Promise.all([promise1, promise2]);

      // Verify fetch calls were serialized (fetch2 started after fetch1 ended)
      expect(operationOrder).toEqual([
        'fetch1-start',
        'fetch1-end',
        'fetch2-start',
        'fetch2-end',
      ]);

      // Verify messages appear in correct order
      const state = orchestrator.getState();
      expect(state.messages).toHaveLength(4); // 2 user + 2 assistant messages
      expect(state.messages[0].content).toBe('Message 1');
      expect(state.messages[1].content).toBe('Response 1');
      expect(state.messages[2].content).toBe('Message 2');
      expect(state.messages[3].content).toBe('Response 2');
    });

    it('should not drop concurrent sendMessage calls', async () => {
      mockFetch
        .mockResolvedValueOnce(createMockStreamResponse('Response 1'))
        .mockResolvedValueOnce(createMockStreamResponse('Response 2'))
        .mockResolvedValueOnce(createMockStreamResponse('Response 3'));

      // Send three messages concurrently
      const promises = [
        orchestrator.sendMessage('Message 1'),
        orchestrator.sendMessage('Message 2'),
        orchestrator.sendMessage('Message 3'),
      ];

      await Promise.all(promises);

      // All three should be processed
      expect(mockFetch).toHaveBeenCalledTimes(3);

      const state = orchestrator.getState();
      expect(state.messages).toHaveLength(6); // 3 user + 3 assistant messages
    });
  });

  describe('generateScenarios', () => {
    beforeEach(async () => {
      // Set up state with a creative brief
      const briefContent = `**CREATIVE BRIEF**
**Brand Name:** TestBrand
**Industry:** Technology
**Product:** Mobile App
**Value Proposition:** Save time
**Target Audience:** Professionals
**Marketing Goal:** Downloads
**Platform:** TikTok
**Tone:** Professional`;

      mockFetch.mockResolvedValueOnce(createMockStreamResponse(briefContent));
      await orchestrator.sendMessage('Here is my info');
    });

    it('should call the scenarios API with creative brief', async () => {
      const scenarios = [
        { id: '1', title: 'Scenario 1', script: 'Test script one for the ad', hook: 'Hook 1', cta: 'CTA 1' },
        { id: '2', title: 'Scenario 2', script: 'Test script two for the ad', hook: 'Hook 2', cta: 'CTA 2' },
        { id: '3', title: 'Scenario 3', script: 'Test script three for ad', hook: 'Hook 3', cta: 'CTA 3' },
      ];
      mockFetch.mockResolvedValueOnce(
        createMockJsonResponse({ scenarios })
      );

      await orchestrator.generateScenarios();

      expect(mockFetch).toHaveBeenCalledWith('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.stringContaining('creativeBrief'),
        signal: expect.any(AbortSignal),
      });
    });

    it('should update scenarios in state after successful response', async () => {
      const scenarios = [
        { id: '1', title: 'Scenario 1', script: 'Test script one for the ad', hook: 'Hook 1', cta: 'CTA 1' },
        { id: '2', title: 'Scenario 2', script: 'Test script two for the ad', hook: 'Hook 2', cta: 'CTA 2' },
        { id: '3', title: 'Scenario 3', script: 'Test script three for ad', hook: 'Hook 3', cta: 'CTA 3' },
      ];
      mockFetch.mockResolvedValueOnce(
        createMockJsonResponse({ scenarios })
      );

      await orchestrator.generateScenarios();

      const state = orchestrator.getState();
      expect(state.scenarios).toHaveLength(3);
      expect(state.stage).toBe('scenario-selection');
    });

    it('should transition to scenario-selection stage after success', async () => {
      const scenarios = [
        { id: '1', title: 'S1', script: 'Script one', hook: 'H1', cta: 'C1' },
        { id: '2', title: 'S2', script: 'Script two', hook: 'H2', cta: 'C2' },
        { id: '3', title: 'S3', script: 'Script three', hook: 'H3', cta: 'C3' },
      ];
      mockFetch.mockResolvedValueOnce(
        createMockJsonResponse({ scenarios })
      );

      await orchestrator.generateScenarios();

      expect(orchestrator.getState().stage).toBe('scenario-selection');
    });

    it('should handle API errors and emit error event', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Failed to generate scenarios' }),
      });

      const errorCallback = vi.fn();
      orchestrator.on('error', errorCallback);

      await orchestrator.generateScenarios();

      expect(errorCallback).toHaveBeenCalled();
      expect(orchestrator.getState().error).toBeTruthy();
    });

    it('should reject if no creative brief is available', async () => {
      // Clear localStorage to ensure no persisted state
      localStorage.clear();

      // Create a fresh orchestrator without a brief
      resetOrchestrator();
      const freshOrchestrator = new ConversationOrchestrator();
      vi.stubGlobal('fetch', mockFetch);

      const errorCallback = vi.fn();
      freshOrchestrator.on('error', errorCallback);

      await freshOrchestrator.generateScenarios();

      expect(errorCallback).toHaveBeenCalled();
      expect(freshOrchestrator.getState().error).toContain('creative brief');
    });

    it('should support revision with feedback', async () => {
      const scenarios = [
        { id: '1', title: 'S1', script: 'Script', hook: 'H', cta: 'C', conceptOverview: 'Concept', messageFlow: 'Flow', platformNotes: 'Notes' },
        { id: '2', title: 'S2', script: 'Script', hook: 'H', cta: 'C', conceptOverview: 'Concept', messageFlow: 'Flow', platformNotes: 'Notes' },
        { id: '3', title: 'S3', script: 'Script', hook: 'H', cta: 'C', conceptOverview: 'Concept', messageFlow: 'Flow', platformNotes: 'Notes' },
      ];
      mockFetch.mockResolvedValueOnce(createMockJsonResponse({ scenarios }));
      await orchestrator.generateScenarios();

      mockFetch.mockResolvedValueOnce(createMockJsonResponse({ scenarios }));
      await orchestrator.generateScenarios('More humor please', scenarios);

      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
      const body = JSON.parse(lastCall[1].body);
      expect(body.feedback).toBe('More humor please');
      expect(body.previousScenarios).toEqual(scenarios);
    });
  });

  describe('selectScenario', () => {
    it('should update selectedScenario in state', () => {
      const scenario = {
        id: '1',
        title: 'Test Scenario',
        script: 'Test script',
        hook: 'Test hook',
        cta: 'Test CTA',
        conceptOverview: 'Test concept',
        messageFlow: 'Test flow',
        platformNotes: 'Test notes',
      };

      orchestrator.selectScenario(scenario);

      expect(orchestrator.getState().selectedScenario).toEqual(scenario);
    });

    it('should allow deselecting scenario by passing null', () => {
      const scenario = { id: '1', title: 'Test', script: 'Test', hook: 'H', cta: 'C', conceptOverview: 'C', messageFlow: 'F', platformNotes: 'N' };
      orchestrator.selectScenario(scenario);
      orchestrator.selectScenario(null);

      expect(orchestrator.getState().selectedScenario).toBeNull();
    });

    it('should emit state_changed event', () => {
      const stateChangedCallback = vi.fn();
      orchestrator.on('state_changed', stateChangedCallback);

      orchestrator.selectScenario({ id: '1', title: 'T', script: 'S', hook: 'H', cta: 'C', conceptOverview: 'C', messageFlow: 'F', platformNotes: 'N' });

      expect(stateChangedCallback).toHaveBeenCalled();
    });
  });

  describe('reset', () => {
    it('should reset all state to initial values', async () => {
      // Make some state changes
      mockFetch.mockResolvedValueOnce(createMockStreamResponse('Hello!'));
      await orchestrator.startConversation();

      orchestrator.reset();

      const state = orchestrator.getState();
      expect(state.messages).toEqual([]);
      expect(state.stage).toBe('discovery');
      expect(state.isStreaming).toBe(false);
      expect(state.error).toBeNull();
    });

    it('should emit state_changed event', () => {
      const stateChangedCallback = vi.fn();
      orchestrator.on('state_changed', stateChangedCallback);

      orchestrator.reset();

      expect(stateChangedCallback).toHaveBeenCalled();
    });
  });

  describe('clearError', () => {
    it('should clear the error from state', async () => {
      // Add error handler to prevent unhandled error event
      const errorHandler = vi.fn();
      orchestrator.on('error', errorHandler);

      // Cause an error
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Test error' }),
      });
      await orchestrator.startConversation();

      expect(orchestrator.getState().error).toBeTruthy();
      expect(errorHandler).toHaveBeenCalled();

      orchestrator.clearError();

      expect(orchestrator.getState().error).toBeNull();
    });
  });

  describe('singleton', () => {
    it('getOrchestrator should return the same instance', () => {
      resetOrchestrator();
      const instance1 = getOrchestrator();
      const instance2 = getOrchestrator();

      expect(instance1).toBe(instance2);
    });

    it('resetOrchestrator should create a new instance', () => {
      const instance1 = getOrchestrator();
      resetOrchestrator();
      const instance2 = getOrchestrator();

      expect(instance1).not.toBe(instance2);
    });
  });
});
