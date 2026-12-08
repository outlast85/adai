/**
 * Centralized AI model configuration for Dobidy agents.
 *
 * This file defines which OpenAI model each agent uses.
 * All OpenAI interactions are server-side only.
 */

export interface AIModelConfig {
  abil: string;
  bisli: string;
  carmen: string;
  dani: string;
}

/**
 * Current AI model configuration
 *
 * Available models:
 * - gpt-5.2 (highest quality model available)
 * - gpt-4o (default, best balance of quality and speed)
 * - gpt-4o-mini (faster, lower cost)
 * - gpt-4-turbo (previous generation)
 * - o1-preview (advanced reasoning, slower)
 * - o1-mini (faster reasoning)
 */
export const AI_MODELS: AIModelConfig = {
  // Abil (Creative Strategist) - handles discovery conversations
  abil: 'gpt-4o-mini',

  // Bisli (Idea Generator) - generates 3 ad scenarios
  bisli: 'gpt-4o-mini',

  // Carmen (Production Prompt Creator) - creates cinematic prompts
  carmen: 'gpt-4o-mini',

  // Dani (Beat Generator) - breaks scenarios into visual beats with image prompts
  dani: 'gpt-4o-mini',
};

/**
 * Get the model name for a specific agent
 */
export function getAgentModel(agent: keyof AIModelConfig): string {
  return AI_MODELS[agent];
}

/**
 * Check if a model name is valid for OpenAI API
 */
export function isValidModel(model: string): boolean {
  const validModels = [
    'gpt-5.2',
    'gpt-4o',
    'gpt-4o-mini',
    'gpt-4-turbo',
    'gpt-4-turbo-preview',
    'gpt-4',
    'gpt-3.5-turbo',
    'o1-preview',
    'o1-mini',
  ];
  return validModels.includes(model);
}
