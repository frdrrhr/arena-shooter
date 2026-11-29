import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG as C } from './config.js';
import { spawnPoints } from './spawns.js';

describe('spawnPoints', () => {
  it('returns one point per player, on a ring around the arena centre', () => {
    const points = spawnPoints(4, C);
    expect(points).toHaveLength(4);
    for (const p of points) {
      expect(Math.hypot(p.x - C.arenaWidth / 2, p.y - C.arenaHeight / 2)).toBeCloseTo(236);
    }
  });

  it('points each spawn at the centre', () => {
    for (const p of spawnPoints(3, C)) {
      const toCentre = { x: C.arenaWidth / 2 - p.x, y: C.arenaHeight / 2 - p.y };
      const length = Math.hypot(toCentre.x, toCentre.y);
      expect(Math.cos(p.aim)).toBeCloseTo(toCentre.x / length);
      expect(Math.sin(p.aim)).toBeCloseTo(toCentre.y / length);
    }
  });
});
