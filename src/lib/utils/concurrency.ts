/**
 * Concurrency Limiter Utilities
 *
 * Semaphore-based concurrency control for parallel async operations.
 */

/**
 * Run an async function over items with a concurrency limit.
 * Throws on the first failure (remaining in-flight tasks still finish).
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T, index: number) => Promise<R>,
  limit: number
): Promise<R[]> {
  if (items.length === 0) return [];

  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  let firstError: unknown = null;

  async function worker(): Promise<void> {
    while (nextIndex < items.length && firstError === null) {
      const index = nextIndex++;
      try {
        results[index] = await fn(items[index], index);
      } catch (err) {
        if (firstError === null) firstError = err;
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => worker()
  );

  await Promise.all(workers);

  if (firstError !== null) throw firstError;
  return results;
}

/**
 * Run an async function over items with a concurrency limit.
 * Returns PromiseSettledResult[] — partial failures don't abort other tasks.
 */
export async function mapWithConcurrencySettled<T, R>(
  items: T[],
  fn: (item: T, index: number) => Promise<R>,
  limit: number
): Promise<PromiseSettledResult<R>[]> {
  if (items.length === 0) return [];

  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      try {
        const value = await fn(items[index], index);
        results[index] = { status: 'fulfilled', value };
      } catch (err) {
        results[index] = {
          status: 'rejected',
          reason: err,
        };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => worker()
  );

  await Promise.all(workers);
  return results;
}
