import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import type { CreativeBrief, Scenario, ImageRole } from '@/lib/types';

/**
 * Image context for production prompt generation
 */
export interface ImageContext {
  count: number;
  roles: ImageRole[];
}

/**
 * Input for production prompt generation
 */
export interface ProductionInput {
  scenario: Scenario;
  creativeBrief: CreativeBrief;
  imageContext?: ImageContext;
}

/**
 * Result of production prompt generation
 */
export interface ProductionPromptResult {
  prompt: string;
  negativePrompt?: string;
}

/**
 * Parse Carmen's output into structured production and negative prompts
 *
 * @param accumulated - Full accumulated text from Carmen
 * @returns Structured result with production and optional negative prompt
 */
export function parseCarmenOutput(accumulated: string): ProductionPromptResult {
  const prodMatch = accumulated.match(/PRODUCTION PROMPT:\s*\n([\s\S]*?)(?:\n\nNEGATIVE PROMPT:|$)/i);
  const negMatch = accumulated.match(/NEGATIVE PROMPT:\s*\n([\s\S]*?)$/i);

  if (prodMatch) {
    return {
      prompt: prodMatch[1].trim(),
      negativePrompt: negMatch ? negMatch[1].trim() : undefined,
    };
  }

  // Fallback: treat as single production prompt (backward compatibility)
  return {
    prompt: accumulated.trim(),
    negativePrompt: undefined,
  };
}

/**
 * Stream production prompt from the Carmen agent.
 *
 * This async generator function handles streaming responses from OpenAI,
 * yielding the full accumulated content on each chunk.
 *
 * @param input - The scenario and creative brief for production prompt generation
 * @yields The full accumulated response content on each chunk
 */
export async function* streamProductionPrompt(
  input: ProductionInput
): AsyncGenerator<string, void, unknown> {
  const { scenario, creativeBrief, imageContext } = input;

  // Load Carmen system prompt and knowledge base
  const carmenPrompt = await loadPrompt('carmen');
  const carmenKB = await loadPrompt('carmenpromptsbase');

  // Log both files loading for verification
  console.log(`[Carmen] Loaded carmen.md (${carmenPrompt.length} chars, ~${Math.round(carmenPrompt.length / 4)} tokens)`);
  console.log(`[Carmen] Loaded carmenpromptsbase.md (${carmenKB.length} chars, ~${Math.round(carmenKB.length / 4)} tokens)`);

  // Combine into enhanced system prompt
  const systemPrompt = `${carmenPrompt}\n\n## AI Video Generation Knowledge Base\n\nThe following is your comprehensive reference for creating production-ready AI video prompts. Use this to enhance visual direction, cinematography vocabulary, platform optimization, and technical quality:\n\n${carmenKB}`;

  console.log(`[Carmen] Combined system prompt: ${systemPrompt.length} chars (~${Math.round(systemPrompt.length / 4)} tokens)`);
  console.log(`[Carmen] Using model: ${getAgentModel('carmen')}`);

  // Build image context section if images are available
  let imageContextSection = '';
  if (imageContext && imageContext.count > 0) {
    const imageDescriptions = imageContext.roles.map((role, index) => {
      const roleLabels: Record<ImageRole, string> = {
        reference: 'reference image (product/logo)',
        first_frame: 'first frame image (opens the video)',
        end_frame: 'end frame image (closes the video)',
      };
      return `- **Image ${index + 1}** (@image_${index + 1}): ${roleLabels[role]}`;
    });

    imageContextSection = `
## Reference Images Available
The user has uploaded ${imageContext.count} image(s) that should be incorporated into the video:
${imageDescriptions.join('\n')}

**CRITICAL REQUIREMENTS:**
1. You MUST include ALL ${imageContext.count} image reference(s) in your production prompt: ${imageContext.roles.map((_, i) => `\`@image_${i + 1}\``).join(', ')}
2. Describe how each image appears, moves, or transitions—not just that it exists
3. Missing any image reference will cause video generation to fail`;
  }

  // Build user prompt with scenario and creative brief fields
  const userPrompt = `Create production-ready AI video prompts for this approved ad script:

## Approved Script
${scenario.script}

## Context
- **Platform:** ${creativeBrief.platform}
- **Tone/Style:** ${creativeBrief.tone}
- **Target Audience:** ${creativeBrief.targetAudience}
- **Brand:** ${creativeBrief.brandName}
- **Product:** ${creativeBrief.product}
${imageContextSection}

## Requirements
Create TWO prompts following the format specified in your instructions:

**PRODUCTION PROMPT** (max 1700 characters) with detailed cinematic direction including:
- Scene composition and subjects
- Camera work and movement
- Lighting design
- Visual tone and style
- Audio atmosphere
- Any talent direction
${imageContext && imageContext.count > 0 ? '- **Image references** using @image_N syntax where appropriate' : ''}

**NEGATIVE PROMPT** (max 1000 characters) with elements to avoid in the video.

**CRITICAL: Production prompt must not exceed 1700 characters. Be concise and impactful.**

The prompts should be directly usable in Kling AI video generation tools.`;

  // Create streaming request to OpenAI
  const stream = await openai.chat.completions.create({
    model: getAgentModel('carmen'),
    max_tokens: 900, // ~3600 chars max, aligns with 1700 + 1000 char target
    stream: true,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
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

  // Parse and validate output character counts
  const parsed = parseCarmenOutput(accumulated);
  const MAX_PROD_CHARS = 1700;
  const MAX_NEG_CHARS = 1000;

  console.log(`[Carmen] Production prompt: ${parsed.prompt.length} characters`);
  if (parsed.negativePrompt) {
    console.log(`[Carmen] Negative prompt: ${parsed.negativePrompt.length} characters`);
  }

  // Validate production prompt length
  if (parsed.prompt.length > MAX_PROD_CHARS) {
    const overage = parsed.prompt.length - MAX_PROD_CHARS;
    const percentage = Math.round((overage / MAX_PROD_CHARS) * 100);
    console.warn(`⚠️ [Carmen] PRODUCTION PROMPT EXCEEDS LIMIT by ${overage} characters (${percentage}% over)`);
    console.warn(`⚠️ [Carmen] Expected: ${MAX_PROD_CHARS} chars | Actual: ${parsed.prompt.length} chars`);
  } else {
    console.log(`✓ [Carmen] Production prompt within limit (${MAX_PROD_CHARS - parsed.prompt.length} characters remaining)`);
  }

  // Validate negative prompt length (if present)
  if (parsed.negativePrompt && parsed.negativePrompt.length > MAX_NEG_CHARS) {
    const overage = parsed.negativePrompt.length - MAX_NEG_CHARS;
    console.warn(`⚠️ [Carmen] NEGATIVE PROMPT EXCEEDS LIMIT by ${overage} characters`);
  }
}
