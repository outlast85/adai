/**
 * Client-safe parser for Carmen's output.
 * Separated from production-service to avoid bundling server-side dependencies.
 */

import type { ProductionPromptResult } from '@/lib/types';

/**
 * Strip markdown code block markers from text
 */
function stripMarkdownCodeBlocks(text: string): string {
  return text
    // Remove opening code blocks (```json, ```text, ```, etc.)
    .replace(/^```[\w]*\s*\n?/gm, '')
    // Remove closing code blocks
    .replace(/\n?```\s*$/gm, '')
    .trim();
}

/**
 * Parse Carmen's output into structured production and negative prompts
 *
 * @param accumulated - Full accumulated text from Carmen
 * @returns Structured result with production and optional negative prompt
 */
export function parseCarmenOutput(accumulated: string): ProductionPromptResult {
  const prodMatch = accumulated.match(/PRODUCTION PROMPT:\s*\n([\s\S]*?)(?:\n\nNEGATIVE PROMPT:|$)/i);
  const negMatch = accumulated.match(/NEGATIVE PROMPT:\s*\n([\s\S]*?)$/i);

  if (prodMatch) {
    return {
      prompt: stripMarkdownCodeBlocks(prodMatch[1]),
      negativePrompt: negMatch ? stripMarkdownCodeBlocks(negMatch[1]) : undefined,
    };
  }

  // Fallback: treat as single production prompt (backward compatibility)
  return {
    prompt: stripMarkdownCodeBlocks(accumulated),
    negativePrompt: undefined,
  };
}
