/**
 * Server-only brief parser with OpenAI structured outputs.
 * This module uses the OpenAI SDK and must NOT be imported by client components.
 *
 * For client-side parsing, use brief-parser.client.ts instead.
 */
// Note: This file should only be imported by server components/routes
// import 'server-only'; // Uncomment when server-only package is properly configured

import OpenAI from 'openai';
import { CreativeBriefSchema, type CreativeBrief } from '@/lib/schemas';

// Re-export client-safe regex parser for server-side convenience
export { parseBriefRegex } from './brief-parser.client';

// Lazy-loaded OpenAI client (only initialized when actually needed)
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openai) {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openai;
}

/**
 * Result of a brief parsing operation
 */
export interface BriefParseResult {
  success: boolean;
  brief: CreativeBrief | null;
  method: 'structured' | 'regex' | 'none';
  error?: string;
}

/**
 * Parse Creative Brief using OpenAI structured outputs with JSON mode.
 * Uses the LLM to extract structured data from the markdown-formatted brief.
 *
 * @param content - The raw content containing the Creative Brief
 * @returns Parsed and validated CreativeBrief or null if parsing fails
 */
export async function parseBriefStructured(content: string): Promise<CreativeBrief | null> {
  try {
    const response = await getOpenAIClient().chat.completions.create({
      model: 'gpt-3.5-turbo',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are a data extraction assistant. Extract the Creative Brief fields from the provided content and return them as a JSON object with these exact fields:
- marketingGoal (required): The marketing goal or objective
- brandName (required): The brand or company name
- product (required): The product or service being advertised
- industry (required): The industry or sector
- targetAudience (required): The target audience description
- platform (required): The target platform (TikTok, Instagram, YouTube, etc.)
- tone (required): The tone or style of the ad
- additionalNotes (optional): Any additional notes or requirements

Return ONLY a valid JSON object with these fields. If a field cannot be found, use an empty string for required fields.`,
        },
        {
          role: 'user',
          content: `Extract the Creative Brief from this content:\n\n${content}`,
        },
      ],
      temperature: 0,
      max_tokens: 1000,
    });

    const jsonContent = response.choices[0]?.message?.content;
    if (!jsonContent) {
      console.error('Brief parser: No content in OpenAI response');
      return null;
    }

    // Parse the JSON response
    const parsed = JSON.parse(jsonContent);

    // Validate with Zod schema
    const result = CreativeBriefSchema.safeParse(parsed);
    if (!result.success) {
      console.error('Brief parser: Schema validation failed:', result.error.format());
      return null;
    }

    return result.data;
  } catch (error) {
    console.error('Brief parser: Structured parsing failed:', error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Parse Creative Brief from content, trying structured output first with regex fallback.
 *
 * @param content - The raw content containing the Creative Brief
 * @returns BriefParseResult with the parsed brief and method used
 */
export async function parseBrief(content: string): Promise<BriefParseResult> {
  // Import the client-safe regex parser
  const { parseBriefRegex } = await import('./brief-parser.client');

  // Check if content contains a Creative Brief marker
  if (!content.includes('CREATIVE BRIEF')) {
    return {
      success: false,
      brief: null,
      method: 'none',
      error: 'No Creative Brief marker found in content',
    };
  }

  // Try structured parsing first
  const structuredBrief = await parseBriefStructured(content);
  if (structuredBrief) {
    return {
      success: true,
      brief: structuredBrief,
      method: 'structured',
    };
  }

  console.warn('Brief parser: Falling back to regex parsing');

  // Use regex parsing as fallback
  const regexBrief = parseBriefRegex(content);
  if (regexBrief) {
    return {
      success: true,
      brief: regexBrief,
      method: 'regex',
    };
  }

  // Both methods failed
  return {
    success: false,
    brief: null,
    method: 'none',
    error: 'Both structured and regex parsing failed',
  };
}
