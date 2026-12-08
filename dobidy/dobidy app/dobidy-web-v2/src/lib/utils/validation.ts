/**
 * Validation utilities for Dobidy
 */

/**
 * UUID v4 format regex pattern
 * Matches: 8-4-4-4-12 hex characters
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validation result for job ID
 */
export interface JobIdValidation {
  valid: boolean;
  error?: string;
}

/**
 * Validate that a job ID is a valid UUID v4 format.
 *
 * @param jobId - The job ID to validate
 * @returns Validation result with error message if invalid
 *
 * @example
 * ```typescript
 * const result = validateJobId('123e4567-e89b-42d3-a456-426614174000');
 * if (!result.valid) {
 *   console.error(result.error);
 * }
 * ```
 */
export function validateJobId(jobId: string): JobIdValidation {
  if (!jobId) {
    return { valid: false, error: 'Job ID is required' };
  }

  if (typeof jobId !== 'string') {
    return { valid: false, error: 'Job ID must be a string' };
  }

  if (!UUID_PATTERN.test(jobId)) {
    return { valid: false, error: 'Invalid job ID format' };
  }

  return { valid: true };
}

/**
 * Check if a string is a valid UUID v4
 *
 * @param str - String to check
 * @returns true if valid UUID v4
 */
export function isValidUUID(str: string): boolean {
  return UUID_PATTERN.test(str);
}
