export interface EngineConfig {
  arenaWidth: number;
  arenaHeight: number;
  playerRadius: number;
  /** Pixels per second. */
  playerSpeed: number;
  maxHealth: number;
  bulletRadius: number;
  /** Pixels per second. */
  bulletSpeed: number;
  bulletDamage: number;
  /** Seconds between shots. */
  shotCooldown: number;
  obstacleMinCount: number;
  obstacleMaxCount: number;
  obstacleMinSize: number;
  obstacleMaxSize: number;
  /** Required free space around obstacles, as a multiple of the player diameter. */
  obstacleClearanceFactor: number;
}

export const DEFAULT_CONFIG: EngineConfig = {
  arenaWidth: 800,
  arenaHeight: 600,
  playerRadius: 16,
  playerSpeed: 200,
  maxHealth: 100,
  bulletRadius: 4,
  bulletSpeed: 500,
  bulletDamage: 25,
  shotCooldown: 0.4,
  obstacleMinCount: 2,
  obstacleMaxCount: 4,
  obstacleMinSize: 40,
  obstacleMaxSize: 120,
  obstacleClearanceFactor: 1.5,
};

/** Minimum distance between an obstacle and another obstacle, the arena border or a spawn point. */
export const obstacleClearance = (config: EngineConfig): number =>
  config.obstacleClearanceFactor * 2 * config.playerRadius;
