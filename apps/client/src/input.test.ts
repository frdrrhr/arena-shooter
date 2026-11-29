import { describe, expect, it } from 'vitest';
import { aimAngle, keysToInput } from './input.js';

describe('keysToInput', () => {
  it('maps WASD and arrow keys by physical key code', () => {
    expect(keysToInput(new Set(['KeyW', 'KeyD']), 0, false)).toMatchObject({
      up: true,
      right: true,
      down: false,
      left: false,
    });
    expect(keysToInput(new Set(['ArrowDown', 'ArrowLeft']), 0, false)).toMatchObject({
      down: true,
      left: true,
      up: false,
      right: false,
    });
  });

  it('carries aim and shoot through', () => {
    expect(keysToInput(new Set(), 1.25, true)).toMatchObject({
      type: 'input',
      aim: 1.25,
      shoot: true,
    });
  });

  it('ignores unrelated keys', () => {
    expect(keysToInput(new Set(['KeyQ', 'Space']), 0, false)).toMatchObject({
      up: false,
      down: false,
      left: false,
      right: false,
    });
  });
});

describe('aimAngle', () => {
  it('points from the player to the pointer', () => {
    expect(aimAngle({ x: 10, y: 10 }, { x: 20, y: 10 })).toBe(0);
    expect(aimAngle({ x: 10, y: 10 }, { x: 10, y: 20 })).toBeCloseTo(Math.PI / 2);
  });
});
