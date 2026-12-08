import { generateScenarios, type ImageContext } from '@/services/scenario-service';
import { CreativeBriefSchema } from '@/lib/schemas';
import type { Scenario } from '@/lib/types';
import { withTiming } from '@/lib/monitoring/timing';

interface ScenariosRequest {
  creativeBrief: unknown;
  feedback?: string;
  previousScenarios?: Scenario[];
  imageContext?: ImageContext;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate request body
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { creativeBrief, feedback, previousScenarios, imageContext } = body as ScenariosRequest;

    // Validate creativeBrief with Zod schema
    const briefValidation = CreativeBriefSchema.safeParse(creativeBrief);
    if (!briefValidation.success) {
      const issues = briefValidation.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      return Response.json(
        { error: `Invalid creative brief: ${issues}` },
        { status: 400 }
      );
    }

    // Call scenario service to generate scenarios
    const scenarios = await withTiming('api.scenarios', () =>
      generateScenarios({
        creativeBrief: briefValidation.data,
        feedback,
        previousScenarios,
        imageContext,
      })
    );

    // Return scenarios wrapped in expected format
    return Response.json({ scenarios });
  } catch (error) {
    console.error('Scenarios API error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate scenarios';
    return Response.json({ error: message }, { status: 500 });
  }
}
