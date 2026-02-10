import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import { getTimeouts } from '@/lib/config/timeout-config';
import { sanitizeForPrompt } from '@/lib/security/prompt-sanitizer';
import { withRetry } from '@/lib/services/retry';
import {
  BeatsResponseSchema,
  type Scenario,
  type BeatsResponse,
  type ImageRole,
  type ImageType,
} from '@/lib/schemas';

/**
 * Individual image details for beat generation
 */
export interface ImageDetail {
  role: ImageRole;
  imageType: ImageType;
  description?: string;
  base64?: string; // Optional: for passing to image generation
}

/**
 * Context about uploaded images for beat generation
 * This comes from the images uploaded in Step 3 of the wizard
 */
export interface ImageContext {
  count: number;
  roles: ImageRole[];
  images?: ImageDetail[];
}

/**
 * Input parameters for beat generation
 */
export interface GenerateBeatsInput {
  scenario: Scenario;
  imageContext?: ImageContext;
}

/**
 * Build the user prompt for beat generation based on the scenario
 */
function buildUserPrompt(input: GenerateBeatsInput): string {
  const { scenario, imageContext } = input;

  let userPrompt = `Generate visual beats for this video ad scenario:

**Scenario ID:** ${scenario.id}
**Title:** ${sanitizeForPrompt(scenario.title)}
**Concept Overview:** ${sanitizeForPrompt(scenario.conceptOverview)}
**Hook:** ${sanitizeForPrompt(scenario.hook)}
**Scene Description:** ${sanitizeForPrompt(scenario.sceneDescription)}
**Spoken Line:** ${sanitizeForPrompt(scenario.spokenLine)}
**On-Screen Text:** ${sanitizeForPrompt(scenario.onScreenText)}
**CTA:** ${sanitizeForPrompt(scenario.cta)}
**Platform Notes:** ${sanitizeForPrompt(scenario.platformNotes)}

**VIDEO DURATION:** 10 seconds (single continuous scene)`;

  // Add image context if an image was uploaded (from Step 3)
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
      ? `**CRITICAL - PRODUCT IMAGE INTEGRATION:**
- Feature @image_1 in BEAT 1 (0-2s hook section)
- The product MUST be prominently featured in the first beat's imagePrompt
- Build your opening visual around this product
- Include "@image_1" syntax in the imagePrompt for beat 1
- Example: "featuring @image_1 (the product) prominently displayed..."`
      : `**CRITICAL - LOGO IMAGE INTEGRATION:**
- Feature @image_1 in the FINAL BEAT (CTA section)
- The logo MUST appear in the last beat's imagePrompt
- Build the closing/CTA visual around this brand moment
- Include "@image_1" syntax in the imagePrompt for the final beat
- Example: "with @image_1 (brand logo) positioned in lower corner..."`;

    userPrompt += `

---
**UPLOADED VISUAL ASSET (from Step 3)**

The client has uploaded 1 image that MUST be integrated into the beats:
- **@image_1**: ${typeLabel}${description}

${placementInstructions}

**INTEGRATION REQUIREMENTS:**
1. Use @image_1 syntax in the relevant beat's imagePrompt
2. Use the description to understand what the image shows
3. Describe cinematically HOW @image_1 appears in that frame
4. The placement is determined by image type (product=first beat, logo=last beat)
5. The uploaded image will be composited with the generated image`;
  }

  userPrompt += `

CRITICAL REQUIREMENTS:
- Generate 3-4 beats covering the full 10-second video
- Each beat must have all required fields
- Image prompts must be 50-150 words and optimized for Gemini/Imagen
- Maintain visual consistency across beats
- Return ONLY valid JSON`;

  return userPrompt;
}

/**
 * Validate that image references are correctly placed based on image type
 */
