/**
 * Multi-Shot Prompts API
 *
 * Generates Carmen prompts for each shot in multi-shot mode.
 * Uses the carmen-multishot.md prompt template.
 */

import { NextRequest } from 'next/server';
import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import { MultishotPromptsRequestSchema, MultiShotPromptsResponseSchema } from '@/lib/schemas';
import type { MultiShotPromptsResponse } from '@/lib/types';
import { validateRequest } from '@/lib/api/validate-request';
import { withRateLimit } from '@/lib/middleware/rate-limit';
import { getRateLimit } from '@/lib/config/rate-limits';
import { internalError, providerError } from '@/lib/api/error-response';

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = validateRequest(MultishotPromptsRequestSchema, body);
    if (!validated.success) return validated.response;

    const { shots, creativeBrief, style } = validated.data;

    console.log('[MultiShot Prompts API] Generating prompts for', shots.length, 'shots');

    // Load Carmen multi-shot prompt
    const carmenMultiShotPrompt = await loadPrompt('carmen-multishot');

    // Build shot descriptions for the prompt
    const shotDescriptions = shots
      .map((shot) => {
        let desc = `Shot ${shot.shotNumber}:`;
        if (shot.imageUrl) {
          desc += ` [Has Flux image reference]`;
        }
        if (shot.beatPrompt) {
          desc += `\nBeat prompt: "${shot.beatPrompt}"`;
        }
        return desc;
      })
      .join('\n\n');

    // Build user prompt
    const userPrompt = `Generate multi-shot video prompts for a ${shots.length}-shot video ad.

## Creative Brief
- **Brand:** ${creativeBrief.brandName}
- **Product:** ${creativeBrief.product}
- **Platform:** ${creativeBrief.platform}
- **Target Audience:** ${creativeBrief.targetAudience}
- **Tone:** ${creativeBrief.tone}
- **Marketing Goal:** ${creativeBrief.marketingGoal}

## Visual Style
Selected style: **${style}**

## Shots to Generate
${shotDescriptions}

## Requirements
- Generate exactly ${shots.length} shot prompts
- Each prompt must be under 800 characters
- Maintain visual consistency across all shots
- Include @image_1 references for shots with Flux images
- Include appropriate transitionHint for each shot

Return ONLY valid JSON following the schema in your instructions.`;

    // Call OpenAI to generate prompts
    const completion = await openai.chat.completions.create({
      model: getAgentModel('carmen'),
      max_tokens: 2000,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: carmenMultiShotPrompt },
        { role: 'user', content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return providerError('No response from Carmen');
    }

    // Parse and validate response
    let parsedResponse: MultiShotPromptsResponse;
    try {
      const rawParsed = JSON.parse(content);
      parsedResponse = MultiShotPromptsResponseSchema.parse(rawParsed);
    } catch (parseError) {
      console.error('[MultiShot Prompts API] Failed to parse response:', content);
      return providerError('Invalid response format from Carmen');
    }

    // Validate character limits
    for (const shot of parsedResponse.shots) {
      if (shot.prompt.length > 800) {
        console.warn(`[MultiShot Prompts API] Shot ${shot.shotNumber} prompt exceeds 800 chars (${shot.prompt.length})`);
      }
    }

    console.log('[MultiShot Prompts API] Generated prompts for', parsedResponse.shots.length, 'shots');

    return Response.json(parsedResponse);
  } catch (error) {
    console.error('[MultiShot Prompts API] Error:', error);
    return internalError(error instanceof Error ? error.message : 'Prompt generation failed');
  }
}

// Rate limit: 20 requests per 15 minutes
export const POST = withRateLimit(handlePost, getRateLimit('multishot-prompts'));

