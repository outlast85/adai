import * as Sentry from "@sentry/nextjs";

/**
 * Wraps an async operation with timing measurement.
 * Logs timing to console and sends metrics to Sentry.
 *
 * @param name - The name of the operation for logging/metrics
 * @param operation - The async operation to time
 * @returns The result of the operation
 *
 * @example
 * ```typescript
 * const result = await withTiming('api.chat', async () => {
 *   return await chatService.streamChat(messages);
 * });
 * ```
 */
export async function withTiming<T>(
  name: string,
  operation: () => Promise<T>
): Promise<T> {
  const startTime = performance.now();

  try {
    const result = await operation();
    const duration = Math.round(performance.now() - startTime);

    // Log to console
    console.log(`[Timing] ${name}: ${duration}ms`);

    // Send success metric to Sentry
    Sentry.metrics.distribution(`api.timing.${name}`, duration, {
      unit: "millisecond",
      attributes: { status: "success" },
    });

    return result;
  } catch (error) {
    const duration = Math.round(performance.now() - startTime);

    // Log to console
    console.log(`[Timing] ${name}: ${duration}ms`);

    // Send error metric to Sentry
    Sentry.metrics.distribution(`api.timing.${name}`, duration, {
      unit: "millisecond",
      attributes: { status: "error" },
    });

    throw error;
  }
}