function validateImagePlacement(
  beats: Array<{ beatNumber: number; imagePrompt: string }>,
  imageContext?: ImageContext
): { valid: boolean; feedback: string } {
  if (!imageContext || imageContext.count === 0 || !imageContext.images?.length) {
    return { valid: true, feedback: '' };
  }

  const image = imageContext.images[0];
  const issues: string[] = [];

  if (image.imageType === 'product') {
    // Product should be in first beat
    const firstBeat = beats.find(b => b.beatNumber === 1);
    if (firstBeat && !firstBeat.imagePrompt.includes('@image_1')) {
      issues.push('Product image (@image_1) must be referenced in Beat 1 imagePrompt');
    }
  } else if (image.imageType === 'logo') {
    // Logo should be in last beat
    const lastBeat = beats.reduce((max, b) => b.beatNumber > max.beatNumber ? b : max, beats[0]);
    if (lastBeat && !lastBeat.imagePrompt.includes('@image_1')) {
      issues.push('Logo image (@image_1) must be referenced in the final beat\'s imagePrompt');
    }
  }

  return {
    valid: issues.length === 0,
    feedback: issues.join('. '),
  };
}

/**
 * Generate visual beats from a scenario using the Dani agent.
 *
 * This function handles the complete beat generation flow:
 * - Building the user prompt with scenario data
 * - Including image context from Step 3 uploads for integration
 * - Extracting JSON from potentially markdown-wrapped responses
 * - Validating the response against BeatsResponseSchema
 * - Retrying if image placement is incorrect
 *
 * @param input - The beat generation input containing scenario and optional image context
 * @returns Promise resolving to validated BeatsResponse
 * @throws Error if validation fails, JSON extraction fails, or OpenAI call fails
 */
export async function generateBeats(
  input: GenerateBeatsInput
): Promise<BeatsResponse> {
  const { scenario, imageContext } = input;

  // Validate required scenario fields
  if (!scenario || !scenario.id || !scenario.sceneDescription) {
    throw new Error(
      'Missing required scenario fields: id and sceneDescription are required'
    );
  }

  // Load Dani prompt from markdown file
  const daniPrompt = await loadPrompt('dani');
  const daniKB = await loadPrompt('danipromptsbase');

  // Log both files loading for verification
  console.log(`[Dani] Loaded dani.md (${daniPrompt.length} chars, ~${Math.round(daniPrompt.length / 4)} tokens)`);
  console.log(`[Dani] Loaded danipromptsbase.md (${daniKB.length} chars, ~${Math.round(daniKB.length / 4)} tokens)`);

  // Combine into enhanced system prompt
  const systemPrompt = `${daniPrompt}\n\n## Gemini Image Generation Knowledge Base\n\nThe following is your specialized reference for creating image prompts optimized for Gemini 3 (Imagen):\n\n${daniKB}`;

  console.log(`[Dani] Combined system prompt: ${systemPrompt.length} chars (~${Math.round(systemPrompt.length / 4)} tokens)`);

  // Build user prompt with scenario and image context
  const userPrompt = buildUserPrompt(input);

  const model = getAgentModel('dani');
  const timeouts = getTimeouts('beats', model);

  return withRetry<BeatsResponse>({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    model,
    maxTokens: 2000,
    timeout: timeouts.apiCall,
    agentName: 'Dani',
    validate: (parsed, attempt) => {
      // Debug: Log beat count
      const beatsArray = (parsed as { beats?: unknown[] }).beats;
      console.log(`[Dani] Attempt ${attempt + 1} - Generated ${beatsArray?.length || 0} beats`);

      // Check image placement before schema validation
      if (beatsArray && Array.isArray(beatsArray)) {
        const placementCheck = validateImagePlacement(
          beatsArray as Array<{ beatNumber: number; imagePrompt: string }>,
          imageContext
        );
        if (!placementCheck.valid) {
          return {
            success: false,
            feedback: `IMAGE PLACEMENT ERROR: ${placementCheck.feedback}. Please regenerate beats with correct @image_1 placement.`,
          };
        }
      }

      // Validate with BeatsResponseSchema
      const validationResult = BeatsResponseSchema.safeParse(parsed);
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
