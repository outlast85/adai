import { describe, it, expect, vi } from 'vitest';
import { mapWithConcurrency, mapWithConcurrencySettled } from '../concurrency';

describe('mapWithConcurrency', () => {
  it('returns results in order', async () => {
    const items = [1, 2, 3, 4];
    const results = await mapWithConcurrency(items, async (n) => n * 2, 2);
    expect(results).toEqual([2, 4, 6, 8]);
  });

  it('respects concurrency limit', async () => {
    let running = 0;
    let maxRunning = 0;

    const items = [1, 2, 3, 4, 5, 6];
    await mapWithConcurrency(
      items,
      async () => {
        running++;
        maxRunning = Math.max(maxRunning, running);
        await new Promise((r) => setTimeout(r, 20));
        running--;
      },
      2
    );

    expect(maxRunning).toBeLessThanOrEqual(2);
  });

  it('throws on first failure', async () => {
    const items = [1, 2, 3];
    await expect(
      mapWithConcurrency(
        items,
        async (n) => {
          if (n === 2) throw new Error('fail');
          return n;
        },
        2
      )
    ).rejects.toThrow('fail');
  });

  it('handles empty array', async () => {
    const results = await mapWithConcurrency([], async (n: number) => n, 2);
    expect(results).toEqual([]);
  });

  it('handles single item', async () => {
    const results = await mapWithConcurrency([42], async (n) => n * 2, 3);
    expect(results).toEqual([84]);
  });
});

describe('mapWithConcurrencySettled', () => {
  it('returns fulfilled results', async () => {
    const items = [1, 2, 3];
    const results = await mapWithConcurrencySettled(items, async (n) => n * 2, 2);
    expect(results).toEqual([
      { status: 'fulfilled', value: 2 },
      { status: 'fulfilled', value: 4 },
      { status: 'fulfilled', value: 6 },
    ]);
  });

  it('captures individual failures without aborting others', async () => {
    const fn = vi.fn(async (n: number) => {
      if (n === 2) throw new Error('fail-2');
      return n * 10;
    });

    const results = await mapWithConcurrencySettled([1, 2, 3], fn, 2);

    expect(results[0]).toEqual({ status: 'fulfilled', value: 10 });
    expect(results[1]).toEqual({ status: 'rejected', reason: expect.any(Error) });
    expect(results[2]).toEqual({ status: 'fulfilled', value: 30 });
    // Ensure all items were processed (fn was called 3 times)
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('respects concurrency limit', async () => {
    let running = 0;
    let maxRunning = 0;

    const items = [1, 2, 3, 4, 5];
    await mapWithConcurrencySettled(
      items,
      async () => {
        running++;
        maxRunning = Math.max(maxRunning, running);
        await new Promise((r) => setTimeout(r, 20));
        running--;
      },
      3
    );

    expect(maxRunning).toBeLessThanOrEqual(3);
  });

  it('handles all failing', async () => {
    const results = await mapWithConcurrencySettled(
      [1, 2, 3],
      async () => { throw new Error('boom'); },
      2
    );

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
  });

  it('handles empty array', async () => {
    const results = await mapWithConcurrencySettled([], async (n: number) => n, 2);
    expect(results).toEqual([]);
  });
});
