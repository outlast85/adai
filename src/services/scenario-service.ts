import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import { getTimeouts } from '@/lib/config/timeout-config';
import { sanitizeForPrompt } from '@/lib/security/prompt-sanitizer';
import { withRetry } from '@/lib/services/retry';
import {
  ScenariosResponseSchema,
  type CreativeBrief,
  type Scenario,
  type ScenariosResponse,
  type ImageRole,
  type ImageType,
} from '@/lib/schemas';

/**
 * Individual image details for scenario generation
 */
export interface ImageDetail {
  role: ImageRole;
  imageType: ImageType;
  description?: string;
}

/**
 * Context about uploaded images for scenario generation
 */
export interface ImageContext {
  count: number;
  roles: ImageRole[];
  images?: ImageDetail[];
}

/**
 * Input parameters for scenario generation
 */
export interface GenerateScenariosInput {
  creativeBrief: CreativeBrief;
  feedback?: string;
  previousScenarios?: Scenario[];
  imageContext?: ImageContext;
}

/**
 * Build the user prompt for scenario generation based on the creative brief
 * and optional revision context.
 */
function buildUserPrompt(input: GenerateScenariosInput): string {
  const { creativeBrief, feedback, previousScenarios, imageContext } = input;

  let userPrompt = `Generate 3 video ad scenarios based on this Creative Brief:

**Marketing Goal:** ${sanitizeForPrompt(creativeBrief.marketingGoal)}
**Brand:** ${sanitizeForPrompt(creativeBrief.brandName)}
**Product/Service:** ${sanitizeForPrompt(creativeBrief.product)}
**Industry:** ${sanitizeForPrompt(creativeBrief.industry)}
**Target Audience:** ${sanitizeForPrompt(creativeBrief.targetAudience)}
**Platform:** ${sanitizeForPrompt(creativeBrief.platform)}
**Tone/Style:** ${sanitizeForPrompt(creativeBrief.tone)}
${creativeBrief.additionalNotes ? `**Additional Notes:** ${sanitizeForPrompt(creativeBrief.additionalNotes)}` : ''}

**VIDEO DURATION:** 10 seconds`;

  // Add image context if an image was uploaded
  if (imageContext && imageContext.count > 0 && imageContext.images && imageContext.images.length > 0) {
    const image = imageContext.images[0];
    const typeLabels: Record<ImageType, string> = {
      'product': 'Product photo',
      'logo': 'Brand logo',
    };
    const typeLabel = typeLabels[image.imageType] || 'Image';
    const description = image.description ? ` - "${sanitizeForPrompt(image.description)}"` : '';

    // Type-specific placement instructions
    const placementInstructions = image.imageType === 'product'
      ? `**CRITICAL - PRODUCT IMAGE PLACEMENT:**
- Feature @image_1 from the START of the video (0-2s hook section)
- Build your HOOK around this product
- The product should be the visual centerpiece of the opening
- Show it prominently in the opening shot with dramatic reveal or close-up`
      : `**CRITICAL - LOGO IMAGE PLACEMENT:**
- Incorporate @image_1 LATER in the video (7-10s CTA section)
- Save the logo for the closing/CTA moment
- Build towards the logo reveal as the final brand moment
- The logo should appear as the satisfying conclusion`;

    userPrompt += `

---
**UPLOADED VISUAL ASSET**

The client has uploaded 1 image that MUST be featured in the video:
- **@image_1**: ${typeLabel}${description}

${placementInstructions}

**DESIGN REQUIREMENTS:**
1. Use @image_1 syntax in your Scene Description
2. Use the description to understand what the image shows
3. Describe cinematically HOW @image_1 appears, moves, or transforms
4. The placement is determined by image type - follow the instructions above`;
  }

  // Add revision context if this is a feedback request
  if (feedback && previousScenarios && previousScenarios.length > 0) {
    const previousTitles = previousScenarios
      .map((s) => `- "${sanitizeForPrompt(s.title)}": ${sanitizeForPrompt(s.conceptOverview)}`)
      .join('\n');
    userPrompt += `

---
**REVISION REQUEST**

The client reviewed the previous scenarios and wants something different.

**Previous scenarios (DO NOT repeat these concepts):**
${previousTitles}

**Client feedback:** "${sanitizeForPrompt(feedback)}"

Generate 3 NEW and DIFFERENT scenarios that address this feedback. Do not repeat or slightly modify the previous concepts.`;
  }

  userPrompt += `

CRITICAL REQUIREMENTS:
- Each spokenLine must contain 25-30 words maximum (for 10-second videos)
- Each scenario must be a SINGLE CONTINUOUS SCENE (no cuts, no transitions)
- Return ONLY valid JSON with the scenarios array`;

  return userPrompt;
}

