import { NextResponse } from 'next/server';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    retryable: boolean;
    details?: unknown;
  };
}

export const ErrorCodes = {
  VALIDATION_FAILED: 'validation_failed',
  RATE_LIMITED: 'rate_limited',
  NOT_FOUND: 'not_found',
  UNAUTHORIZED: 'unauthorized',
  PROVIDER_ERROR: 'provider_error',
  GENERATION_FAILED: 'generation_failed',
  GENERATION_TIMEOUT: 'generation_timeout',
  SERVICE_UNAVAILABLE: 'service_unavailable',
  INTERNAL_ERROR: 'internal_error',
} as const;

export function apiError(
  code: string,
  message: string,
  status: number,
  options?: { retryable?: boolean; details?: unknown; headers?: Record<string, string> }
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        retryable: options?.retryable ?? false,
        details: options?.details,
      },
    },
    { status, headers: options?.headers }
  );
}

export function validationError(message: string, details?: unknown) {
  return apiError(ErrorCodes.VALIDATION_FAILED, message, 400, { details });
}

export function rateLimitError(retryAfterSeconds: number) {
  return apiError(ErrorCodes.RATE_LIMITED, 'Too many requests', 429, {
    retryable: true,
    details: { retryAfter: retryAfterSeconds },
    headers: { 'Retry-After': retryAfterSeconds.toString() },
  });
}

export function notFoundError(message = 'Not found') {
  return apiError(ErrorCodes.NOT_FOUND, message, 404);
}

export function providerError(message: string, details?: unknown) {
  return apiError(ErrorCodes.PROVIDER_ERROR, message, 502, { retryable: true, details });
}

export function serviceUnavailableError(message: string, details?: unknown) {
  return apiError(ErrorCodes.SERVICE_UNAVAILABLE, message, 503, { details });
}

export function internalError(message = 'Internal server error') {
  return apiError(ErrorCodes.INTERNAL_ERROR, message, 500);
}
