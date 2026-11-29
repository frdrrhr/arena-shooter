import { obstacleClearance, type EngineConfig } from './config.js';
import { distanceToRect, rectDistance, type Point } from './geometry.js';
import type { Obstacle } from './types.js';

const PLACEMENT_ATTEMPTS = 100;
const LAYOUT_RESTARTS = 20;

/**
 * Random layout of obstacleMinCount..obstacleMaxCount rectangles. Every obstacle keeps the
 * clearance from the arena border, from every other obstacle and from every spawn point.
 * `random` returns values in [0, 1), which keeps the engine pure and deterministic in tests.
 */
export function generateObstacles(
  config: EngineConfig,
  spawns: readonly Point[],
  random: () => number,
): Obstacle[] {
  const { obstacleMinCount: min, obstacleMaxCount: max } = config;
  const target = min + Math.floor(random() * (max - min + 1));

  // Rejection sampling; if a count turns out to be hard to place, settle for fewer, but never below the minimum.
  for (let count = target; count >= min; count--) {
    for (let restart = 0; restart < LAYOUT_RESTARTS; restart++) {
      const layout = tryLayout(count, config, spawns, random);
      if (layout) return layout;
    }
  }
  throw new Error(`Could not place ${min} obstacles that satisfy the clearance rules`);
}

function tryLayout(
  count: number,
  config: EngineConfig,
  spawns: readonly Point[],
  random: () => number,
): Obstacle[] | undefined {
  const placed: Obstacle[] = [];
  while (placed.length < count) {
    const obstacle = tryPlace(config, spawns, placed, random);
    if (!obstacle) return undefined;
    placed.push(obstacle);
  }
  return placed;
}

function tryPlace(
  config: EngineConfig,
  spawns: readonly Point[],
  placed: readonly Obstacle[],
  random: () => number,
): Obstacle | undefined {
  const clearance = obstacleClearance(config);
  const between = (low: number, high: number) => low + random() * (high - low);

  for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
    const width = between(config.obstacleMinSize, config.obstacleMaxSize);
    const height = between(config.obstacleMinSize, config.obstacleMaxSize);
    const candidate: Obstacle = {
      x: between(clearance, config.arenaWidth - clearance - width),
      y: between(clearance, config.arenaHeight - clearance - height),
      width,
      height,
    };
    const clear =
      placed.every((other) => rectDistance(candidate, other) >= clearance) &&
      spawns.every((spawn) => distanceToRect(spawn, candidate) >= clearance);
    if (clear) return candidate;
  }
  return undefined;
}
