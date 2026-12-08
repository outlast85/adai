/**
 * Client-safe brief parser using regex only.
 * This module can be safely imported by client components.
 * For server-side structured parsing with OpenAI, use brief-parser.ts instead.
 */

import { CreativeBriefSchema, type CreativeBrief } from '@/lib/schemas';

/**
 * Parse Creative Brief using regex patterns.
 * Matches markdown-formatted fields like **Field:** Value
 *
 * @param content - The raw content containing the Creative Brief
 * @returns Parsed CreativeBrief or null if required fields are missing
 */
export function parseBriefRegex(content: string): CreativeBrief | null {
  // Use non-greedy match that stops at newline or next field marker
  const goalMatch = content.match(/\*\*Marketing Goal:\*\*\s*([^\n*]+)/);
  const brandMatch = content.match(/\*\*Brand:\*\*\s*([^\n*]+)/);
  const productMatch = content.match(/\*\*Product\/Service:\*\*\s*([^\n*]+)/);
  const industryMatch = content.match(/\*\*Industry:\*\*\s*([^\n*]+)/);
  const audienceMatch = content.match(/\*\*Target Audience:\*\*\s*([^\n*]+)/);
  const platformMatch = content.match(/\*\*Platform:\*\*\s*([^\n*]+)/);
  const toneMatch = content.match(/\*\*Tone\/Style:\*\*\s*([^\n*]+)/);
  const notesMatch = content.match(/\*\*Additional Notes:\*\*\s*([^\n*]+)/);

  // Check for minimum required fields
  if (!goalMatch || !brandMatch || !productMatch || !platformMatch) {
    console.error('Brief parser: Regex parsing failed - missing required fields (goal, brand, product, or platform)');
    return null;
  }

  const briefData = {
    marketingGoal: goalMatch[1].trim(),
    brandName: brandMatch[1].trim(),
    product: productMatch[1].trim(),
    industry: industryMatch?.[1].trim() || '',
    targetAudience: audienceMatch?.[1].trim() || '',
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
