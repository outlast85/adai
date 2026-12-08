import OpenAI from 'openai';

let _openai: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!_openai) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'OPENAI_API_KEY environment variable is required. ' +
        'Please add it to your .env.local file.'
      );
    }
    _openai = new OpenAI({ apiKey });
  }
  return _openai;
}

// Deprecated: Use getOpenAIClient() instead
// Kept for backward compatibility - will throw on first access if no API key
export const openai = new Proxy({} as OpenAI, {
  get(_, prop) {
    return getOpenAIClient()[prop as keyof OpenAI];
  },
});

export const MODEL = 'gpt-4o-mini';
