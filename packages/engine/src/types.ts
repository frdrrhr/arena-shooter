import type { Rect } from './geometry.js';

export interface Input {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Aim direction in radians. */
  aim: number;
  shoot: boolean;
}

export interface Player {
  id: string;
  x: number;
  y: number;
  aim: number;
  health: number;
  alive: boolean;
  /** Seconds until the player may shoot again. */
  cooldown: number;
  shotsFired: number;
  /** Shots that damaged another player. */
  shotsHit: number;
}

export interface Bullet {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  /** Velocity in pixels per second. */
  vx: number;
  vy: number;
}

/** Axis-aligned rectangle (x, y = top-left corner) that blocks players and bullets. */
export type Obstacle = Rect;

export interface GameState {
  tick: number;
  phase: 'playing' | 'finished';
  /** Set when phase is 'finished'; null means a draw. */
  winnerId: string | null;
  players: Player[];
  bullets: Bullet[];
  /** Fixed for the whole round. */
  obstacles: Obstacle[];
  nextBulletId: number;
}
