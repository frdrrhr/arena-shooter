import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limiter.js';

describe('RateLimiter', () => {
  it('allows up to the limit within one second, then blocks', () => {
    const limiter = new RateLimiter(3, () => 0);
    expect([limiter.allow(), limiter.allow(), limiter.allow(), limiter.allow()]).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it('allows messages again in the next second', () => {
    let now = 0;
    const limiter = new RateLimiter(1, () => now);
    limiter.allow();
    expect(limiter.allow()).toBe(false);
    now = 1000;
    expect(limiter.allow()).toBe(true);
  });
});
