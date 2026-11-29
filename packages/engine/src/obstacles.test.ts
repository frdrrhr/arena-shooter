import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG as C, obstacleClearance } from './config.js';
import { distanceToRect, rectDistance } from './geometry.js';
import { generateObstacles } from './obstacles.js';
import { spawnPoints } from './spawns.js';
import { seededRandom } from './random.js';

const CLEARANCE = 48; // 1.5 × the player diameter of 32

describe('obstacleClearance', () => {
  it('is one and a half player sizes', () => {
    expect(obstacleClearance(C)).toBe(CLEARANCE);
  });
});

describe('generateObstacles', () => {
  const LAYOUTS = 1000;
  const layouts = Array.from({ length: LAYOUTS }, (_, seed) => {
    const spawns = spawnPoints(2 + (seed % 7), C); // 2..8 players
    return { spawns, obstacles: generateObstacles(C, spawns, seededRandom(seed)) };
  });

  it('creates 2 to 4 obstacles, and every amount occurs', () => {
    const counts = new Set(layouts.map((l) => l.obstacles.length));
    expect([...counts].sort()).toEqual([2, 3, 4]);
  });

  it('keeps every obstacle within the configured size range', () => {
    for (const { obstacles } of layouts) {
      for (const o of obstacles) {
        for (const side of [o.width, o.height]) {
          expect(side).toBeGreaterThanOrEqual(C.obstacleMinSize);
          expect(side).toBeLessThanOrEqual(C.obstacleMaxSize);
        }
      }
    }
  });

  it('never lets obstacles overlap, and keeps at least 1.5 player sizes between them', () => {
    for (const { obstacles } of layouts) {
      for (let i = 0; i < obstacles.length; i++) {
        for (let j = i + 1; j < obstacles.length; j++) {
          expect(rectDistance(obstacles[i]!, obstacles[j]!)).toBeGreaterThanOrEqual(CLEARANCE);
        }
      }
    }
  });

  it('never touches the arena border, and keeps at least 1.5 player sizes from it', () => {
    for (const { obstacles } of layouts) {
      for (const o of obstacles) {
        expect(o.x).toBeGreaterThanOrEqual(CLEARANCE);
        expect(o.y).toBeGreaterThanOrEqual(CLEARANCE);
        expect(C.arenaWidth - (o.x + o.width)).toBeGreaterThanOrEqual(CLEARANCE);
        expect(C.arenaHeight - (o.y + o.height)).toBeGreaterThanOrEqual(CLEARANCE);
      }
    }
  });

  it('keeps clear of every spawn point', () => {
    for (const { obstacles, spawns } of layouts) {
      for (const o of obstacles) {
        for (const spawn of spawns) {
          expect(distanceToRect(spawn, o)).toBeGreaterThanOrEqual(CLEARANCE);
        }
      }
    }
  });

  it('is deterministic for a given random sequence', () => {
    const spawns = spawnPoints(4, C);
    expect(generateObstacles(C, spawns, seededRandom(7))).toEqual(
      generateObstacles(C, spawns, seededRandom(7)),
    );
  });

  it('fails loudly instead of breaking the rules when no valid layout can be found', () => {
    // A constant random number puts every obstacle at the same spot, so two can never coexist.
    expect(() => generateObstacles(C, spawnPoints(2, C), () => 0.5)).toThrow(/obstacles/);
  });
});
