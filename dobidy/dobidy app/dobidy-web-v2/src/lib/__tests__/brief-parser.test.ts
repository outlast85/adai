import { describe, it, expect, vi, beforeEach } from 'vitest';
import { parseBriefRegex } from '../brief-parser.client';

describe('parseBriefRegex', () => {
  beforeEach(() => {
    // Suppress console.error for expected validation failures
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('extracts all 8 fields from markdown format', () => {
    const content = `
Here is your CREATIVE BRIEF:

**Marketing Goal:** Brand Awareness
**Brand:** TestBrand
**Product/Service:** Test Product
**Industry:** Technology
**Target Audience:** Tech enthusiasts
**Platform:** TikTok
**Tone/Style:** Fun and energetic
**Additional Notes:** Keep it short
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.marketingGoal).toBe('Brand Awareness');
    expect(result?.brandName).toBe('TestBrand');
    expect(result?.product).toBe('Test Product');
    expect(result?.industry).toBe('Technology');
    expect(result?.targetAudience).toBe('Tech enthusiasts');
    expect(result?.platform).toBe('TikTok');
    expect(result?.tone).toBe('Fun and energetic');
    expect(result?.additionalNotes).toBe('Keep it short');
  });

  it('handles **Field:** format with bold markers', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Sales
**Brand:** Acme Corp
**Product/Service:** Widgets
**Industry:** Manufacturing
**Target Audience:** Businesses
**Platform:** YouTube
**Tone/Style:** Professional
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('Acme Corp');
    expect(result?.industry).toBe('Manufacturing');
  });

  it('returns null for required field missing (goal)', () => {
    const content = `
CREATIVE BRIEF

**Brand:** TestBrand
**Product/Service:** Test Product
**Industry:** Technology
**Target Audience:** Everyone
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);
    expect(result).toBeNull();
  });

  it('returns null for required field missing (brand)', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Awareness
**Product/Service:** Test Product
**Industry:** Technology
**Target Audience:** Everyone
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);
    expect(result).toBeNull();
  });

  it('returns null for required field missing (product)', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Awareness
**Brand:** TestBrand
**Industry:** Technology
**Target Audience:** Everyone
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);
    expect(result).toBeNull();
  });

  it('returns null for required field missing (platform)', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Awareness
**Brand:** TestBrand
**Product/Service:** Test Product
**Industry:** Technology
**Target Audience:** Everyone
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);
    expect(result).toBeNull();
  });

  it('returns null when required schema fields are missing', () => {
    // Content has goal, brand, product, platform but missing other required fields
    const content = `
Here is some random text without the brief.

**Marketing Goal:** Awareness
**Brand:** TestBrand
**Product/Service:** Test Product
**Platform:** TikTok
`;

    // Note: The parser extracts fields via regex, but the result must pass
    // Zod schema validation. Missing required fields (Industry, Target Audience, Tone)
    // cause schema validation to fail.
    const result = parseBriefRegex(content);
    expect(result).toBeNull();
  });

  it('parses successfully when all required fields present without CREATIVE BRIEF marker', () => {
    // All required fields present even without the CREATIVE BRIEF marker text
    const content = `
**Marketing Goal:** Awareness
**Brand:** TestBrand
**Product/Service:** Test Product
**Industry:** Tech
**Target Audience:** Everyone
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);
    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('TestBrand');
  });

  it('trims whitespace from values', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:**  Awareness
**Brand:**    TestBrand
**Product/Service:**  Test Product
**Industry:**   Technology
**Target Audience:**  Everyone
**Platform:**   TikTok
**Tone/Style:**  Fun
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('TestBrand');
    expect(result?.industry).toBe('Technology');
    expect(result?.product).toBe('Test Product');
    expect(result?.platform).toBe('TikTok');
  });

  it('handles empty additionalNotes', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Goal
**Brand:** TestBrand
**Product/Service:** Product
**Industry:** Tech
**Target Audience:** Audience
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.additionalNotes).toBeUndefined();
  });

  it('handles content with additional text after fields', () => {
    const content = `
Here is your CREATIVE BRIEF:

**Marketing Goal:** Awareness
**Brand:** TestBrand
**Product/Service:** Test Product
**Industry:** Technology
**Target Audience:** Everyone
**Platform:** TikTok
**Tone/Style:** Fun

Let me know if you want to make any changes!
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('TestBrand');
    expect(result?.tone).toBe('Fun');
  });

  it('handles fields with colons in values', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** Goal
**Brand:** Test: Brand
**Product/Service:** Product
**Industry:** Tech
**Target Audience:** Audience
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);

    // Note: Current regex stops at newline, so colons within the value are included
    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('Test: Brand');
  });

  it('handles fields with numbers in values', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** 1000 new customers
**Brand:** Brand 123
**Product/Service:** Product v2.0
**Industry:** Web 2.0
**Target Audience:** Ages 18-35
**Platform:** TikTok
**Tone/Style:** Fun
`;

    const result = parseBriefRegex(content);

    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('Brand 123');
    expect(result?.industry).toBe('Web 2.0');
    expect(result?.product).toBe('Product v2.0');
  });

  it('extracts fields with empty optional values as empty strings', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:**
**Brand:** TestBrand
**Product/Service:** Product
**Industry:**
**Target Audience:**
**Platform:** TikTok
**Tone/Style:**
`;

    const result = parseBriefRegex(content);

    // Schema validation will fail for empty required fields
    expect(result).toBeNull();
  });

  it('validates result against Zod schema', () => {
    const content = `
CREATIVE BRIEF

**Marketing Goal:** A
**Brand:** B
**Product/Service:** C
**Industry:** D
**Target Audience:** E
**Platform:** F
**Tone/Style:** G
`;

    const result = parseBriefRegex(content);

    // All fields have minimum 1 character, so this should pass
    expect(result).not.toBeNull();
    expect(result?.brandName).toBe('B');
  });
});