/**
 * Count words in a string
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Check spoken line word counts for single-scene scenarios
 * Target: 25-30 words for 10-second videos (allowing 15-40 for flexibility)
 */
function checkWordCounts(scenarios: Array<{ spokenLine?: string }>): { valid: boolean; feedback: string } {
  const MIN_WORDS = 15;
  const MAX_WORDS = 40;
  const issues: string[] = [];

  scenarios.forEach((scenario, index) => {
    const wordCount = scenario.spokenLine ? countWords(scenario.spokenLine) : 0;
    if (wordCount < MIN_WORDS) {
      issues.push(`Scenario ${index + 1} spokenLine has only ${wordCount} words (minimum ${MIN_WORDS})`);
    } else if (wordCount > MAX_WORDS) {
      issues.push(`Scenario ${index + 1} spokenLine has ${wordCount} words (maximum ${MAX_WORDS})`);
    }
  });

  return {
    valid: issues.length === 0,
    feedback: issues.join('. '),
  };
}

/**
 * Generate 3 video ad scenarios using the Bisli agent.
 *
 * This function handles the complete scenario generation flow:
 * - Building the user prompt with creative brief data
 * - Handling revision requests with feedback and previous scenario exclusion
 * - Extracting JSON from potentially markdown-wrapped responses
 * - Validating the response against ScenariosResponseSchema
 * - Retrying with word count feedback if scripts are too short/long
 *
 * @param input - The scenario generation input containing creative brief and optional revision data
 * @returns Promise resolving to validated ScenariosResponse (array of 3 scenarios)
 * @throws Error if validation fails, JSON extraction fails, or OpenAI call fails
 */
export async function generateScenarios(
  input: GenerateScenariosInput
): Promise<ScenariosResponse> {
  const { creativeBrief } = input;

  // Validate required creative brief fields
  if (!creativeBrief || !creativeBrief.brandName || !creativeBrief.product) {
    throw new Error(
      'Missing required creative brief fields: brandName and product are required'
    );
  }

  // Load Bisli prompt from markdown file
  const bisliPrompt = await loadPrompt('bisli');
  const bisliKB = await loadPrompt('bislipromptsbase');

  // Log both files loading for verification
  console.log(`[Bisli] Loaded bisli.md (${bisliPrompt.length} chars, ~${Math.round(bisliPrompt.length / 4)} tokens)`);
  console.log(`[Bisli] Loaded bislipromptsbase.md (${bisliKB.length} chars, ~${Math.round(bisliKB.length / 4)} tokens)`);

  // Combine into enhanced system prompt
  const systemPrompt = `${bisliPrompt}\n\n## Ad Script Knowledge Base\n\nThe following is your specialized reference for creating short-form video ad scripts. Use this to structure hooks, CTAs, proofs, and platform-specific tuning:\n\n${bisliKB}`;

  console.log(`[Bisli] Combined system prompt: ${systemPrompt.length} chars (~${Math.round(systemPrompt.length / 4)} tokens)`);

  // Build user prompt with brief fields and revision context
  const userPrompt = buildUserPrompt(input);

  const model = getAgentModel('bisli');
  const timeouts = getTimeouts('scenarios', model);

  return withRetry<ScenariosResponse>({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    model,
    maxTokens: 1500,
    timeout: timeouts.apiCall,
    agentName: 'Bisli',
    validate: (parsed, attempt) => {
      // Extract scenarios array from response
      const scenariosArray = (parsed as { scenarios?: unknown }).scenarios;
      if (!scenariosArray || !Array.isArray(scenariosArray)) {
        return {
          success: false,
          feedback: 'Your response is missing the "scenarios" array. Return JSON with format: {"scenarios": [...]}',
        };
      }

      // Debug: Log word counts
      scenariosArray.forEach((scenario: { spokenLine?: string }, index: number) => {
        const wordCount = scenario.spokenLine ? countWords(scenario.spokenLine) : 0;
        console.log(`[Bisli] Attempt ${attempt + 1} - Scenario ${index + 1} spokenLine word count: ${wordCount}`);
      });

      // Check word counts
      const wordCountCheck = checkWordCounts(scenariosArray);
      if (!wordCountCheck.valid) {
        return {
          success: false,
          feedback: `WORD COUNT ERROR: ${wordCountCheck.feedback}. Each spokenLine MUST be 25-30 words (for 10-second videos). Please regenerate ALL scenarios with correct length. Keep spoken lines natural and conversational.`,
        };
      }

      // Validate with ScenariosResponseSchema
      const validationResult = ScenariosResponseSchema.safeParse(scenariosArray);
      if (!validationResult.success) {
        const issues = validationResult.error.issues
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('; ');
        return {
          success: false,
          feedback: `Validation error: ${issues}. Please fix these issues and regenerate.`,
        };
      }

      return { success: true, data: validationResult.data };
    },
  });
}
