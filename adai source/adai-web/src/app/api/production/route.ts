import { streamProductionPrompt, parseCarmenOutput } from '@/services/production-service';
import type { CreativeBrief, Scenario } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate request body
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { scenario, creativeBrief, imageContext } = body as {
      scenario: Scenario;
      creativeBrief: CreativeBrief;
      imageContext?: { count: number; roles: Array<'reference' | 'first_frame' | 'end_frame'> };
    };

    if (!scenario || !scenario.script) {
      return Response.json({ error: 'Missing scenario or script' }, { status: 400 });
    }

    if (!creativeBrief || !creativeBrief.brandName) {
      return Response.json({ error: 'Missing creative brief' }, { status: 400 });
    }

    // Accumulate full output from streamProductionPrompt
    let accumulated = '';
    for await (const content of streamProductionPrompt({ scenario, creativeBrief, imageContext })) {
      accumulated = content;
    }

    // Parse the output into structured format
    const result = parseCarmenOutput(accumulated);

    // Return JSON response with ProductionPromptResult
    return Response.json(result);
  } catch (error) {
    console.error('Production API error:', error);
    return Response.json(
      { error: 'Failed to generate production prompt' },
      { status: 500 }
    );
  }
}
