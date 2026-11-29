import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG as C } from './config.js';
import { createGame, ranking, step } from './game.js';
import { seededRandom } from './random.js';
import type { Bullet, GameState, Input, Obstacle, Player } from './types.js';
import { distanceToRect } from './geometry.js';

const NONE: Input = { up: false, down: false, left: false, right: false, aim: 0, shoot: false };
const DT = 0.05;

const at = (id: string, x: number, y: number, extra: Partial<Player> = {}): Player => ({
  id,
  x,
  y,
  aim: 0,
  health: C.maxHealth,
  alive: true,
  cooldown: 0,
  shotsFired: 0,
  shotsHit: 0,
  ...extra,
});

const bullet = (extra: Partial<Bullet>): Bullet => ({
  id: 1,
  ownerId: 'a',
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  ...extra,
});

function duel(players: Player[], bullets: Bullet[] = [], obstacles: Obstacle[] = []): GameState {
  return {
    ...createGame(['a', 'b'], C, seededRandom(1)),
    players,
    bullets,
    obstacles,
    nextBulletId: 100,
  };
}

const player = (state: GameState, id: string) => state.players.find((p) => p.id === id)!;

describe('createGame', () => {
  it('spawns every player alive, at full health, inside the arena and apart from each other', () => {
    const state = createGame(['a', 'b', 'c', 'd'], C, seededRandom(1));
    expect(state.phase).toBe('playing');
    expect(state.winnerId).toBeNull();
    expect(state.players).toHaveLength(4);
    for (const p of state.players) {
      expect(p.alive).toBe(true);
      expect(p.health).toBe(C.maxHealth);
      expect(p.x).toBeGreaterThanOrEqual(C.playerRadius);
      expect(p.x).toBeLessThanOrEqual(C.arenaWidth - C.playerRadius);
      expect(p.y).toBeGreaterThanOrEqual(C.playerRadius);
      expect(p.y).toBeLessThanOrEqual(C.arenaHeight - C.playerRadius);
    }
    const [first, ...others] = state.players;
    for (const other of others) {
      expect(Math.hypot(first!.x - other.x, first!.y - other.y)).toBeGreaterThan(
        C.playerRadius * 2,
      );
    }
  });

  it('needs at least two players', () => {
    expect(() => createGame(['solo'], C, seededRandom(1))).toThrow(RangeError);
  });
});

describe('createGame obstacles', () => {
  it('adds 2 to 4 obstacles that keep clear of every spawned player', () => {
    for (let seed = 0; seed < 50; seed++) {
      const state = createGame(['a', 'b', 'c'], C, seededRandom(seed));
      expect(state.obstacles.length).toBeGreaterThanOrEqual(2);
      expect(state.obstacles.length).toBeLessThanOrEqual(4);
      for (const o of state.obstacles) {
        for (const p of state.players) expect(distanceToRect(p, o)).toBeGreaterThan(C.playerRadius);
      }
    }
  });

  it('draws a different layout from a different random sequence, and the same from the same one', () => {
    const layout = (seed: number) => createGame(['a', 'b'], C, seededRandom(seed)).obstacles;
    expect(layout(1)).toEqual(layout(1));
    expect(layout(1)).not.toEqual(layout(2));
  });
});

