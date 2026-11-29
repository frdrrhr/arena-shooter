import type { SnapshotMessage } from '@arena/shared';
import { describe, expect, it } from 'vitest';
import { SnapshotBuffer } from './interpolation.js';

const snap = (
  tick: number,
  players: Array<{ id: string; x: number; y?: number; aim?: number; health?: number }>,
  bullets: Array<{ id: number; x: number; y?: number }> = [],
): SnapshotMessage => ({
  type: 'snapshot',
  tick,
  phase: 'playing',
  winnerId: null,
  players: players.map((p) => ({ y: 0, aim: 0, health: 100, alive: true, ...p })),
  bullets: bullets.map((b) => ({ y: 0, ...b })),
});

describe('SnapshotBuffer', () => {
  it('returns nothing before the first snapshot', () => {
    expect(new SnapshotBuffer(100).sample(0)).toBeUndefined();
  });

  it('interpolates positions between two snapshots, rendering `delay` ms in the past', () => {
    const buffer = new SnapshotBuffer(100);
    buffer.push(snap(1, [{ id: 'a', x: 0 }]), 1000);
    buffer.push(snap(2, [{ id: 'a', x: 100 }]), 1050);
    // render time = 1150 - 100 = 1050 -> exactly the second snapshot; 1100-100=1000 -> first
    expect(buffer.sample(1100)?.players[0]?.x).toBe(0);
    expect(buffer.sample(1125)?.players[0]?.x).toBe(50);
    expect(buffer.sample(1150)?.players[0]?.x).toBe(100);
  });

  it('holds the newest snapshot instead of extrapolating', () => {
    const buffer = new SnapshotBuffer(100);
    buffer.push(snap(1, [{ id: 'a', x: 0 }]), 1000);
    buffer.push(snap(2, [{ id: 'a', x: 100 }]), 1050);
    expect(buffer.sample(5000)?.players[0]?.x).toBe(100);
  });

  it('holds the oldest snapshot while the buffer is still filling', () => {
    const buffer = new SnapshotBuffer(100);
    buffer.push(snap(1, [{ id: 'a', x: 7 }]), 1000);
    expect(buffer.sample(1000)?.players[0]?.x).toBe(7);
  });

  it('interpolates bullets that exist in both snapshots and keeps new ones as they are', () => {
    const buffer = new SnapshotBuffer(0);
    buffer.push(snap(1, [{ id: 'a', x: 0 }], [{ id: 1, x: 0 }]), 0);
    buffer.push(
      snap(
        2,
        [{ id: 'a', x: 0 }],
        [
          { id: 1, x: 40 },
          { id: 2, x: 99 },
        ],
      ),
      100,
    );
    const bullets = buffer.sample(50)!.bullets;
    expect(bullets.find((b) => b.id === 1)?.x).toBe(20);
    expect(bullets.find((b) => b.id === 2)?.x).toBe(99);
  });

  it('takes discrete values such as health from the newer snapshot once past halfway', () => {
    const buffer = new SnapshotBuffer(0);
    buffer.push(snap(1, [{ id: 'a', x: 0, health: 100 }]), 0);
    buffer.push(snap(2, [{ id: 'a', x: 0, health: 75 }]), 100);
    expect(buffer.sample(40)?.players[0]?.health).toBe(100);
    expect(buffer.sample(60)?.players[0]?.health).toBe(75);
  });

  it('turns aim angles the short way around', () => {
    const buffer = new SnapshotBuffer(0);
    buffer.push(snap(1, [{ id: 'a', x: 0, aim: 3.0 }]), 0);
    buffer.push(snap(2, [{ id: 'a', x: 0, aim: -3.0 }]), 100);
    const aim = buffer.sample(50)!.players[0]!.aim;
    expect(Math.abs(Math.abs(aim) - Math.PI)).toBeLessThan(0.01);
  });

  it('keeps sampling correctly after many snapshots', () => {
    const buffer = new SnapshotBuffer(0);
    for (let i = 0; i < 100; i++) buffer.push(snap(i, [{ id: 'a', x: i * 10 }]), i * 50);
    expect(buffer.sample(99 * 50 - 25)?.players[0]?.x).toBe(985);
  });
});
