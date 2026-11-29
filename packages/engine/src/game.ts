import type { EngineConfig } from './config.js';
import { clamp, pushCircleOutOfRect, segmentCircleEntry, segmentRectEntry } from './geometry.js';
import { generateObstacles } from './obstacles.js';
import { spawnPoints } from './spawns.js';
import type { Bullet, GameState, Input, Obstacle, Player } from './types.js';

export const NO_INPUT: Input = {
  up: false,
  down: false,
  left: false,
  right: false,
  aim: 0,
  shoot: false,
};

/** `random` returns values in [0, 1) and drives the obstacle layout, so the engine itself stays deterministic. */
export function createGame(
  playerIds: readonly string[],
  config: EngineConfig,
  random: () => number,
): GameState {
  if (playerIds.length < 2) throw new RangeError('A game needs at least two players');

  const spawns = spawnPoints(playerIds.length, config);
  const players = playerIds.map((id, index): Player => ({
    id,
    x: spawns[index]!.x,
    y: spawns[index]!.y,
    aim: spawns[index]!.aim,
    health: config.maxHealth,
    alive: true,
    cooldown: 0,
    shotsFired: 0,
    shotsHit: 0,
  }));

  return {
    tick: 0,
    phase: 'playing',
    winnerId: null,
    players,
    bullets: [],
    obstacles: generateObstacles(config, spawns, random),
    nextBulletId: 1,
  };
}

export interface RankedPlayer {
  id: string;
  shotsFired: number;
  shotsHit: number;
}

/** Winner first, then by shots hit (most first), then by shots fired (fewest first). */
export function ranking(state: GameState): RankedPlayer[] {
  return state.players
    .map(({ id, shotsFired, shotsHit }) => ({ id, shotsFired, shotsHit }))
    .sort((a, b) => {
      if (a.id === state.winnerId) return -1;
      if (b.id === state.winnerId) return 1;
      return b.shotsHit - a.shotsHit || a.shotsFired - b.shotsFired;
    });
}

/** Pure: returns the next state and never mutates the given one. */
export function step(
  state: GameState,
  inputs: Readonly<Record<string, Input>>,
  dt: number,
  config: EngineConfig,
): GameState {
  if (state.phase === 'finished') return state;

  const players = state.players.map((p) => ({ ...p }));
  for (const p of players) {
    if (p.alive) movePlayer(p, inputs[p.id] ?? NO_INPUT, dt, config, state.obstacles);
  }
  separatePlayers(players, config, state.obstacles);

  const bullets = advanceBullets(state.bullets, players, state.obstacles, dt, config);

  let nextBulletId = state.nextBulletId;
  for (const p of players) {
    if (p.alive && (inputs[p.id] ?? NO_INPUT).shoot && p.cooldown <= 0) {
      bullets.push(spawnBullet(nextBulletId++, p, config));
      p.cooldown = config.shotCooldown;
      p.shotsFired++;
    }
  }

  const survivors = players.filter((p) => p.alive);
  const finished = survivors.length <= 1;

  return {
    tick: state.tick + 1,
    phase: finished ? 'finished' : 'playing',
    winnerId: finished ? (survivors[0]?.id ?? null) : null,
    players,
    bullets,
    obstacles: state.obstacles,
    nextBulletId,
  };
}

function movePlayer(
  p: Player,
  input: Input,
  dt: number,
  config: EngineConfig,
  obstacles: readonly Obstacle[],
): void {
  const dx = Number(input.right) - Number(input.left);
  const dy = Number(input.down) - Number(input.up);
  const length = Math.hypot(dx, dy);
  if (length > 0) {
    p.x += (dx / length) * config.playerSpeed * dt;
    p.y += (dy / length) * config.playerSpeed * dt;
  }
  confine(p, config, obstacles);
  p.aim = input.aim;
  p.cooldown = Math.max(0, p.cooldown - dt);
}

function keepInside(p: Player, config: EngineConfig): void {
  p.x = clamp(p.x, config.playerRadius, config.arenaWidth - config.playerRadius);
  p.y = clamp(p.y, config.playerRadius, config.arenaHeight - config.playerRadius);
}

/** Pushing out after moving (rather than testing before) is what makes players slide along walls. */
function confine(p: Player, config: EngineConfig, obstacles: readonly Obstacle[]): void {
  for (const obstacle of obstacles) {
    const pushed = pushCircleOutOfRect(p, config.playerRadius, obstacle);
    p.x = pushed.x;
    p.y = pushed.y;
  }
  keepInside(p, config);
}

function separatePlayers(
  players: Player[],
  config: EngineConfig,
  obstacles: readonly Obstacle[],
): void {
  const minDistance = config.playerRadius * 2;
  const alive = players.filter((p) => p.alive);
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i]!;
      const b = alive[j]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= minDistance) continue;
      const nx = distance === 0 ? 1 : dx / distance;
      const ny = distance === 0 ? 0 : dy / distance;
      const push = (minDistance - distance) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      confine(a, config, obstacles);
      confine(b, config, obstacles);
    }
  }
}

function spawnBullet(id: number, owner: Player, config: EngineConfig): Bullet {
  const dx = Math.cos(owner.aim);
  const dy = Math.sin(owner.aim);
  const offset = config.playerRadius + config.bulletRadius + 1;
  return {
    id,
    ownerId: owner.id,
    x: owner.x + dx * offset,
    y: owner.y + dy * offset,
    vx: dx * config.bulletSpeed,
    vy: dy * config.bulletSpeed,
  };
}

/**
 * Moves bullets, applies damage to the players they hit (mutating `players`) and drops spent bullets.
 * Whatever a bullet reaches first along its path (a player or an obstacle) stops it.
 */
function advanceBullets(
  bullets: readonly Bullet[],
  players: Player[],
  obstacles: readonly Obstacle[],
  dt: number,
  config: EngineConfig,
): Bullet[] {
  const hitDistance = config.playerRadius + config.bulletRadius;
  const remaining: Bullet[] = [];

  for (const bullet of bullets) {
    const from = { x: bullet.x, y: bullet.y };
    const to = { x: bullet.x + bullet.vx * dt, y: bullet.y + bullet.vy * dt };

    // Test the whole path, not just the end point, so fast bullets cannot tunnel.
    const wallEntry = earliest(
      obstacles.map((o) => segmentRectEntry(from, to, o, config.bulletRadius)),
    );
    let victim: Player | undefined;
    let victimEntry = Infinity;
    for (const p of players) {
      if (!p.alive || p.id === bullet.ownerId) continue;
      const entry = segmentCircleEntry(from, to, p, hitDistance);
      if (entry !== undefined && entry < victimEntry) {
        victim = p;
        victimEntry = entry;
      }
    }

    if (victim && victimEntry <= (wallEntry ?? Infinity)) {
      victim.health = Math.max(0, victim.health - config.bulletDamage);
      victim.alive = victim.health > 0;
      const shooter = players.find((p) => p.id === bullet.ownerId);
      if (shooter) shooter.shotsHit++;
    } else if (wallEntry !== undefined) {
      continue; // absorbed by an obstacle
    } else if (to.x >= 0 && to.x <= config.arenaWidth && to.y >= 0 && to.y <= config.arenaHeight) {
      remaining.push({ ...bullet, x: to.x, y: to.y });
    }
  }
  return remaining;
}

function earliest(entries: readonly (number | undefined)[]): number | undefined {
  const found = entries.filter((e): e is number => e !== undefined);
  return found.length > 0 ? Math.min(...found) : undefined;
}
