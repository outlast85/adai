/**
 * Shared Retry Logic for AI Agent Services
 *
 * Encapsulates the common pattern used by Bisli (scenarios) and Dani (beats):
 * 1. Call OpenAI with messages
 * 2. Extract JSON from response
 * 3. Validate the parsed result
 * 4. Retry with feedback if validation fails
 */

import { openai } from '@/lib/openai/client';
import { extractJsonFromResponse } from '@/lib/utils/json-extract';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export interface RetryOptions<T> {
  /** The initial message array (system + user) */
  messages: ChatMessage[];
  /** OpenAI model to use */
  model: string;
  /** Max tokens for the response */
  maxTokens: number;
  /** Maximum retry attempts (default: 2) */
  maxRetries?: number;
  /** Timeout for the OpenAI API call in ms */
  timeout?: number;
  /** Agent name for logging */
  agentName: string;
  /**
   * Validate the parsed JSON object.
   * Return `{ success: true, data }` if valid.
   * Return `{ success: false, feedback }` if invalid — feedback is sent as a retry prompt.
   */
  validate: (
    parsed: unknown,
    attempt: number
  ) => { success: true; data: T } | { success: false; feedback: string };
}

/**
 * Call OpenAI with automatic retry on JSON extraction or validation failure.
 *
 * On each failed attempt the AI's response and a feedback message are appended
 * to the conversation so the model can self-correct.
 */
export async function withRetry<T>(options: RetryOptions<T>): Promise<T> {
  const {
    model,
    maxTokens,
    maxRetries = 2,
    timeout = 90_000,
    agentName,
    validate,
  } = options;

  let messages: ChatMessage[] = [...options.messages];
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // Call OpenAI
    const response = await openai.chat.completions.create(
      { model, max_tokens: maxTokens, messages },
      { timeout }
    );

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    // Extract JSON
    let jsonString: string;
    try {
      jsonString = extractJsonFromResponse(content);
    } catch (extractError) {
      lastError = extractError instanceof Error ? extractError : new Error('JSON extraction failed');
      console.log(`[${agentName}] Attempt ${attempt + 1}: JSON extraction failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: 'Your response was not valid JSON. Please return ONLY a valid JSON object.' },
      ];
      continue;
    }

    // Parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonString);
    } catch (parseError) {
      const msg = parseError instanceof Error ? parseError.message : 'Unknown parse error';
      lastError = new Error(`Invalid JSON in AI response: ${msg}`);
      console.log(`[${agentName}] Attempt ${attempt + 1}: JSON parse failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: 'Your JSON was malformed. Please return ONLY a valid JSON object.' },
      ];
      continue;
    }

    // Validate
    const result = validate(parsed, attempt);
    if (result.success) {
      console.log(`[${agentName}] Success on attempt ${attempt + 1}`);
      return result.data;
    }

    // Validation failed — retry with feedback
    lastError = new Error(result.feedback);
    if (attempt < maxRetries) {
      console.log(`[${agentName}] Attempt ${attempt + 1}: Validation failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: result.feedback },
      ];
    }
  }

  throw lastError || new Error(`${agentName}: Failed after retries`);
}
