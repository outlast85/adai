const DELIMITER_START = '<<<USER_INPUT>>>';
const DELIMITER_END = '<<<END_USER_INPUT>>>';

/**
 * Patterns that attempt to override system instructions.
 * Each regex is case-insensitive.
 */
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(?:previous|prior|above)\s+instructions/gi,
  /disregard\s+(all\s+)?(?:previous|prior)/gi,
  /forget\s+(all\s+)?previous\s+instructions/gi,
  /you\s+are\s+now/gi,
  /act\s+as\s+if\s+you\s+are/gi,
  /pretend\s+you\s+are/gi,
  /override\s+(?:your\s+)?(?:system|instructions)/gi,
  /new\s+instructions\s*:/gi,
  /^(?:system|assistant|user)\s*:/gim,
];

/**
 * Wrap user-supplied text in delimiters so the LLM treats it as data only.
 * Returns empty string for null / undefined / blank input.
 */
export function wrapUserInput(text: string | null | undefined): string {
  if (text == null || text.trim() === '') return '';
  return `${DELIMITER_START}\n${text}\n${DELIMITER_END}`;
}

/**
 * Strip common prompt-injection phrases from text.
 * Safe brand names (e.g. "System Solutions") are NOT affected because the
 * patterns require surrounding instruction-like context.
 */
export function stripInjectionPhrases(text: string): string {
  let result = text;
  for (const pattern of INJECTION_PATTERNS) {
    // Reset lastIndex since we reuse the regex objects
    pattern.lastIndex = 0;
    result = result.replace(pattern, '');
  }
  // Collapse multiple blank lines left behind
  return result.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Full sanitization: strip injection phrases then wrap in delimiters.
 * Returns empty string for null / undefined / blank input.
 */
export function sanitizeForPrompt(text: string | null | undefined): string {
  if (text == null || text.trim() === '') return '';
  return wrapUserInput(stripInjectionPhrases(text));
}
