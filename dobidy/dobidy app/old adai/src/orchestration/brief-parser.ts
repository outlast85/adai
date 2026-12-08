import OpenAI from 'openai';
import { CreativeBriefSchema, type CreativeBrief } from '@/lib/schemas';

// Lazy-loaded OpenAI client (only initialized when actually needed server-side)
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
- brandName (required): The brand or company name
- industry (required): The industry or sector
- product (required): The product or service being advertised
- valueProposition (required): The unique value proposition
- targetAudience (required): The target audience description
- marketingGoal (required): The marketing goal or objective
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
 * Parse Creative Brief using regex patterns.
 * This is the fallback method when structured parsing fails.
 * Matches markdown-formatted fields like **Field:** Value
 *
 * @param content - The raw content containing the Creative Brief
 * @returns Parsed CreativeBrief or null if required fields are missing
 */
export function parseBriefRegex(content: string): CreativeBrief | null {
  // Use non-greedy match that stops at newline or next field marker
  const brandMatch = content.match(/\*\*Brand:\*\*\s*([^\n*]+)/);
  const industryMatch = content.match(/\*\*Industry:\*\*\s*([^\n*]+)/);
  const productMatch = content.match(/\*\*Product\/Service:\*\*\s*([^\n*]+)/);
  const valueMatch = content.match(/\*\*Value Proposition:\*\*\s*([^\n*]+)/);
  const audienceMatch = content.match(/\*\*Target Audience:\*\*\s*([^\n*]+)/);
  const goalMatch = content.match(/\*\*Marketing Goal:\*\*\s*([^\n*]+)/);
  const platformMatch = content.match(/\*\*Platform:\*\*\s*([^\n*]+)/);
  const toneMatch = content.match(/\*\*Tone\/Style:\*\*\s*([^\n*]+)/);
  const notesMatch = content.match(/\*\*Additional Notes:\*\*\s*([^\n*]+)/);

  // Check for minimum required fields
  if (!brandMatch || !productMatch || !platformMatch) {
    console.error('Brief parser: Regex parsing failed - missing required fields (brand, product, or platform)');
    return null;
  }

  const briefData = {
    brandName: brandMatch[1].trim(),
    industry: industryMatch?.[1].trim() || '',
    product: productMatch[1].trim(),
    valueProposition: valueMatch?.[1].trim() || '',
    targetAudience: audienceMatch?.[1].trim() || '',
    marketingGoal: goalMatch?.[1].trim() || '',
    platform: platformMatch[1].trim(),
    tone: toneMatch?.[1].trim() || '',
    additionalNotes: notesMatch?.[1].trim(),
  };

  // Validate with Zod schema
  const result = CreativeBriefSchema.safeParse(briefData);
  if (!result.success) {
    console.error('Brief parser: Regex result failed schema validation:', result.error.format());
    return null;
  }

  return result.data;
}

/**
 * Parse Creative Brief from content, trying structured output first with regex fallback.
 *
 * @param content - The raw content containing the Creative Brief
 * @returns BriefParseResult with the parsed brief and method used
 */
export async function parseBrief(content: string): Promise<BriefParseResult> {
  // Check if content contains a Creative Brief marker
  if (!content.includes('CREATIVE BRIEF')) {
    return {
      success: false,
      brief: null,
      method: 'none',
      error: 'No Creative Brief marker found in content',
    };
  }

  // Skip OpenAI parsing if API key is not available (browser or misconfigured environment)
  const hasApiKey = !!process.env.OPENAI_API_KEY;

  // Try structured parsing first (only when API key is available)
  if (hasApiKey) {
    const structuredBrief = await parseBriefStructured(content);
    if (structuredBrief) {
      return {
        success: true,
        brief: structuredBrief,
        method: 'structured',
      };
    }
    console.warn('Brief parser: Falling back to regex parsing');
  }

  // Use regex parsing (works on both client and server)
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
