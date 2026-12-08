import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import {
  ScenariosResponseSchema,
  type CreativeBrief,
  type Scenario,
  type ScenariosResponse,
  type ImageRole,
} from '@/lib/schemas';

/**
 * Context about uploaded images for scenario generation
 */
export interface ImageContext {
  count: number;
  roles: ImageRole[];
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

**Brand:** ${creativeBrief.brandName}
**Industry:** ${creativeBrief.industry}
**Product/Service:** ${creativeBrief.product}
**Value Proposition:** ${creativeBrief.valueProposition}
**Target Audience:** ${creativeBrief.targetAudience}
**Marketing Goal:** ${creativeBrief.marketingGoal}
**Platform:** ${creativeBrief.platform}
**Tone/Style:** ${creativeBrief.tone}
${creativeBrief.additionalNotes ? `**Additional Notes:** ${creativeBrief.additionalNotes}` : ''}`;

  // Add image context if images were uploaded
  if (imageContext && imageContext.count > 0) {
    const roleDescriptions: Record<ImageRole, string> = {
      'reference': 'general reference (product, logo, or brand asset)',
      'first_frame': 'the opening frame of the video',
      'end_frame': 'the closing frame of the video',
    };

    const imageDescriptions = imageContext.roles.map((role, index) => {
      return `- Image ${index + 1}: ${roleDescriptions[role]}`;
    }).join('\n');

    userPrompt += `

---
**UPLOADED VISUAL ASSETS**

The client has uploaded ${imageContext.count} image(s) to be featured in the video:
${imageDescriptions}

IMPORTANT: Design your scenarios around these visual assets. Reference them in your concepts:
- Use <<<image_1>>>, <<<image_2>>>, etc. syntax when describing how each image should appear
- For "first_frame" images: Build the opening around this visual
- For "end_frame" images: Design the ending around this visual
- For "reference" images: Incorporate naturally as product shots, brand elements, or visual proof points`;
  }

  // Add revision context if this is a feedback request
  if (feedback && previousScenarios && previousScenarios.length > 0) {
    const previousTitles = previousScenarios
      .map((s) => `- "${s.title}": ${s.conceptOverview}`)
      .join('\n');
    userPrompt += `

---
**REVISION REQUEST**

The client reviewed the previous scenarios and wants something different.

**Previous scenarios (DO NOT repeat these concepts):**
${previousTitles}

**Client feedback:** "${feedback}"

Generate 3 NEW and DIFFERENT scenarios that address this feedback. Do not repeat or slightly modify the previous concepts.`;
  }

  userPrompt += `

CRITICAL REQUIREMENTS:
- Each script field must contain exactly 80-120 words (optimized for 10-second videos)
- Scripts with fewer than 80 words will be REJECTED
- Scripts with more than 120 words will be REJECTED
- Return ONLY valid JSON with the scenarios array`;

  return userPrompt;
}

/**
 * Extract JSON from OpenAI response content, handling markdown code blocks
 * and finding the JSON object using balanced brace matching.
 * @throws Error if no valid JSON object is found
 */
function extractJsonFromResponse(content: string): string {
  let jsonText = content;

  // Remove markdown code blocks if present
  const jsonMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonText = jsonMatch[1];
  }

  // Find JSON object using balanced brace matching
  let braceCount = 0;
  let startIndex = -1;
  let endIndex = -1;

  for (let i = 0; i < jsonText.length; i++) {
    if (jsonText[i] === '{') {
      if (startIndex === -1) startIndex = i;
      braceCount++;
    } else if (jsonText[i] === '}') {
      braceCount--;
      if (braceCount === 0 && startIndex !== -1) {
        endIndex = i + 1;
        break;
      }
    }
  }

  if (startIndex === -1 || endIndex === -1) {
    throw new Error('No valid JSON object found in AI response');
  }

  return jsonText.slice(startIndex, endIndex);
}

/**
 * Count words in a string
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Check script word counts and return feedback for retry if needed
 */
function checkWordCounts(scenarios: Array<{ script?: string }>): { valid: boolean; feedback: string } {
  const MIN_WORDS = 80;
  const MAX_WORDS = 350;
  const issues: string[] = [];

  scenarios.forEach((scenario, index) => {
    const wordCount = scenario.script ? countWords(scenario.script) : 0;
    if (wordCount < MIN_WORDS) {
      issues.push(`Scenario ${index + 1} has only ${wordCount} words (minimum ${MIN_WORDS})`);
    } else if (wordCount > MAX_WORDS) {
      issues.push(`Scenario ${index + 1} has ${wordCount} words (maximum ${MAX_WORDS})`);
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

  const MAX_RETRIES = 2;
  let lastError: Error | null = null;
  let messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    // Call OpenAI to generate scenarios
    const response = await openai.chat.completions.create({
      model: getAgentModel('bisli'),
      max_tokens: 1500, // Sufficient for 3 scenarios (80-120 words each) + JSON structure
      messages,
    });

    // Extract text content from response
    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    // Extract JSON from response (handle markdown code blocks)
    let jsonString: string;
    try {
      jsonString = extractJsonFromResponse(content);
    } catch (extractError) {
      lastError = extractError instanceof Error ? extractError : new Error('JSON extraction failed');
      console.log(`[Bisli] Attempt ${attempt + 1}: JSON extraction failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: 'Your response was not valid JSON. Please return ONLY a valid JSON object with the scenarios array.' },
      ];
      continue;
    }

    // Parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonString);
    } catch (parseError) {
      const message = parseError instanceof Error ? parseError.message : 'Unknown parse error';
      lastError = new Error(`Invalid JSON in AI response: ${message}`);
      console.log(`[Bisli] Attempt ${attempt + 1}: JSON parse failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: 'Your JSON was malformed. Please return ONLY a valid JSON object with the scenarios array.' },
      ];
      continue;
    }

    // Extract scenarios array from response
    const scenariosArray = (parsed as { scenarios?: unknown }).scenarios;
    if (!scenariosArray || !Array.isArray(scenariosArray)) {
      lastError = new Error('Invalid scenario format: missing "scenarios" array in response');
      console.log(`[Bisli] Attempt ${attempt + 1}: Missing scenarios array, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: 'Your response is missing the "scenarios" array. Return JSON with format: {"scenarios": [...]}' },
      ];
      continue;
    }

    // Debug: Log word counts
    scenariosArray.forEach((scenario: { script?: string }, index: number) => {
      const wordCount = scenario.script ? countWords(scenario.script) : 0;
      console.log(`[Bisli] Attempt ${attempt + 1} - Scenario ${index + 1} word count: ${wordCount}`);
    });

    // Check word counts before schema validation
    const wordCountCheck = checkWordCounts(scenariosArray);
    if (!wordCountCheck.valid && attempt < MAX_RETRIES) {
      console.log(`[Bisli] Attempt ${attempt + 1}: Word count check failed, retrying...`);
      messages = [
        ...messages,
        { role: 'assistant', content },
        { role: 'user', content: `WORD COUNT ERROR: ${wordCountCheck.feedback}. Each script MUST be 80-120 words (optimized for 10-second videos). Please regenerate ALL scenarios with the correct length. Keep scripts punchy and concise.` },
      ];
      continue;
    }

    // Validate with ScenariosResponseSchema
    const validationResult = ScenariosResponseSchema.safeParse(scenariosArray);
    if (!validationResult.success) {
      const issues = validationResult.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      lastError = new Error(`Scenario validation failed: ${issues}`);

      if (attempt < MAX_RETRIES) {
        console.log(`[Bisli] Attempt ${attempt + 1}: Validation failed, retrying...`);
        messages = [
          ...messages,
          { role: 'assistant', content },
          { role: 'user', content: `Validation error: ${issues}. Please fix these issues and regenerate.` },
        ];
        continue;
      }
    } else {
      console.log(`[Bisli] Success on attempt ${attempt + 1}`);
      return validationResult.data;
    }
  }

  throw lastError || new Error('Failed to generate valid scenarios after retries');
}
