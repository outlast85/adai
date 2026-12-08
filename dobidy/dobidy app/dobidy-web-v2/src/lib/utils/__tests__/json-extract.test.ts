import { describe, it, expect } from 'vitest';
import { extractJsonFromResponse } from '../json-extract';

describe('extractJsonFromResponse', () => {
  it('extracts plain JSON object', () => {
    const input = '{"key": "value"}';
    expect(JSON.parse(extractJsonFromResponse(input))).toEqual({ key: 'value' });
  });

  it('extracts JSON from markdown code block', () => {
    const input = '```json\n{"scenarios": [1, 2, 3]}\n```';
    expect(JSON.parse(extractJsonFromResponse(input))).toEqual({ scenarios: [1, 2, 3] });
  });

  it('extracts JSON from code block without language tag', () => {
    const input = '```\n{"a": 1}\n```';
    expect(JSON.parse(extractJsonFromResponse(input))).toEqual({ a: 1 });
  });

  it('handles surrounding text around JSON', () => {
    const input = 'Here is the result:\n\n{"result": true}\n\nDone!';
    expect(JSON.parse(extractJsonFromResponse(input))).toEqual({ result: true });
  });

  it('handles nested objects with balanced braces', () => {
    const input = '{"outer": {"inner": {"deep": 42}}}';
    const parsed = JSON.parse(extractJsonFromResponse(input));
    expect(parsed.outer.inner.deep).toBe(42);
  });

  it('throws on empty input', () => {
    expect(() => extractJsonFromResponse('')).toThrow('No valid JSON object found');
  });

  it('throws when no JSON present', () => {
    expect(() => extractJsonFromResponse('just some text')).toThrow('No valid JSON object found');
  });

  it('throws on unbalanced braces', () => {
    expect(() => extractJsonFromResponse('{"open": true')).toThrow('No valid JSON object found');
  });
});
