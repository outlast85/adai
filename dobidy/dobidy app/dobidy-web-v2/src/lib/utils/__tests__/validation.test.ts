import { describe, it, expect } from 'vitest';
import { validateJobId, isValidUUID } from '../validation';

describe('validateJobId', () => {
  it('should validate a valid UUID v4', () => {
    const result = validateJobId('123e4567-e89b-42d3-a456-426614174000');
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('should reject an empty string', () => {
    const result = validateJobId('');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Job ID is required');
  });

  it('should reject a non-UUID string', () => {
    const result = validateJobId('not-a-uuid');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid job ID format');
  });

  it('should reject a UUID v1 format', () => {
    // UUID v1 has version 1 in the 13th position
    const result = validateJobId('123e4567-e89b-12d3-a456-426614174000');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid job ID format');
  });

  it('should validate UUIDs with uppercase letters', () => {
    const result = validateJobId('123E4567-E89B-42D3-A456-426614174000');
    expect(result.valid).toBe(true);
  });

  it('should reject UUIDs with invalid variant', () => {
    // Variant must be 8, 9, a, or b in position 17
    const result = validateJobId('123e4567-e89b-42d3-0456-426614174000');
    expect(result.valid).toBe(false);
  });
});

describe('isValidUUID', () => {
  it('should return true for valid UUID v4', () => {
    expect(isValidUUID('123e4567-e89b-42d3-a456-426614174000')).toBe(true);
  });

  it('should return false for invalid string', () => {
    expect(isValidUUID('not-a-uuid')).toBe(false);
  });

  it('should return false for empty string', () => {
    expect(isValidUUID('')).toBe(false);
  });
});
