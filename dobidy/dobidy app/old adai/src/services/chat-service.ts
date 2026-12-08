import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import type { Message, DiscoveryData } from '@/lib/types';

/**
 * Stream chat responses from the Abil agent.
 *
 * This async generator function handles streaming responses from OpenAI,
 * yielding the full accumulated content on each chunk.
 *
 * @param messages - The conversation message history
 * @param discoveryData - Optional discovery data gathered so far
 * @yields The full accumulated response content on each chunk
 */
export async function* streamChat(
  messages: Message[],
  discoveryData?: DiscoveryData
): AsyncGenerator<string, void, unknown> {
  // Load Abil system prompt
  let systemPrompt = await loadPrompt('abil');

  // Append discoveryData to system prompt if present
  if (discoveryData && Object.keys(discoveryData).length > 0) {
    systemPrompt += `\n\n## Information Gathered So Far\n${JSON.stringify(discoveryData, null, 2)}\n\nDo not ask again for information that has already been provided.`;
  }

  // Create streaming request to OpenAI
  const stream = await openai.chat.completions.create({
    model: getAgentModel('abil'),
    max_tokens: 1024,
    stream: true,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    ],
  });

  // Accumulate content across chunks
  let accumulated = '';

  // Stream OpenAI responses, yielding full accumulated content on each chunk
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content || '';
    if (text) {
      accumulated += text;
      yield accumulated;
    }
  }
}
