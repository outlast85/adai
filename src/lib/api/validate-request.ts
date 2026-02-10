import { NextResponse } from 'next/server';
import type { ZodSchema } from 'zod';
import { validationError } from './error-response';

type ValidationSuccess<T> = { success: true; data: T };
type ValidationFailure = { success: false; response: NextResponse };

export function validateRequest<T>(
  schema: ZodSchema<T>,
  body: unknown
): ValidationSuccess<T> | ValidationFailure {
  const result = schema.safeParse(body);
  if (!result.success) {
    return {
      success: false,
      response: validationError(
        'Invalid request',
        result.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        }))
      ),
    };
  }
  return { success: true, data: result.data };
}
