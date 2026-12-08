import OpenAI from 'openai';

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
  throw new Error(
    'OPENAI_API_KEY environment variable is required. ' +
    'Please add it to your .env.local file.'
  );
}

export const openai = new OpenAI({ apiKey });

export const MODEL = 'gpt-3.5-turbo';
