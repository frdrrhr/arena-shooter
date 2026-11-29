import type { InputMessage } from '@arena/shared';

export interface Point {
  x: number;
  y: number;
}

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
} as const;

const anyDown = (keys: ReadonlySet<string>, codes: readonly string[]) =>
  codes.some((c) => keys.has(c));

export function keysToInput(keys: ReadonlySet<string>, aim: number, shoot: boolean): InputMessage {
  return {
    type: 'input',
    up: anyDown(keys, KEYS.up),
    down: anyDown(keys, KEYS.down),
    left: anyDown(keys, KEYS.left),
    right: anyDown(keys, KEYS.right),
    aim,
    shoot,
  };
}

export const aimAngle = (from: Point, to: Point): number =>
  Math.atan2(to.y - from.y, to.x - from.x);
