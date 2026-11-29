import { describe, expect, it } from 'vitest';
import { BOT_NAMES, pickBotName } from './bot-names.js';

describe('pickBotName', () => {
  it('picks from the pool using the given random number', () => {
    expect(pickBotName(new Set(), () => 0)).toBe(BOT_NAMES[0]);
    expect(pickBotName(new Set(), () => 0.999)).toBe(BOT_NAMES.at(-1));
  });

  it('never picks a name that is already taken', () => {
    const taken = new Set<string>();
    for (let i = 0; i < BOT_NAMES.length; i++) taken.add(pickBotName(taken, () => 0));
    expect(taken.size).toBe(BOT_NAMES.length);
  });

  it('still returns a unique name when the pool is exhausted', () => {
    const taken = new Set<string>(BOT_NAMES);
    const name = pickBotName(taken, () => 0);
    expect(taken.has(name)).toBe(false);
  });

  it('has names that fit the player name limit', () => {
    for (const name of BOT_NAMES) expect(name.length).toBeLessThanOrEqual(16);
  });
});
