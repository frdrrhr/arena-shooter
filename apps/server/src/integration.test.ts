import type { AddressInfo } from 'node:net';
import type { ServerMessage } from '@arena/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createServer } from './server.js';

interface Client {
  socket: WebSocket;
  messages: ServerMessage[];
  closed: Promise<number>;
  waitFor<T extends ServerMessage['type']>(
    type: T,
    predicate?: (m: Extract<ServerMessage, { type: T }>) => boolean,
  ): Promise<Extract<ServerMessage, { type: T }>>;
  send(message: unknown): void;
}

let server: ReturnType<typeof createServer>;
let baseUrl: string;
const clients: Client[] = [];

beforeEach(async () => {
  server = createServer({ tickRate: 50, roundResetSeconds: 0.2 });
  server.loop.start();
  await server.app.listen({ port: 0, host: '127.0.0.1' });
  baseUrl = `127.0.0.1:${(server.app.server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  for (const { socket } of clients.splice(0)) socket.terminate();
  await server.app.close();
});

async function rest(path: string, body?: unknown) {
  const res = await fetch(`http://${baseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? null : JSON.stringify(body),
  });
  return {
    status: res.status,
    body: (await res.json()) as Record<string, string> & { players?: unknown[] },
  };
}

function connect(roomCode: string, token: string): Client {
  const socket = new WebSocket(`ws://${baseUrl}/ws?room=${roomCode}&token=${token}`);
  const messages: ServerMessage[] = [];
  const listeners = new Set<() => void>();
  socket.on('message', (data) => {
    messages.push(JSON.parse(data.toString()) as ServerMessage);
    listeners.forEach((l) => l());
  });
  const client: Client = {
    socket,
    messages,
    closed: new Promise((resolve) => socket.on('close', resolve)),
    send: (message) => socket.send(JSON.stringify(message)),
    waitFor: (type, predicate = () => true) =>
      new Promise((resolve, reject) => {
        const check = () => {
          const found = messages.find((m) => m.type === type && predicate(m as never));
          if (found) {
            listeners.delete(check);
            clearTimeout(timer);
            resolve(found as never);
          }
        };
        const timer = setTimeout(() => {
          listeners.delete(check);
          reject(
            new Error(
              `timed out waiting for ${type}; got ${messages.map((m) => m.type).join(',')}`,
            ),
          );
        }, 3000);
        listeners.add(check);
        check();
      }),
  };
  clients.push(client);
  return client;
}

async function twoPlayerRoom() {
  const host = (await rest('/api/rooms', { name: 'Ada' })).body;
  const guest = (await rest(`/api/rooms/${host.roomCode}/join`, { name: 'Grace' })).body;
  const a = connect(host.roomCode!, host.token!);
  const b = connect(guest.roomCode!, guest.token!);
  await a.waitFor('lobby', (m) => m.room.players.length === 2);
  await b.waitFor('lobby', (m) => m.room.players.length === 2);
  return { a, b, host, guest };
}

describe('game over WebSocket', () => {
  it('runs a round for two players', async () => {
    const { a, b, host } = await twoPlayerRoom();
    a.send({ type: 'start', fillBots: false });

    for (const client of [a, b]) {
      const round = await client.waitFor('roundStarted');
      expect(round).toMatchObject({ arena: { width: 800 } });
      expect(round.obstacles.length).toBeGreaterThanOrEqual(2);
      expect(round.obstacles.length).toBeLessThanOrEqual(4);
      const snapshot = await client.waitFor('snapshot', (m) => m.tick >= 3);
      expect(snapshot.players).toHaveLength(2);
    }
    expect((await rest(`/api/rooms/${host.roomCode}`)).body.phase).toBe('playing');
  });

  it('supports single player against bots', async () => {
    const solo = (await rest('/api/rooms', { name: 'Ada' })).body;
    const a = connect(solo.roomCode!, solo.token!);
    await a.waitFor('lobby');
    a.send({ type: 'start', fillBots: true });
    const snapshot = await a.waitFor('snapshot', (m) => m.tick >= 5);
    expect(snapshot.players).toHaveLength(4);
  });

  it('moves a player according to their input', async () => {
    const { a, host } = await twoPlayerRoom();
    a.send({ type: 'start', fillBots: false });
    const first = await a.waitFor('snapshot');
    const me = host.playerId!;
    a.send({
      type: 'input',
      up: false,
      down: false,
      left: false,
      right: true,
      aim: 0,
      shoot: false,
    });
    const later = await a.waitFor(
      'snapshot',
      (m) => m.players.find((p) => p.id === me)!.x > first.players.find((p) => p.id === me)!.x + 5,
    );
    expect(later.tick).toBeGreaterThan(first.tick);
  });

  it('rejects connections with a bad token', async () => {
    const { body } = await rest('/api/rooms', { name: 'Ada' });
    const intruder = connect(body.roomCode!, 'not-the-token');
    expect(await intruder.closed).toBe(1008);
  });

  it('ignores malformed messages and keeps the connection', async () => {
    const { a } = await twoPlayerRoom();
    a.socket.send('not json');
    a.send({ type: 'input', up: 'yes' });
    a.send({ type: 'teleport' });
    a.send({ type: 'start', fillBots: false });
    expect(await a.waitFor('snapshot')).toBeDefined();
  });

  it('awards the round to the survivor when the opponent disconnects, then returns to the lobby', async () => {
    const { a, b, host } = await twoPlayerRoom();
    a.send({ type: 'start', fillBots: false });
    await b.waitFor('snapshot');
    a.socket.close();
    const result = await b.waitFor('snapshot', (m) => m.phase === 'finished');
    expect(result.winnerId).not.toBe(host.playerId);
    const over = await b.waitFor('roundOver');
    expect(over.winnerId).toBe(result.winnerId);
    expect(over.scores.map((s) => s.name)).toEqual(['Grace', 'Ada']);
    const lobby = await b.waitFor(
      'lobby',
      (m) => m.room.phase === 'lobby' && m.room.players.length === 1,
    );
    expect(lobby.room.players).toHaveLength(1);
  });

  it('removes the room when everyone has left', async () => {
    const { a, b, host } = await twoPlayerRoom();
    a.socket.close();
    b.socket.close();
    for (let i = 0; i < 50; i++) {
      if ((await rest(`/api/rooms/${host.roomCode}`)).status === 404) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('room was not removed');
  });
});
