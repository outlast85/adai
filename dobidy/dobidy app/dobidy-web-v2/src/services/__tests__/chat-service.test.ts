import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamChat } from '../chat-service';
import { createMockStreamingResponse } from '@/test/mocks/openai';
import { createMessage, createDiscoveryData } from '@/test/factories';
import type { Message, DiscoveryData } from '@/lib/types';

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

describe('chat-service', () => {
  const sampleMessages: Message[] = [
    createMessage({
      id: 'msg-1',
      role: 'user',
      content: 'I want to create a video ad for my coffee brand.',
    }),
  ];

  const sampleDiscoveryData: DiscoveryData = createDiscoveryData({
    brandName: 'BrewMaster Coffee',
    industry: 'Food & Beverage',
    product: 'Premium Coffee Beans',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // Re-setup mock implementations after clearAllMocks
    mockLoadPrompt.mockResolvedValue('You are Abil, the creative strategist.');
    mockGetAgentModel.mockReturnValue('gpt-4o-mini');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('streamChat', () => {
    it('should stream response chunks and yield delta only (not accumulated)', async () => {
      const chunks = ['Hello', ', how', ' can', ' I', ' help', ' you?'];
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(chunks));

      const results: string[] = [];
      for await (const content of streamChat(sampleMessages)) {
        results.push(content);
      }

      // V2 yields only delta (new text) on each chunk, not accumulated
      expect(results).toHaveLength(6);
      expect(results[0]).toBe('Hello');
      expect(results[1]).toBe(', how');
      expect(results[2]).toBe(' can');
      expect(results[3]).toBe(' I');
      expect(results[4]).toBe(' help');
      expect(results[5]).toBe(' you?');
    });

    it('should yield all deltas that can be concatenated to full response', async () => {
      const chunks = ['Hello', ' world', '!'];
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(chunks));

      const results: string[] = [];
      for await (const content of streamChat(sampleMessages)) {
        results.push(content);
      }

      // Concatenating all deltas should give the full response
      const fullResponse = results.join('');
      expect(fullResponse).toBe('Hello world!');
    });

    it('should load the Abil system prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Hi!']));

      // Consume the generator
      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      expect(mockLoadPrompt).toHaveBeenCalledWith('abil');
    });

    it('should append discoveryData to system prompt when provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamChat(sampleMessages, sampleDiscoveryData)) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledTimes(1);
      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('Information Gathered So Far');
      expect(systemMessage.content).toContain('BrewMaster Coffee');
      expect(systemMessage.content).toContain('Food & Beverage');
      expect(systemMessage.content).toContain('Premium Coffee Beans');
    });

    it('should not append discoveryData when empty object provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamChat(sampleMessages, {})) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).not.toContain('Information Gathered So Far');
    });

    it('should not append discoveryData when undefined', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).not.toContain('Information Gathered So Far');
    });

    it('should call OpenAI with streaming enabled', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Hi']));

      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          stream: true,
          model: 'gpt-4o-mini',
        })
      );
    });

    it('should convert messages to OpenAI format', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));
      const messages: Message[] = [
        createMessage({ id: '1', role: 'user', content: 'Hello' }),
        createMessage({ id: '2', role: 'assistant', content: 'Hi there!' }),
        createMessage({ id: '3', role: 'user', content: 'Tell me more' }),
      ];

      for await (const _ of streamChat(messages)) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const openaiMessages = callArgs.messages;

      // Should have system message + 3 chat messages
      expect(openaiMessages).toHaveLength(4);
      expect(openaiMessages[0].role).toBe('system');
      // User messages are sanitized (wrapped in delimiters)
      expect(openaiMessages[1].role).toBe('user');
      expect(openaiMessages[1].content).toContain('Hello');
      expect(openaiMessages[1].content).toContain('<<<USER_INPUT>>>');
      expect(openaiMessages[2]).toEqual({ role: 'assistant', content: 'Hi there!' });
      expect(openaiMessages[3].role).toBe('user');
      expect(openaiMessages[3].content).toContain('Tell me more');
      expect(openaiMessages[3].content).toContain('<<<USER_INPUT>>>');
    });

    it('should handle empty streaming response', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse([]));

      const results: string[] = [];
      for await (const content of streamChat(sampleMessages)) {
        results.push(content);
      }

      expect(results).toHaveLength(0);
    });

    it('should use max_tokens of 1024', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Hi']));

      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          max_tokens: 1024,
        })
      );
    });

    it('should handle discoveryData with partial fields', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      const partialData: DiscoveryData = {
        brandName: 'TestBrand',
      };

      for await (const _ of streamChat(sampleMessages, partialData)) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).toContain('Information Gathered So Far');
      expect(systemMessage.content).toContain('TestBrand');
    });
  });
});
