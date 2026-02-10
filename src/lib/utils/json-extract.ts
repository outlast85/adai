/**
 * Extract JSON from AI response content.
 *
 * Handles markdown code blocks and finds the JSON object using balanced brace matching.
 *
 * @throws Error if no valid JSON object is found
 */
export function extractJsonFromResponse(content: string): string {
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
