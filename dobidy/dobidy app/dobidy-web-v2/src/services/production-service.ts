import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import { sanitizeForPrompt } from '@/lib/security/prompt-sanitizer';
import { parseCarmenOutput } from '@/lib/carmen-parser';
import type {
  CreativeBrief,
  Scenario,
  ImageRole,
  ImageType,
} from '@/lib/types';

// Re-export for backwards compatibility
export { parseCarmenOutput };

/**
 * Individual image details for production prompt generation
 */
export interface ImageDetail {
  role: ImageRole;
  imageType: ImageType;
  description?: string;
}

/**
 * Image context for production prompt generation
 */
export interface ImageContext {
  count: number;
  roles: ImageRole[];
  images: ImageDetail[];
}

/**
 * Input for production prompt generation (supports both single and multi-scene)
 */
export interface ProductionInput {
  scenario: Scenario;
  creativeBrief: CreativeBrief;
  imageContext?: ImageContext;
}

/**
 * Result of production prompt generation (single-scene)
 */
export interface ProductionPromptResult {
  prompt: string;
  negativePrompt?: string;
}

/**
 * Result of production prompt generation (multi-scene)
 */
export interface MultiSceneProductionResult {
  prompt: string;
  negativePrompt?: string;
  sceneBreakdown: { sceneNumber: number; prompt: string }[];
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
  const systemPrompt = `${carmenPrompt}\n\n## Video Prompt Engineering Knowledge Base\n\nThe following is your specialized reference for creating AI video generation prompts. Use this to enhance your cinematography, motion design, and platform-specific tuning:\n\n${carmenKB}`;

  console.log(`[Carmen] Combined system prompt: ${systemPrompt.length} chars (~${Math.round(systemPrompt.length / 4)} tokens)`);
  console.log(`[Carmen] Using model: ${getAgentModel('carmen')}`);

  // Build image context section if an image is available
  let imageContextSection = '';
  if (imageContext && imageContext.count > 0 && imageContext.images && imageContext.images.length > 0) {
    const image = imageContext.images[0];
    const typeLabels: Record<ImageType, string> = {
      product: 'Product photo',
      logo: 'Brand logo',
    };
    const typeLabel = typeLabels[image.imageType] || 'Image';
    const description = image.description ? ` - "${sanitizeForPrompt(image.description)}"` : '';

    // Type-specific placement instructions
    const placementInstructions = image.imageType === 'product'
      ? `**PRODUCT IMAGE → Feature at VIDEO START (0-2s):**
- Open the video with @image_1 in frame
- Build the hook around this product visual
- Example: "Open on @image_1 resting on surface, soft light, camera pushes in..."`
      : `**LOGO IMAGE → Feature at VIDEO END (7-10s):**
- Close the video with @image_1 as the final brand moment
- Build the CTA around this logo reveal
- Example: "...hold on scene as @image_1 elegantly fades in, clean backdrop"`;

    imageContextSection = `
## Reference Image Available
The user has uploaded 1 image that MUST be incorporated into the video:

- **@image_1**: ${typeLabel}${description}

${placementInstructions}

**CRITICAL REQUIREMENTS:**
1. You MUST include @image_1 in your production prompt
2. Use the image description to understand WHAT the image shows
3. Describe cinematically HOW the image appears, moves, or transitions
4. Follow the placement instructions above based on image type
5. Missing the image reference will cause video generation to fail`;
  }

  // Handle both new single-scene format and legacy multi-scene format
  // New format has: sceneDescription, spokenLine, onScreenText
  // Legacy format has: script, messageFlow
  const isNewFormat = 'sceneDescription' in scenario && scenario.sceneDescription;

  // Build script section based on format
  const scriptSection = isNewFormat
    ? `**Title:** ${sanitizeForPrompt(scenario.title)}

**Concept:** ${sanitizeForPrompt(scenario.conceptOverview)}

**Hook (0-2s):** "${sanitizeForPrompt(scenario.hook)}"

**Scene Description (ONE continuous scene):**
${sanitizeForPrompt(scenario.sceneDescription)}

**Spoken Line:**
"${sanitizeForPrompt(scenario.spokenLine)}"

**On-Screen Text:**
${sanitizeForPrompt(scenario.onScreenText)}

**CTA (7-10s):** ${sanitizeForPrompt(scenario.cta)}`
    : `**Title:** ${sanitizeForPrompt(scenario.title)}

**Concept:** ${sanitizeForPrompt(scenario.conceptOverview)}

**Hook:** "${sanitizeForPrompt(scenario.hook)}"

**Script:**
${sanitizeForPrompt((scenario as unknown as { script?: string }).script || 'No script provided')}

**CTA:** ${sanitizeForPrompt(scenario.cta)}`;

  // Build user prompt with scenario and creative brief fields
  const userPrompt = `Create production-ready AI video prompts for this approved ${isNewFormat ? 'single-scene ' : ''}ad script:

## Approved Script

${scriptSection}

## Context
- **Platform:** ${sanitizeForPrompt(creativeBrief.platform)}
- **Tone/Style:** ${sanitizeForPrompt(creativeBrief.tone)}
- **Target Audience:** ${sanitizeForPrompt(creativeBrief.targetAudience)}
- **Brand:** ${sanitizeForPrompt(creativeBrief.brandName)}
- **Product:** ${sanitizeForPrompt(creativeBrief.product)}
${imageContextSection}

## Requirements
Create ONE prompt following the format specified in your instructions:
${isNewFormat ? `
**CRITICAL: This is a SINGLE CONTINUOUS SCENE - NO cuts, NO transitions.**
The video must be ONE 10-second continuous shot that can be rendered by Kling AI.
` : ''}
**PRODUCTION PROMPT** (max 1700 characters) with detailed cinematic direction including:
- Scene composition and subjects
- Camera work and movement${isNewFormat ? ' (ONE continuous camera move)' : ''}
- Lighting design
- Visual tone and style
- Audio atmosphere
${imageContext && imageContext.count > 0 ? '- **Image references** using @image_N syntax where appropriate' : ''}

**CRITICAL: Production prompt must not exceed 1700 characters. Be concise and impactful.**

The prompt should be directly usable in Kling AI video generation.`;

  // Create streaming request to OpenAI
  const stream = await openai.chat.completions.create({
    model: getAgentModel('carmen'),
    max_tokens: 1500, // Increased to ensure full response (~6000 chars max)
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

  // Parse and validate output character count
  const parsed = parseCarmenOutput(accumulated);
  const MAX_PROD_CHARS = 1700;

  console.log(`[Carmen] Production prompt: ${parsed.prompt.length} characters`);

  // Validate production prompt length
  if (parsed.prompt.length > MAX_PROD_CHARS) {
    const overage = parsed.prompt.length - MAX_PROD_CHARS;
    const percentage = Math.round((overage / MAX_PROD_CHARS) * 100);
    console.warn(`[Carmen] PRODUCTION PROMPT EXCEEDS LIMIT by ${overage} characters (${percentage}% over)`);
    console.warn(`[Carmen] Expected: ${MAX_PROD_CHARS} chars | Actual: ${parsed.prompt.length} chars`);
  } else {
    console.log(`[Carmen] Production prompt within limit (${MAX_PROD_CHARS - parsed.prompt.length} characters remaining)`);
  }
}
