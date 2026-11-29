import { DEFAULT_CONFIG, seededRandom } from '@arena/engine';
import { ServerMessageSchema, type ServerMessage } from '@arena/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { Room, RoomError, type Connection, type RoomOptions } from './room.js';
import { BOT_NAMES } from './bot-names.js';

class FakeConnection implements Connection {
  messages: ServerMessage[] = [];
  send(message: ServerMessage): void {
    this.messages.push(ServerMessageSchema.parse(message)); // every outgoing message honours the contract
  }
  ofType<T extends ServerMessage['type']>(type: T) {
    return this.messages.filter((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
  }
  last<T extends ServerMessage['type']>(type: T) {
    return this.ofType(type).at(-1);
  }
}

let clock: number;
let idCounter: number;

function makeRoom(overrides: Partial<RoomOptions> = {}): Room {
  return new Room({
    code: 'AB23',
    maxPlayers: 4,
    engineConfig: DEFAULT_CONFIG,
    tickRate: 20,
    resetTicks: 2,
    joinTimeoutMs: 30_000,
    now: () => clock,
    newId: () => `id-${++idCounter}`,
    random: seededRandom(42),
    ...overrides,
  });
}

function joinAndAttach(room: Room, name: string) {
  const { playerId, token } = room.join(name);
  const conn = new FakeConnection();
  room.attach(playerId, conn);
  return { playerId, token, conn };
}

const idle = {
  type: 'input',
  up: false,
  down: false,
  left: false,
  right: false,
  aim: 0,
  shoot: false,
} as const;

beforeEach(() => {
  clock = 0;
  idCounter = 0;
});

describe('Room lobby', () => {
  it('makes the first player the host', () => {
    const room = makeRoom();
    const ada = room.join('Ada');
    room.join('Grace');
    expect(room.info()).toMatchObject({
      code: 'AB23',
      phase: 'lobby',
      hostId: ada.playerId,
      maxPlayers: 4,
      players: [
        { id: ada.playerId, name: 'Ada', isBot: false },
        { name: 'Grace', isBot: false },
      ],
    });
  });

  it('never exposes tokens in room info', () => {
    const room = makeRoom();
    const { token } = room.join('Ada');
    expect(JSON.stringify(room.info())).not.toContain(token);
  });

  it('authenticates players by token', () => {
    const room = makeRoom();
    const { playerId, token } = room.join('Ada');
    expect(room.authenticate(token)).toBe(playerId);
    expect(room.authenticate('nope')).toBeUndefined();
  });

  it('rejects joins when the room is full', () => {
    const room = makeRoom({ maxPlayers: 2 });
    room.join('A');
    room.join('B');
    expect(() => room.join('C')).toThrowError(expect.objectContaining({ code: 'room_full' }));
  });

  it('sends each connected player the lobby with their own id', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    expect(ada.conn.last('lobby')).toMatchObject({ you: ada.playerId });
    expect(grace.conn.last('lobby')).toMatchObject({ you: grace.playerId });
    expect(ada.conn.last('lobby')?.room.players).toHaveLength(2);
  });

  it('removes a leaving player and promotes the next one to host', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    room.detach(ada.playerId);
    expect(room.info().hostId).toBe(grace.playerId);
    expect(room.info().players).toHaveLength(1);
    expect(grace.conn.last('lobby')?.room.hostId).toBe(grace.playerId);
  });

  it('becomes empty when the last player leaves', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    expect(room.isEmpty()).toBe(false);
    room.detach(ada.playerId);
    expect(room.isEmpty()).toBe(true);
  });

  it('drops players who never connect within the join timeout', () => {
    const room = makeRoom({ joinTimeoutMs: 1000 });
    joinAndAttach(room, 'Ada');
    room.join('Ghost');
    clock = 1001;
    room.tick();
    expect(room.info().players.map((p) => p.name)).toEqual(['Ada']);
  });
});

describe('Room start', () => {
  it('only lets the host start', () => {
    const room = makeRoom();
    joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    room.handle(grace.playerId, { type: 'start', fillBots: false });
    expect(grace.conn.last('error')).toMatchObject({ code: 'not_host' });
    expect(room.phase).toBe('lobby');
  });

  it('needs at least two players unless bots fill in', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    expect(ada.conn.last('error')).toMatchObject({ code: 'not_enough_players' });
    expect(room.phase).toBe('lobby');
  });

  it('fills free slots with bots when asked', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    room.handle(ada.playerId, { type: 'start', fillBots: true });
    expect(room.phase).toBe('playing');
    expect(room.info().players.filter((p) => p.isBot)).toHaveLength(3);
  });

  it('announces the round and sends a first snapshot to every player', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    for (const { conn } of [ada, grace]) {
      expect(conn.last('roundStarted')).toMatchObject({ arena: { width: 800, height: 600 } });
      expect(conn.last('snapshot')).toMatchObject({ phase: 'playing', tick: 0 });
    }
  });

  it('puts 2 to 4 obstacles in the arena, and every player sees the same ones', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    const { obstacles } = ada.conn.last('roundStarted')!;
    expect(obstacles.length).toBeGreaterThanOrEqual(2);
    expect(obstacles.length).toBeLessThanOrEqual(4);
    expect(grace.conn.last('roundStarted')!.obstacles).toEqual(obstacles);
  });

  it('refuses to start twice and refuses late joiners', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    joinAndAttach(room, 'Grace');
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    expect(ada.conn.last('error')).toMatchObject({ code: 'invalid_state' });
    expect(() => room.join('Late')).toThrowError(
      expect.objectContaining({ code: 'room_in_progress' }),
    );
  });
});