describe('step: movement', () => {
  it('moves at playerSpeed', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    const next = step(state, { a: { ...NONE, right: true } }, DT, C);
    expect(player(next, 'a').x).toBeCloseTo(100 + C.playerSpeed * DT);
    expect(player(next, 'a').y).toBe(100);
  });

  it('does not move faster diagonally', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    const p = player(step(state, { a: { ...NONE, right: true, down: true } }, DT, C), 'a');
    expect(Math.hypot(p.x - 100, p.y - 100)).toBeCloseTo(C.playerSpeed * DT);
  });

  it('cancels opposite keys', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    const p = player(step(state, { a: { ...NONE, left: true, right: true } }, DT, C), 'a');
    expect(p.x).toBe(100);
  });

  it('keeps players inside the arena', () => {
    const state = duel([at('a', C.playerRadius, C.playerRadius), at('b', 700, 500)]);
    const p = player(step(state, { a: { ...NONE, left: true, up: true } }, DT, C), 'a');
    expect(p.x).toBe(C.playerRadius);
    expect(p.y).toBe(C.playerRadius);
  });

  it('tracks the aim angle', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    expect(player(step(state, { a: { ...NONE, aim: 2 } }, DT, C), 'a').aim).toBe(2);
  });

  it('pushes overlapping players apart', () => {
    const state = duel([at('a', 400, 300), at('b', 410, 300)]);
    const next = step(state, {}, DT, C);
    const d = Math.hypot(
      player(next, 'a').x - player(next, 'b').x,
      player(next, 'a').y - player(next, 'b').y,
    );
    expect(d).toBeGreaterThanOrEqual(C.playerRadius * 2 - 1e-9);
  });

  it('ignores input for dead players', () => {
    const state = duel([
      at('a', 100, 100, { alive: false, health: 0 }),
      at('b', 700, 500),
      at('c', 300, 300),
    ]);
    const p = player(step(state, { a: { ...NONE, right: true } }, DT, C), 'a');
    expect(p.x).toBe(100);
  });

  it('does not mutate the previous state', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    const snapshot = structuredClone(state);
    step(state, { a: { ...NONE, right: true, shoot: true } }, DT, C);
    expect(state).toEqual(snapshot);
  });

  it('advances the tick', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    expect(step(state, {}, DT, C).tick).toBe(state.tick + 1);
  });
});

describe('step: shooting', () => {
  const shooter = { ...NONE, shoot: true, aim: 0 };

  it('spawns a bullet moving along the aim direction', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    const next = step(state, { a: shooter }, DT, C);
    expect(next.bullets).toHaveLength(1);
    const b = next.bullets[0]!;
    expect(b.ownerId).toBe('a');
    expect(b.vx).toBeCloseTo(C.bulletSpeed);
    expect(b.vy).toBeCloseTo(0);
    expect(b.x).toBeGreaterThan(100 + C.playerRadius);
    expect(next.nextBulletId).toBe(state.nextBulletId + 1);
  });

  it('respects the cooldown between shots', () => {
    let state = duel([at('a', 100, 100), at('b', 700, 500)]);
    state = step(state, { a: shooter }, DT, C);
    state = step(state, { a: shooter }, DT, C);
    expect(state.bullets).toHaveLength(1);

    const ticksUntilReady = Math.ceil(C.shotCooldown / DT) + 1; // +1 absorbs float rounding
    for (let i = 0; i < ticksUntilReady; i++) state = step(state, { a: shooter }, DT, C);
    expect(state.bullets.length).toBeGreaterThanOrEqual(2);
  });

  it('does not shoot without the shoot input', () => {
    const state = duel([at('a', 100, 100), at('b', 700, 500)]);
    expect(step(state, { a: NONE }, DT, C).bullets).toHaveLength(0);
  });
});

describe('step: bullets and damage', () => {
  it('damages the player that is hit and removes the bullet', () => {
    const state = duel(
      [at('a', 100, 300), at('b', 300, 300)],
      [bullet({ x: 290, y: 300, vx: C.bulletSpeed })],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'b').health).toBe(C.maxHealth - C.bulletDamage);
    expect(next.bullets).toHaveLength(0);
  });

  it('never hits the owner', () => {
    const state = duel(
      [at('a', 300, 300), at('b', 700, 500)],
      [bullet({ x: 295, y: 300, vx: C.bulletSpeed })],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'a').health).toBe(C.maxHealth);
  });

  it('does not tunnel through a player in a single step', () => {
    const state = duel(
      [at('a', 50, 300), at('b', 300, 300)],
      [bullet({ x: 250, y: 300, vx: 5000 })],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'b').health).toBeLessThan(C.maxHealth);
  });

  it('misses a player that is off the bullet path', () => {
    const state = duel(
      [at('a', 50, 100), at('b', 300, 300)],
      [bullet({ x: 250, y: 100, vx: C.bulletSpeed })],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'b').health).toBe(C.maxHealth);
    expect(next.bullets).toHaveLength(1);
  });

  it('removes bullets that leave the arena', () => {
    const state = duel(
      [at('a', 50, 100), at('b', 700, 500)],
      [bullet({ x: C.arenaWidth - 2, y: 300, vx: C.bulletSpeed })],
    );
    expect(step(state, {}, DT, C).bullets).toHaveLength(0);
  });

  it('kills a player whose health reaches zero', () => {
    const state = duel(
      [at('a', 100, 300), at('b', 300, 300, { health: C.bulletDamage }), at('c', 700, 500)],
      [bullet({ x: 290, y: 300, vx: C.bulletSpeed })],
    );
    const b = player(step(state, {}, DT, C), 'b');
    expect(b.health).toBe(0);
    expect(b.alive).toBe(false);
  });
});

