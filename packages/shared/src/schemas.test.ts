import { describe, expect, it } from 'vitest';
import {
  ClientMessageSchema,
  CreateRoomRequestSchema,
  RoomCodeSchema,
  ServerMessageSchema,
} from './schemas.js';

describe('CreateRoomRequestSchema', () => {
  it('trims the player name', () => {
    expect(CreateRoomRequestSchema.parse({ name: '  Ada ' })).toEqual({ name: 'Ada' });
  });

  it.each(['', '   ', 'x'.repeat(17)])('rejects invalid name %j', (name) => {
    expect(CreateRoomRequestSchema.safeParse({ name }).success).toBe(false);
  });

  it('accepts a name of exactly 16 characters', () => {
    expect(CreateRoomRequestSchema.safeParse({ name: 'x'.repeat(16) }).success).toBe(true);
  });
});

describe('RoomCodeSchema', () => {
  it('accepts 4 unambiguous uppercase characters', () => {
    expect(RoomCodeSchema.safeParse('AB23').success).toBe(true);
  });

  it.each(['ab23', 'ABC', 'ABCDE', 'AB0O', 'AB1I'])('rejects %j', (code) => {
    expect(RoomCodeSchema.safeParse(code).success).toBe(false);
  });
});

describe('ClientMessageSchema', () => {
  const input = {
    type: 'input',
    up: true,
    down: false,
    left: false,
    right: false,
    aim: 1.5,
    shoot: false,
  };

  it('accepts a valid input message', () => {
    expect(ClientMessageSchema.safeParse(input).success).toBe(true);
  });

  it('accepts a start message', () => {
    expect(ClientMessageSchema.safeParse({ type: 'start', fillBots: true }).success).toBe(true);
  });

  it('rejects non-finite aim', () => {
    expect(ClientMessageSchema.safeParse({ ...input, aim: Infinity }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...input, aim: 'x' }).success).toBe(false);
  });

  it('rejects unknown message types and non-objects', () => {
    expect(ClientMessageSchema.safeParse({ type: 'teleport' }).success).toBe(false);
    expect(ClientMessageSchema.safeParse(null).success).toBe(false);
  });
});

describe('ServerMessageSchema', () => {
  it('accepts a snapshot', () => {
    const snapshot = {
      type: 'snapshot',
      tick: 3,
      phase: 'playing',
      winnerId: null,
      players: [{ id: 'p1', x: 1, y: 2, aim: 0, health: 100, alive: true }],
      bullets: [{ id: 1, x: 5, y: 6 }],
    };
    expect(ServerMessageSchema.parse(snapshot)).toEqual(snapshot);
  });

  it('accepts a roundStarted message with obstacles', () => {
    const roundStarted = {
      type: 'roundStarted',
      arena: { width: 800, height: 600 },
      playerRadius: 16,
      bulletRadius: 4,
      maxHealth: 100,
      obstacles: [{ x: 100, y: 120, width: 60, height: 80 }],
    };
    expect(ServerMessageSchema.parse(roundStarted)).toEqual(roundStarted);
    expect(ServerMessageSchema.safeParse({ ...roundStarted, obstacles: undefined }).success).toBe(
      false,
    );
    expect(
      ServerMessageSchema.safeParse({ ...roundStarted, obstacles: [{ x: 1, y: 1 }] }).success,
    ).toBe(false);
  });

  it('accepts a roundOver scoreboard', () => {
    const roundOver = {
      type: 'roundOver',
      winnerId: 'p1',
      scores: [
        { id: 'p1', name: 'Ada', shotsFired: 10, shotsHit: 4 },
        { id: 'bot-1', name: 'Sir Shootsalot', shotsFired: 3, shotsHit: 0 },
      ],
    };
    expect(ServerMessageSchema.parse(roundOver)).toEqual(roundOver);
    expect(ServerMessageSchema.safeParse({ ...roundOver, winnerId: null }).success).toBe(true);
    expect(
      ServerMessageSchema.safeParse({ ...roundOver, scores: [{ id: 'p1', name: 'Ada' }] }).success,
    ).toBe(false);
  });

  it('accepts a lobby message', () => {
    const lobby = {
      type: 'lobby',
      you: 'p1',
      room: {
        code: 'AB23',
        phase: 'lobby',
        hostId: 'p1',
        maxPlayers: 4,
        players: [{ id: 'p1', name: 'Ada', isBot: false }],
      },
    };
    expect(ServerMessageSchema.safeParse(lobby).success).toBe(true);
  });
});
