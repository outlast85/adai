/**
 * Multi-Shot Prompts API
 *
 * Generates Carmen prompts for each shot in multi-shot mode.
 * Uses the carmen-multishot.md prompt template.
 */

import { NextRequest, NextResponse } from 'next/server';
import { openai } from '@/lib/openai/client';
import { loadPrompt } from '@/lib/prompts/loader';
import { getAgentModel } from '@/lib/config/ai-models';
import type { CreativeBrief, MultiShotPromptsResponse } from '@/lib/types';
import { MultiShotPromptsResponseSchema } from '@/lib/schemas';

interface ShotInput {
  shotNumber: number;
  imageUrl?: string;
  beatPrompt?: string;
}

interface GeneratePromptsRequest {
  shots: ShotInput[];
  creativeBrief: CreativeBrief;
  style: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GeneratePromptsRequest;
    const { shots, creativeBrief, style } = body;

    if (!shots || shots.length < 2 || shots.length > 4) {
      return NextResponse.json(
        { error: 'Between 2 and 4 shots are required' },
        { status: 400 }
      );
    }

    if (!creativeBrief) {
      return NextResponse.json(
        { error: 'Creative brief is required' },
        { status: 400 }
      );
    }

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
      throw new Error('No response from Carmen');
    }

    // Parse and validate response
    let parsedResponse: MultiShotPromptsResponse;
    try {
      const rawParsed = JSON.parse(content);
      parsedResponse = MultiShotPromptsResponseSchema.parse(rawParsed);
    } catch (parseError) {
      console.error('[MultiShot Prompts API] Failed to parse response:', content);
      throw new Error('Invalid response format from Carmen');
    }

    // Validate character limits
    for (const shot of parsedResponse.shots) {
      if (shot.prompt.length > 800) {
        console.warn(`[MultiShot Prompts API] Shot ${shot.shotNumber} prompt exceeds 800 chars (${shot.prompt.length})`);
      }
    }

    console.log('[MultiShot Prompts API] Generated prompts for', parsedResponse.shots.length, 'shots');

    return NextResponse.json(parsedResponse);
  } catch (error) {
    console.error('[MultiShot Prompts API] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Prompt generation failed' },
      { status: 500 }
    );
  }
}