describe('Room play', () => {
  function startedDuel() {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    const grace = joinAndAttach(room, 'Grace');
    room.handle(ada.playerId, { type: 'start', fillBots: false });
    return { room, ada, grace };
  }

  it('applies player input and broadcasts a snapshot every tick', () => {
    const { room, ada, grace } = startedDuel();
    const before = ada.conn.last('snapshot')!.players.find((p) => p.id === ada.playerId)!;
    room.handle(ada.playerId, { ...idle, left: true });
    room.tick();
    for (const { conn } of [ada, grace]) {
      const after = conn.last('snapshot')!;
      expect(after.tick).toBe(1);
      const moved = after.players.find((p) => p.id === ada.playerId)!;
      expect(moved.x).toBeLessThan(before.x);
    }
  });

  it('ignores input outside a round and from unknown players', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    expect(() => room.handle(ada.playerId, idle)).not.toThrow();
    expect(() => room.handle('ghost', idle)).not.toThrow();
  });

  it('eliminates a player who disconnects mid-round, handing the win to the survivor', () => {
    const { room, ada, grace } = startedDuel();
    room.detach(grace.playerId);
    room.tick();
    expect(ada.conn.last('snapshot')).toMatchObject({ phase: 'finished', winnerId: ada.playerId });
  });

  it('moves the host role when the host disconnects mid-round', () => {
    const { room, ada, grace } = startedDuel();
    room.detach(ada.playerId);
    expect(room.info().hostId).toBe(grace.playerId);
  });

  it('gives bots unique funny names', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    room.handle(ada.playerId, { type: 'start', fillBots: true });
    const botNames = room
      .info()
      .players.filter((p) => p.isBot)
      .map((p) => p.name);
    expect(botNames).toHaveLength(3);
    expect(new Set(botNames).size).toBe(3);
    for (const name of botNames) expect(BOT_NAMES).toContain(name);
  });

  it('lets bots play', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    room.handle(ada.playerId, { type: 'start', fillBots: true });
    const first = ada.conn.last('snapshot')!;
    for (let i = 0; i < 20; i++) room.tick();
    const later = ada.conn.last('snapshot')!;
    const bot = (s: typeof first) => s.players.find((p) => p.id !== ada.playerId)!;
    expect(bot(later).x !== bot(first).x || bot(later).y !== bot(first).y).toBe(true);
    expect(later.bullets.length).toBeGreaterThan(0);
  });

  it('broadcasts the scoreboard once when the round ends, winner first', () => {
    const { room, ada, grace } = startedDuel();
    room.tick();
    expect(ada.conn.ofType('roundOver')).toHaveLength(0);
    room.detach(grace.playerId);
    room.tick(); // round finishes
    room.tick(); // reset countdown must not repeat the scoreboard
    const [over] = ada.conn.ofType('roundOver');
    expect(ada.conn.ofType('roundOver')).toHaveLength(1);
    expect(over).toEqual({
      type: 'roundOver',
      winnerId: ada.playerId,
      scores: [
        { id: ada.playerId, name: 'Ada', shotsFired: 0, shotsHit: 0 },
        { id: grace.playerId, name: 'Grace', shotsFired: 0, shotsHit: 0 },
      ],
    });
  });

  it('includes shots fired in the scoreboard', () => {
    const { room, ada, grace } = startedDuel();
    room.handle(ada.playerId, { ...idle, shoot: true });
    room.tick();
    room.detach(grace.playerId);
    room.tick();
    const scores = ada.conn.last('roundOver')!.scores;
    expect(scores.find((s) => s.id === ada.playerId)).toMatchObject({ shotsFired: 1, shotsHit: 0 });
  });

  it('returns to the lobby after a finished round, removing bots and departed players', () => {
    const { room, ada, grace } = startedDuel();
    room.detach(grace.playerId);
    room.tick(); // round finishes
    expect(room.phase).toBe('playing');
    room.tick();
    room.tick(); // reset countdown (2 ticks) elapses
    expect(room.phase).toBe('lobby');
    expect(room.info().players.map((p) => p.id)).toEqual([ada.playerId]);
    expect(ada.conn.last('lobby')?.room.phase).toBe('lobby');
  });

  it('draws a new obstacle layout for every round', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    joinAndAttach(room, 'Grace');
    const layouts: unknown[] = [];
    for (let round = 0; round < 2; round++) {
      room.handle(ada.playerId, { type: 'start', fillBots: false });
      layouts.push(ada.conn.last('roundStarted')!.obstacles);
      const [grace] = [...room.info().players].filter((p) => p.id !== ada.playerId);
      room.detach(grace!.id);
      for (let i = 0; i < 3; i++) room.tick(); // finish the round and reset to the lobby
      expect(room.phase).toBe('lobby');
      const regrace = joinAndAttach(room, 'Grace');
      expect(regrace.conn.last('lobby')).toBeDefined();
    }
    expect(layouts[0]).not.toEqual(layouts[1]);
  });

  it('is empty once the only human leaves during a round', () => {
    const room = makeRoom();
    const ada = joinAndAttach(room, 'Ada');
    room.handle(ada.playerId, { type: 'start', fillBots: true });
    room.detach(ada.playerId);
    expect(room.isEmpty()).toBe(true);
  });
});

describe('RoomError', () => {
  it('carries a machine readable code', () => {
    expect(new RoomError('room_full', 'x').code).toBe('room_full');
  });
});