describe('step: obstacles block players', () => {
  const wall: Obstacle = { x: 140, y: 100, width: 60, height: 400 };
  const hold = (input: Partial<Input>, state: GameState, ticks: number) => {
    for (let i = 0; i < ticks; i++) state = step(state, { a: { ...NONE, ...input } }, DT, C);
    return player(state, 'a');
  };

  it('stops a player that walks into an obstacle', () => {
    const state = duel([at('a', 100, 300), at('b', 700, 500)], [], [wall]);
    const a = hold({ right: true }, state, 30);
    expect(a.x).toBeCloseTo(wall.x - C.playerRadius);
    expect(a.y).toBe(300);
  });

  it('lets a player slide along the obstacle instead of sticking to it', () => {
    const state = duel([at('a', 120, 200), at('b', 700, 500)], [], [wall]);
    const a = hold({ right: true, down: true }, state, 10);
    expect(a.x).toBeLessThanOrEqual(wall.x - C.playerRadius + 1e-9);
    expect(a.y).toBeGreaterThan(200 + 50);
  });

  it('blocks from every side', () => {
    const fromBelow = hold(
      { up: true },
      duel([at('a', 170, 560), at('b', 700, 50)], [], [wall]),
      60,
    );
    expect(fromBelow.y).toBeCloseTo(wall.y + wall.height + C.playerRadius);
    const fromRight = hold(
      { left: true },
      duel([at('a', 300, 300), at('b', 700, 500)], [], [wall]),
      60,
    );
    expect(fromRight.x).toBeCloseTo(wall.x + wall.width + C.playerRadius);
  });

  it('never leaves a player overlapping an obstacle, even when pushed by another player', () => {
    const state = duel([at('a', 124, 300), at('b', 124, 330)], [], [wall]);
    const next = step(state, { b: { ...NONE, right: true } }, DT, C);
    for (const p of next.players) {
      expect(distanceToRect(p, wall)).toBeGreaterThanOrEqual(C.playerRadius - 1e-9);
    }
  });

  it('moves a player that ends up inside an obstacle out through the nearest side', () => {
    const state = duel([at('a', 150, 300), at('b', 700, 500)], [], [wall]);
    const a = player(step(state, {}, DT, C), 'a');
    expect(a.x).toBeCloseTo(wall.x - C.playerRadius);
  });
});

describe('step: obstacles stop bullets', () => {
  const wall: Obstacle = { x: 200, y: 250, width: 40, height: 100 };

  it('destroys a bullet that hits an obstacle, without harming anyone behind it', () => {
    const state = duel(
      [at('a', 50, 300), at('b', 400, 300)],
      [bullet({ x: 190, y: 300, vx: C.bulletSpeed })],
      [wall],
    );
    const next = step(state, {}, DT, C);
    expect(next.bullets).toHaveLength(0);
    expect(player(next, 'b').health).toBe(C.maxHealth);
    expect(player(next, 'a').shotsHit).toBe(0);
  });

  it('cannot be tunnelled by a fast bullet', () => {
    const state = duel(
      [at('a', 50, 300), at('b', 700, 300)],
      [bullet({ x: 150, y: 300, vx: 5000 })],
      [wall],
    );
    const next = step(state, {}, DT, C);
    expect(next.bullets).toHaveLength(0);
    expect(player(next, 'b').health).toBe(C.maxHealth);
  });

  it('lets bullets fly past an obstacle', () => {
    const state = duel(
      [at('a', 50, 100), at('b', 700, 500)],
      [bullet({ x: 190, y: 100, vx: C.bulletSpeed })],
      [wall],
    );
    expect(step(state, {}, DT, C).bullets).toHaveLength(1);
  });

  it('still hits a player that stands in front of the obstacle', () => {
    const state = duel(
      [at('a', 50, 300), at('b', 165, 300)],
      [bullet({ x: 130, y: 300, vx: C.bulletSpeed })],
      [wall],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'b').health).toBe(C.maxHealth - C.bulletDamage);
    expect(player(next, 'a').shotsHit).toBe(1);
  });

  it('removes a bullet fired from right against a wall on the next step', () => {
    let state = duel([at('a', 184, 300), at('b', 700, 500)], [], [wall]);
    state = step(state, { a: { ...NONE, shoot: true } }, DT, C);
    expect(player(state, 'a').shotsFired).toBe(1);
    state = step(state, {}, DT, C);
    expect(state.bullets).toHaveLength(0);
  });
});

