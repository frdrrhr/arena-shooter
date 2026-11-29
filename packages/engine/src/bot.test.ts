import { describe, expect, it } from 'vitest';
import { botInput } from './bot.js';
import { DEFAULT_CONFIG as C } from './config.js';
import { createGame, step } from './game.js';
import { seededRandom } from './random.js';
import type { GameState, Input, Obstacle, Player } from './types.js';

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

const world = (players: Player[]): GameState => ({
  ...createGame(['a', 'b'], C, seededRandom(1)),
  players,
  obstacles: [],
});

describe('botInput with obstacles', () => {
  const wall: Obstacle = { x: 160, y: 250, width: 60, height: 100 };
  const withWall = (players: Player[]): GameState => ({ ...world(players), obstacles: [wall] });

  it('does not shoot at a target hiding behind an obstacle, but does once it is in the clear', () => {
    const hidden = withWall([at('bot', 100, 300), at('foe', 700, 300)]);
    expect(botInput(hidden, 'bot', C).shoot).toBe(false);
    const exposed = withWall([at('bot', 100, 100), at('foe', 700, 100)]);
    expect(botInput(exposed, 'bot', C).shoot).toBe(true);
  });

  it('sidesteps instead of walking into an obstacle in its way', () => {
    const input = botInput(withWall([at('bot', 120, 300), at('foe', 700, 300)]), 'bot', C);
    expect(input.right).toBe(false);
    expect(input.up || input.down).toBe(true);
  });

  it('still approaches when nothing is in the way', () => {
    const input = botInput(withWall([at('bot', 100, 100), at('foe', 700, 100)]), 'bot', C);
    expect(input.right).toBe(true);
  });

  it('lets two bots finish a round on many random layouts, so they never get stuck behind walls', () => {
    const unfinished: number[] = [];
    for (let seed = 0; seed < 200; seed++) {
      let state = createGame(['a', 'b'], C, seededRandom(seed));
      for (let i = 0; i < 20 * 120 && state.phase === 'playing'; i++) {
        state = step(state, { a: botInput(state, 'a', C), b: botInput(state, 'b', C) }, 0.05, C);
      }
      if (state.phase !== 'finished') unfinished.push(seed);
    }
    expect(unfinished).toEqual([]);
  });
});

describe('botInput', () => {
  it('aims roughly at the nearest living enemy', () => {
    const state = world([at('bot', 100, 300), at('far', 700, 100), at('near', 100, 500)]);
    const input = botInput(state, 'bot', C);
    expect(input.aim).toBeCloseTo(Math.PI / 2, 0); // straight down, within the aim wobble
  });

  it('ignores dead enemies', () => {
    const state = world([
      at('bot', 100, 300),
      at('dead', 100, 400, { alive: false }),
      at('live', 700, 300),
    ]);
    expect(Math.abs(botInput(state, 'bot', C).aim)).toBeLessThan(0.3);
  });

  it('approaches an enemy that is far away', () => {
    const input = botInput(world([at('bot', 100, 300), at('foe', 700, 300)]), 'bot', C);
    expect(input.right).toBe(true);
    expect(input.left).toBe(false);
  });

  it('retreats from an enemy that is too close', () => {
    const input = botInput(world([at('bot', 400, 300), at('foe', 450, 300)]), 'bot', C);
    expect(input.left).toBe(true);
    expect(input.right).toBe(false);
  });

  it('shoots while it has an enemy', () => {
    expect(botInput(world([at('bot', 100, 300), at('foe', 700, 300)]), 'bot', C).shoot).toBe(true);
  });

  it('does nothing when it is dead or alone', () => {
    const idle: Partial<Input> = {
      up: false,
      down: false,
      left: false,
      right: false,
      shoot: false,
    };
    expect(
      botInput(world([at('bot', 1, 1, { alive: false }), at('foe', 9, 9)]), 'bot', C),
    ).toMatchObject(idle);
    expect(
      botInput(world([at('bot', 1, 1), at('foe', 9, 9, { alive: false })]), 'bot', C),
    ).toMatchObject(idle);
  });

  it('is deterministic', () => {
    const state = world([at('bot', 100, 300), at('foe', 500, 200)]);
    expect(botInput(state, 'bot', C)).toEqual(botInput(state, 'bot', C));
  });

  it('can win a fight: two bots finish a round', () => {
    let state = createGame(['a', 'b'], C, seededRandom(1));
    for (let i = 0; i < 20 * 120 && state.phase === 'playing'; i++) {
      state = step(state, { a: botInput(state, 'a', C), b: botInput(state, 'b', C) }, 0.05, C);
    }
    expect(state.phase).toBe('finished');
  });
});
