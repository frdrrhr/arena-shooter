import type { EngineConfig } from './config.js';

export interface SpawnPoint {
  x: number;
  y: number;
  /** Initial aim direction in radians (towards the arena centre). */
  aim: number;
}

/** Evenly spaced on a ring around the arena centre, facing inwards. */
export function spawnPoints(playerCount: number, config: EngineConfig): SpawnPoint[] {
  const cx = config.arenaWidth / 2;
  const cy = config.arenaHeight / 2;
  const ringRadius = Math.min(cx, cy) - 4 * config.playerRadius;

  return Array.from({ length: playerCount }, (_, index) => {
    const angle = (2 * Math.PI * index) / playerCount;
    return {
      x: cx + ringRadius * Math.cos(angle),
      y: cy + ringRadius * Math.sin(angle),
      aim: angle + Math.PI,
    };
  });
}