describe('step: shot statistics', () => {
  it('counts shots fired', () => {
    let state = duel([at('a', 100, 100), at('b', 700, 500)]);
    state = step(state, { a: { ...NONE, shoot: true } }, DT, C);
    expect(player(state, 'a').shotsFired).toBe(1);
    expect(player(state, 'b').shotsFired).toBe(0);
  });

  it('counts a hit for the shooter, including the killing shot', () => {
    const state = duel(
      [at('a', 100, 300), at('b', 300, 300, { health: C.bulletDamage }), at('c', 700, 500)],
      [bullet({ x: 290, y: 300, vx: C.bulletSpeed })],
    );
    const next = step(state, {}, DT, C);
    expect(player(next, 'a').shotsHit).toBe(1);
    expect(player(next, 'b').shotsHit).toBe(0);
  });

  it('does not count a miss as a hit', () => {
    const state = duel(
      [at('a', 50, 100), at('b', 300, 300)],
      [bullet({ x: 250, y: 100, vx: C.bulletSpeed })],
    );
    expect(player(step(state, {}, DT, C), 'a').shotsHit).toBe(0);
  });
});

describe('ranking', () => {
  const stats = (id: string, shotsHit: number, shotsFired: number, extra: Partial<Player> = {}) =>
    at(id, 0, 0, { shotsHit, shotsFired, ...extra });

  it('puts the winner first, then orders by hits, then by fewer shots fired', () => {
    const state: GameState = {
      ...duel([]),
      phase: 'finished',
      winnerId: 'c',
      players: [
        stats('a', 5, 10),
        stats('b', 5, 8),
        stats('c', 1, 20, { alive: true }),
        stats('d', 9, 9),
      ],
    };
    expect(ranking(state).map((r) => r.id)).toEqual(['c', 'd', 'b', 'a']);
  });

  it('has no special first place in a draw', () => {
    const state: GameState = {
      ...duel([]),
      phase: 'finished',
      winnerId: null,
      players: [stats('a', 1, 4), stats('b', 3, 4)],
    };
    expect(ranking(state).map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('reports each player with their shot counts', () => {
    const state = { ...duel([stats('a', 2, 7), stats('b', 0, 0)]), winnerId: 'a' };
    expect(ranking(state)[0]).toEqual({ id: 'a', shotsFired: 7, shotsHit: 2 });
  });
});

describe('step: win condition', () => {
  it('finishes the round when one player is left alive', () => {
    const state = duel(
      [at('a', 100, 300), at('b', 300, 300, { health: C.bulletDamage })],
      [bullet({ x: 290, y: 300, vx: C.bulletSpeed })],
    );
    const next = step(state, {}, DT, C);
    expect(next.phase).toBe('finished');
    expect(next.winnerId).toBe('a');
  });

  it('keeps playing while two or more players are alive', () => {
    const state = duel([at('a', 100, 300), at('b', 300, 300), at('c', 600, 100)]);
    expect(step(state, {}, DT, C).phase).toBe('playing');
  });

  it('declares a draw when the last players die in the same tick', () => {
    const state = duel(
      [
        at('a', 100, 300, { health: C.bulletDamage }),
        at('b', 500, 300, { health: C.bulletDamage }),
      ],
      [
        bullet({ id: 1, ownerId: 'b', x: 110, y: 300, vx: -C.bulletSpeed }),
        bullet({ id: 2, ownerId: 'a', x: 490, y: 300, vx: C.bulletSpeed }),
      ],
    );
    const next = step(state, {}, DT, C);
    expect(next.phase).toBe('finished');
    expect(next.winnerId).toBeNull();
  });

  it('freezes the state once finished', () => {
    const state: GameState = {
      ...duel([at('a', 100, 100), at('b', 300, 300)]),
      phase: 'finished',
      winnerId: 'a',
    };
    expect(step(state, { a: { ...NONE, right: true } }, DT, C)).toBe(state);
  });
});
