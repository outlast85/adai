import { describe, it, expect, vi, beforeEach } from 'vitest';
import { withRetry } from '../retry';

// Mock OpenAI client
vi.mock('@/lib/openai/client', () => ({
  openai: {
    chat: {
      completions: {
        create: vi.fn(),
      },
    },
  },
}));

import { openai } from '@/lib/openai/client';
const mockCreate = vi.mocked(openai.chat.completions.create);

function mockResponse(content: string) {
  return { choices: [{ message: { content } }] };
}

describe('withRetry', () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it('returns data on first attempt when valid', async () => {
    mockCreate.mockResolvedValueOnce(mockResponse('{"value": 42}') as never);

    const result = await withRetry({
      messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }],
      model: 'gpt-4o-mini',
      maxTokens: 500,
      agentName: 'Test',
      validate: (parsed) => {
        const data = parsed as { value: number };
        return { success: true, data };
      },
    });

    expect(result).toEqual({ value: 42 });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('retries on JSON extraction failure', async () => {
    // First call returns non-JSON
    mockCreate.mockResolvedValueOnce(mockResponse('not json at all') as never);
    // Second call returns valid JSON
    mockCreate.mockResolvedValueOnce(mockResponse('{"ok": true}') as never);

    const result = await withRetry({
      messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }],
      model: 'gpt-4o-mini',
      maxTokens: 500,
      agentName: 'Test',
      validate: (parsed) => ({ success: true, data: parsed as { ok: boolean } }),
    });

    expect(result).toEqual({ ok: true });
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('retries on validation failure with feedback', async () => {
    mockCreate.mockResolvedValueOnce(mockResponse('{"count": 1}') as never);
    mockCreate.mockResolvedValueOnce(mockResponse('{"count": 3}') as never);

    let attempt = 0;
    const result = await withRetry({
      messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }],
      model: 'gpt-4o-mini',
      maxTokens: 500,
      agentName: 'Test',
      validate: (parsed) => {
        const data = parsed as { count: number };
        if (data.count < 3) {
          return { success: false, feedback: 'Need at least 3' };
        }
        return { success: true, data };
      },
    });

    expect(result).toEqual({ count: 3 });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    // Check that feedback was appended to messages
    const secondCallMessages = mockCreate.mock.calls[1][0].messages;
    expect(secondCallMessages).toContainEqual(
      expect.objectContaining({ role: 'user', content: 'Need at least 3' })
    );
  });

  it('throws after max retries exhausted', async () => {
    mockCreate.mockResolvedValue(mockResponse('not json') as never);

    await expect(
      withRetry({
        messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }],
        model: 'gpt-4o-mini',
        maxTokens: 500,
        maxRetries: 1,
        agentName: 'Test',
        validate: () => ({ success: true, data: {} }),
      })
    ).rejects.toThrow();

    // 1 initial + 1 retry = 2
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('throws when response has no content', async () => {
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: null } }] } as never);

    await expect(
      withRetry({
        messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }],
        model: 'gpt-4o-mini',
        maxTokens: 500,
        agentName: 'Test',
        validate: () => ({ success: true, data: {} }),
      })
    ).rejects.toThrow('No content in OpenAI response');
  });

  it('handles markdown-wrapped JSON', async () => {
    mockCreate.mockResolvedValueOnce(
      mockResponse('```json\n{"items": [1,2,3]}\n```') as never
    );

    const result = await withRetry({
      messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }],
      model: 'gpt-4o-mini',
      maxTokens: 500,
      agentName: 'Test',
      validate: (parsed) => ({ success: true, data: parsed as { items: number[] } }),
    });

    expect(result).toEqual({ items: [1, 2, 3] });
  });
});
