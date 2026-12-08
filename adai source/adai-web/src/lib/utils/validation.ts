// UUID validation utilities

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function validateJobId(jobId: string): { valid: true; jobId: string } | { valid: false; error: string } {
  if (!jobId) {
    return { valid: false, error: 'Job ID is required' };
  }

  if (!isValidUUID(jobId)) {
    return { valid: false, error: 'Invalid job ID format' };
  }

  return { valid: true, jobId };
}
