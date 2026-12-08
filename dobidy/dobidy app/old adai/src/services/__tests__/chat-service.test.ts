import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { streamChat } from '../chat-service';
import { createMockStreamingResponse } from '@/test/mocks/openai';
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
  getAgentModel: vi.fn().mockReturnValue('gpt-4o-mini'),
}));

// Mock the prompt loader
vi.mock('@/lib/prompts/loader', () => ({
  loadPrompt: vi.fn().mockResolvedValue('You are Abil, the creative strategist.'),
}));

// Get the mocked modules
import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
const mockCreate = openai.chat.completions.create as ReturnType<typeof vi.fn>;
const mockLoadPrompt = loadPrompt as ReturnType<typeof vi.fn>;

describe('chat-service', () => {
  const sampleMessages: Message[] = [
    {
      id: 'msg-1',
      role: 'user',
      content: 'I want to create a video ad for my coffee brand.',
      timestamp: new Date(),
    },
  ];

  const sampleDiscoveryData: DiscoveryData = {
    brandName: 'BrewMaster Coffee',
    industry: 'Food & Beverage',
    product: 'Premium Coffee Beans',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('streamChat', () => {
    it('should stream response chunks and yield accumulated content', async () => {
      const chunks = ['Hello', ', how', ' can', ' I', ' help', ' you?'];
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(chunks));

      const results: string[] = [];
      for await (const content of streamChat(sampleMessages)) {
        results.push(content);
      }

      // Each yield should be the accumulated content
      expect(results[0]).toBe('Hello');
      expect(results[1]).toBe('Hello, how');
      expect(results[2]).toBe('Hello, how can');
      expect(results[results.length - 1]).toBe('Hello, how can I help you?');
    });

    it('should load the Abil system prompt', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Hi!']));

      // Consume the generator
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      expect(mockLoadPrompt).toHaveBeenCalledWith('abil');
    });

    it('should append discoveryData to system prompt when provided', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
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

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamChat(sampleMessages, {})) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).not.toContain('Information Gathered So Far');
    });

    it('should not append discoveryData when undefined', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Response']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const systemMessage = callArgs.messages.find((m: { role: string }) => m.role === 'system');

      expect(systemMessage.content).not.toContain('Information Gathered So Far');
    });

    it('should call OpenAI with streaming enabled', async () => {
      mockCreate.mockResolvedValueOnce(createMockStreamingResponse(['Hi']));

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
        { id: '1', role: 'user', content: 'Hello', timestamp: new Date() },
        { id: '2', role: 'assistant', content: 'Hi there!', timestamp: new Date() },
        { id: '3', role: 'user', content: 'Tell me more', timestamp: new Date() },
      ];

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamChat(messages)) {
        // Just consume
      }

      const callArgs = mockCreate.mock.calls[0][0];
      const openaiMessages = callArgs.messages;

      // Should have system message + 3 chat messages
      expect(openaiMessages).toHaveLength(4);
      expect(openaiMessages[0].role).toBe('system');
      expect(openaiMessages[1]).toEqual({ role: 'user', content: 'Hello' });
      expect(openaiMessages[2]).toEqual({ role: 'assistant', content: 'Hi there!' });
      expect(openaiMessages[3]).toEqual({ role: 'user', content: 'Tell me more' });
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

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamChat(sampleMessages)) {
        // Just consume
      }

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          max_tokens: 1024,
        })
      );
    });
  });
});
