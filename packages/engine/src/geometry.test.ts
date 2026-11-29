import { describe, expect, it } from 'vitest';
import {
  clamp,
  distanceToRect,
  pushCircleOutOfRect,
  rectDistance,
  segmentCircleEntry,
  segmentRectEntry,
} from './geometry.js';

describe('clamp', () => {
  it('limits a value to the range', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});

describe('distanceToRect', () => {
  const rect = { x: 10, y: 10, width: 20, height: 10 };

  it('is zero inside or on the edge', () => {
    expect(distanceToRect({ x: 15, y: 15 }, rect)).toBe(0);
    expect(distanceToRect({ x: 10, y: 12 }, rect)).toBe(0);
  });

  it('measures to the nearest side and to the nearest corner', () => {
    expect(distanceToRect({ x: 20, y: 0 }, rect)).toBe(10);
    expect(distanceToRect({ x: 0, y: 15 }, rect)).toBe(10);
    expect(distanceToRect({ x: 33, y: 24 }, rect)).toBe(5); // 3 right of, 4 below the corner (30, 20)
  });
});

describe('rectDistance', () => {
  const a = { x: 0, y: 0, width: 10, height: 10 };

  it('is zero for overlapping or touching rectangles', () => {
    expect(rectDistance(a, { x: 5, y: 5, width: 10, height: 10 })).toBe(0);
    expect(rectDistance(a, { x: 10, y: 0, width: 5, height: 5 })).toBe(0);
  });

  it('measures the gap along one axis', () => {
    expect(rectDistance(a, { x: 25, y: 2, width: 5, height: 5 })).toBe(15);
    expect(rectDistance({ x: 25, y: 2, width: 5, height: 5 }, a)).toBe(15);
  });

  it('measures the diagonal gap between corners', () => {
    expect(rectDistance(a, { x: 13, y: 14, width: 5, height: 5 })).toBe(5);
  });
});

describe('segmentRectEntry', () => {
  const rect = { x: 40, y: 0, width: 20, height: 100 };

  it('returns the fraction of the segment at which it enters the rectangle', () => {
    expect(segmentRectEntry({ x: 0, y: 50 }, { x: 100, y: 50 }, rect)).toBeCloseTo(0.4);
  });

  it('grows the rectangle by a margin', () => {
    expect(segmentRectEntry({ x: 0, y: 50 }, { x: 100, y: 50 }, rect, 4)).toBeCloseTo(0.36);
  });

  it('is 0 when the segment starts inside', () => {
    expect(segmentRectEntry({ x: 50, y: 50 }, { x: 100, y: 50 }, rect)).toBe(0);
  });

  it('misses when the segment stops short, passes beside or runs away', () => {
    expect(segmentRectEntry({ x: 0, y: 50 }, { x: 30, y: 50 }, rect)).toBeUndefined();
    expect(segmentRectEntry({ x: 0, y: 150 }, { x: 100, y: 150 }, rect)).toBeUndefined();
    expect(segmentRectEntry({ x: 70, y: 50 }, { x: 100, y: 50 }, rect)).toBeUndefined();
  });

  it('works for a vertical segment and a diagonal one', () => {
    expect(segmentRectEntry({ x: 50, y: -50 }, { x: 50, y: 150 }, rect)).toBeCloseTo(0.25);
    expect(segmentRectEntry({ x: 0, y: 0 }, { x: 100, y: 100 }, rect)).toBeCloseTo(0.4);
  });

  it('handles a zero-length segment', () => {
    expect(segmentRectEntry({ x: 50, y: 50 }, { x: 50, y: 50 }, rect)).toBe(0);
    expect(segmentRectEntry({ x: 0, y: 0 }, { x: 0, y: 0 }, rect)).toBeUndefined();
  });
});

describe('segmentCircleEntry', () => {
  const center = { x: 50, y: 0 };

  it('returns the fraction at which the segment enters the circle', () => {
    expect(segmentCircleEntry({ x: 0, y: 0 }, { x: 100, y: 0 }, center, 10)).toBeCloseTo(0.4);
  });

  it('is 0 when the segment starts inside the circle', () => {
    expect(segmentCircleEntry({ x: 45, y: 0 }, { x: 100, y: 0 }, center, 10)).toBe(0);
  });

  it('misses when it stops short, passes beside or points away', () => {
    expect(segmentCircleEntry({ x: 0, y: 0 }, { x: 30, y: 0 }, center, 10)).toBeUndefined();
    expect(segmentCircleEntry({ x: 0, y: 20 }, { x: 100, y: 20 }, center, 10)).toBeUndefined();
    expect(segmentCircleEntry({ x: 70, y: 0 }, { x: 100, y: 0 }, center, 10)).toBeUndefined();
  });
});

describe('pushCircleOutOfRect', () => {
  const rect = { x: 100, y: 100, width: 50, height: 50 };

  it('leaves a circle that does not overlap where it is', () => {
    expect(pushCircleOutOfRect({ x: 80, y: 120 }, 16, rect)).toEqual({ x: 80, y: 120 });
  });

  it('pushes an overlapping circle out along the shortest way, so it touches the rectangle', () => {
    expect(pushCircleOutOfRect({ x: 90, y: 120 }, 16, rect)).toEqual({ x: 84, y: 120 });
    const corner = pushCircleOutOfRect({ x: 96, y: 96 }, 16, rect);
    expect(distanceToRect(corner, rect)).toBeCloseTo(16);
    expect(corner.x).toBeLessThan(100);
    expect(corner.y).toBeLessThan(100);
  });

  it('moves a centre that is inside the rectangle out through the nearest side', () => {
    expect(pushCircleOutOfRect({ x: 105, y: 125 }, 16, rect)).toEqual({ x: 84, y: 125 });
    expect(pushCircleOutOfRect({ x: 125, y: 145 }, 16, rect)).toEqual({ x: 125, y: 166 });
  });
});
