import { DEFAULT_CONFIG } from '@arena/engine';
import { RoomCodeSchema } from '@arena/shared';
import { describe, expect, it } from 'vitest';
import { RoomRegistry } from './registry.js';
import type { Connection } from './room.js';

const silent: Connection = { send: () => undefined };

function makeRegistry(overrides: { maxRooms?: number; random?: () => number } = {}) {
  let id = 0;
  return new RoomRegistry({
    maxRooms: overrides.maxRooms ?? 10,
    random: overrides.random ?? Math.random,
    roomOptions: {
      maxPlayers: 4,
      engineConfig: DEFAULT_CONFIG,
      tickRate: 20,
      resetTicks: 2,
      joinTimeoutMs: 30_000,
      now: () => 0,
      newId: () => `id-${++id}`,
      random: () => 0,
    },
  });
}

describe('RoomRegistry', () => {
  it('creates a room with a valid code and makes the creator its host', () => {
    const registry = makeRegistry();
    const { roomCode, playerId } = registry.createRoom('Ada');
    expect(RoomCodeSchema.safeParse(roomCode).success).toBe(true);
    expect(registry.get(roomCode)?.info().hostId).toBe(playerId);
  });

  it('never hands out a code that is already taken', () => {
    const values = [
      0, 0, 0, 0, /* second room first tries the same code: */ 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5,
    ];
    let i = 0;
    const registry = makeRegistry({ random: () => values[i++ % values.length]! });
    const first = registry.createRoom('A').roomCode;
    const second = registry.createRoom('B').roomCode;
    expect(second).not.toBe(first);
  });

  it('limits the number of rooms', () => {
    const registry = makeRegistry({ maxRooms: 1 });
    registry.createRoom('A');
    expect(() => registry.createRoom('B')).toThrowError(
      expect.objectContaining({ code: 'too_many_rooms' }),
    );
  });

  it('joins an existing room', () => {
    const registry = makeRegistry();
    const { roomCode } = registry.createRoom('Ada');
    const joined = registry.joinRoom(roomCode, 'Grace');
    expect(joined.roomCode).toBe(roomCode);
    expect(registry.get(roomCode)?.info().players).toHaveLength(2);
  });

  it('fails to join a room that does not exist', () => {
    expect(() => makeRegistry().joinRoom('ZZZZ', 'Grace')).toThrowError(
      expect.objectContaining({ code: 'room_not_found' }),
    );
  });

  it('authenticates a token only for its own room', () => {
    const registry = makeRegistry();
    const a = registry.createRoom('Ada');
    const b = registry.createRoom('Bob');
    expect(registry.authenticate(a.roomCode, a.token)).toMatchObject({ playerId: a.playerId });
    expect(registry.authenticate(b.roomCode, a.token)).toBeUndefined();
    expect(registry.authenticate('ZZZZ', a.token)).toBeUndefined();
  });

  it('deletes rooms once everyone has left', () => {
    const registry = makeRegistry();
    const { roomCode, playerId } = registry.createRoom('Ada');
    const room = registry.get(roomCode)!;
    room.attach(playerId, silent);
    room.detach(playerId);
    registry.tick();
    expect(registry.get(roomCode)).toBeUndefined();
    expect(registry.size).toBe(0);
  });
});
