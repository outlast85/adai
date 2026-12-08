import { describe, it, expect } from 'vitest';
import { parseBriefRegex } from '../brief-parser';

describe('brief-parser', () => {
  describe('parseBriefRegex', () => {
    const validBriefContent = `
# CREATIVE BRIEF

**Brand:** Acme Corp
**Industry:** Technology
**Product/Service:** Cloud Storage Solution
**Value Proposition:** Secure and fast cloud storage for businesses
**Target Audience:** Small to medium businesses
**Marketing Goal:** Increase sign-ups by 25%
**Platform:** TikTok
**Tone/Style:** Professional yet approachable
**Additional Notes:** Focus on security features
`;

    it('should parse a valid creative brief with all fields', () => {
      const result = parseBriefRegex(validBriefContent);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('Acme Corp');
      expect(result?.industry).toBe('Technology');
      expect(result?.product).toBe('Cloud Storage Solution');
      expect(result?.valueProposition).toBe('Secure and fast cloud storage for businesses');
      expect(result?.targetAudience).toBe('Small to medium businesses');
      expect(result?.marketingGoal).toBe('Increase sign-ups by 25%');
      expect(result?.platform).toBe('TikTok');
      expect(result?.tone).toBe('Professional yet approachable');
      expect(result?.additionalNotes).toBe('Focus on security features');
    });

    it('should parse brief with missing optional fields', () => {
      const minimalBrief = `
**Brand:** TestBrand
**Industry:** Tech
**Product/Service:** Test Product
**Value Proposition:** Great value
**Target Audience:** Everyone
**Marketing Goal:** Sales
**Platform:** Instagram
**Tone/Style:** Casual
`;

      const result = parseBriefRegex(minimalBrief);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('TestBrand');
      expect(result?.product).toBe('Test Product');
      expect(result?.platform).toBe('Instagram');
      expect(result?.additionalNotes).toBeUndefined();
    });

    it('should return null when missing required brand field', () => {
      const missingBrand = `
**Industry:** Technology
**Product/Service:** Cloud Storage
**Platform:** TikTok
`;

      const result = parseBriefRegex(missingBrand);
      expect(result).toBeNull();
    });

    it('should return null when missing required product field', () => {
      const missingProduct = `
**Brand:** Acme Corp
**Industry:** Technology
**Platform:** TikTok
`;

      const result = parseBriefRegex(missingProduct);
      expect(result).toBeNull();
    });

    it('should return null when missing required platform field', () => {
      const missingPlatform = `
**Brand:** Acme Corp
**Industry:** Technology
**Product/Service:** Cloud Storage
`;

      const result = parseBriefRegex(missingPlatform);
      expect(result).toBeNull();
    });

    it('should handle extra whitespace in field values', () => {
      const briefWithWhitespace = `
**Brand:**    Spacey Brand
**Industry:** Tech
**Product/Service:**   My Product
**Value Proposition:** Value here
**Target Audience:** People
**Marketing Goal:** Goals
**Platform:**   YouTube
**Tone/Style:** Cool
`;

      const result = parseBriefRegex(briefWithWhitespace);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('Spacey Brand');
      expect(result?.product).toBe('My Product');
      expect(result?.platform).toBe('YouTube');
    });

    it('should handle brief embedded in larger content', () => {
      const embeddedBrief = `
Here is some text before the brief.

Based on our conversation, I've prepared the following creative brief:

**Brand:** Embedded Brand
**Industry:** Media
**Product/Service:** Streaming Service
**Value Proposition:** Best content
**Target Audience:** Viewers
**Marketing Goal:** Subscriptions
**Platform:** Instagram
**Tone/Style:** Fun

Let me know if you'd like any changes!
`;

      const result = parseBriefRegex(embeddedBrief);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('Embedded Brand');
      expect(result?.product).toBe('Streaming Service');
    });

    it('should handle fields with special characters', () => {
      const specialCharsBrief = `
**Brand:** Café & Co.
**Industry:** Food & Beverage
**Product/Service:** Coffee & Tea Service
**Value Proposition:** 100% organic, farm-to-cup
**Target Audience:** Health-conscious millennials (25-35)
**Marketing Goal:** Increase awareness by 50%
**Platform:** TikTok
**Tone/Style:** Warm & inviting
`;

      const result = parseBriefRegex(specialCharsBrief);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('Café & Co.');
      expect(result?.industry).toBe('Food & Beverage');
      expect(result?.targetAudience).toBe('Health-conscious millennials (25-35)');
    });

    it('should handle single-word values', () => {
      const singleWordBrief = `
**Brand:** Nike
**Industry:** Sports
**Product/Service:** Shoes
**Value Proposition:** Performance
**Target Audience:** Athletes
**Marketing Goal:** Awareness
**Platform:** YouTube
**Tone/Style:** Dynamic
`;

      const result = parseBriefRegex(singleWordBrief);

      expect(result).not.toBeNull();
      expect(result?.brandName).toBe('Nike');
      expect(result?.industry).toBe('Sports');
    });

    it('should not match malformed field markers', () => {
      const malformedBrief = `
Brand: Acme Corp
*Industry*: Technology
**Product/Service: Cloud Storage
**Platform:** TikTok
`;

      const result = parseBriefRegex(malformedBrief);
      // Should fail because Brand and Product/Service are malformed
      expect(result).toBeNull();
    });
  });
});
