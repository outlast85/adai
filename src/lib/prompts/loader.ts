import { readFile } from 'fs/promises';
import { join } from 'path';

// Cache for loaded prompts
const promptCache = new Map<string, string>();

// Valid prompt names
type PromptName = 'abil' | 'bisli' | 'carmen' | 'carmen-multishot' | 'dani' | 'bislipromptsbase' | 'carmenpromptsbase' | 'danipromptsbase';

/**
 * Resolve {{include:name}} directives by loading from prompts/lib/{name}.md
 */
async function resolveIncludes(content: string): Promise<string> {
  const includeRegex = /\{\{include:([\w][\w-]*)\}\}/g;
  const matches = [...content.matchAll(includeRegex)];

  if (matches.length === 0) return content;

  let resolved = content;
  for (const match of matches) {
    const includeName = match[1];
    const includePath = join(process.cwd(), 'prompts', 'lib', `${includeName}.md`);

    try {
      const includeContent = await readFile(includePath, 'utf-8');
      resolved = resolved.replace(match[0], includeContent.trimEnd());
    } catch {
      throw new Error(`Failed to resolve include '${includeName}': file not found at ${includePath}`);
    }
  }

  return resolved;
}

/**
 * Load a prompt from markdown file with caching.
 *
 * Supports {{include:name}} directives that load from prompts/lib/{name}.md.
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
    const rawContent = await readFile(promptPath, 'utf-8');

    // Resolve any {{include:...}} directives
    const content = await resolveIncludes(rawContent);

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
