import { readFile } from 'fs/promises';
import { join } from 'path';

// Cache for loaded prompts
const promptCache = new Map<string, string>();

// Valid prompt names
type PromptName = 'abil' | 'bisli' | 'carmen' | 'carmen-multishot' | 'dani' | 'bislipromptsbase' | 'carmenpromptsbase' | 'danipromptsbase';

/**
 * Load a prompt from markdown file with caching.
 *
 * @param name - The prompt name ('abil', 'bisli', or 'carmen')
 * @returns The prompt content as a string
 * @throws Error if the prompt file cannot be read
 */
export async function loadPrompt(name: PromptName): Promise<string> {
  // In development, skip cache to allow live prompt editing
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Return cached version if available (only in production)
  if (!isDevelopment && promptCache.has(name)) {
    return promptCache.get(name)!;
  }

  // Construct path to prompt file
  const promptPath = join(process.cwd(), 'prompts', `${name}.md`);

  try {
    const content = await readFile(promptPath, 'utf-8');

    // Cache the loaded prompt (only matters in production)
    if (!isDevelopment) {
      promptCache.set(name, content);
    }

    return content;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to load prompt '${name}': ${errorMessage}`);
  }
}

/**
 * Clear the prompt cache. Useful for development/testing.
 */
export function clearPromptCache(): void {
  promptCache.clear();
}
