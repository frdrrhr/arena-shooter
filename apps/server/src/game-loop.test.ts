import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from './game-loop.js';

afterEach(() => vi.useRealTimers());

describe('GameLoop', () => {
  it('calls the tick function at the configured rate until stopped', () => {
    vi.useFakeTimers();
    const tick = vi.fn();
    const loop = new GameLoop(tick, 20);
    loop.start();
    vi.advanceTimersByTime(200);
    expect(tick).toHaveBeenCalledTimes(4);
    loop.stop();
    vi.advanceTimersByTime(200);
    expect(tick).toHaveBeenCalledTimes(4);
  });

  it('keeps running when a tick throws', () => {
    vi.useFakeTimers();
    const tick = vi.fn().mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const onError = vi.fn();
    const loop = new GameLoop(tick, 20, onError);
    loop.start();
    vi.advanceTimersByTime(100);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
    loop.stop();
  });
});
