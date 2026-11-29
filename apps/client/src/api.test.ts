import { describe, expect, it } from 'vitest';
import { ApiClient, ApiClientError } from './api.js';

const json = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe('ApiClient', () => {
  it('creates a room and returns credentials', async () => {
    let request: { url: string; body: unknown } | undefined;
    const fetcher = (async (url: string, init: RequestInit) => {
      request = { url, body: JSON.parse(init.body as string) };
      return new Response(JSON.stringify({ roomCode: 'AB23', playerId: 'p', token: 't' }), {
        status: 201,
      });
    }) as unknown as typeof fetch;

    const session = await new ApiClient(fetcher).createRoom('Ada');
    expect(session).toEqual({ roomCode: 'AB23', playerId: 'p', token: 't' });
    expect(request).toEqual({ url: '/api/rooms', body: { name: 'Ada' } });
  });

  it('joins a room, normalising the code', async () => {
    let url = '';
    const fetcher = (async (u: string) => {
      url = u;
      return new Response(JSON.stringify({ roomCode: 'AB23', playerId: 'p', token: 't' }), {
        status: 200,
      });
    }) as unknown as typeof fetch;
    await new ApiClient(fetcher).joinRoom(' ab23 ', 'Grace');
    expect(url).toBe('/api/rooms/AB23/join');
  });

  it('surfaces the server error message', async () => {
    const client = new ApiClient(
      json(409, { error: { code: 'room_full', message: 'The room is full' } }),
    );
    await expect(client.joinRoom('AB23', 'Grace')).rejects.toThrowError(
      expect.objectContaining({ message: 'The room is full', code: 'room_full' }),
    );
    await expect(client.joinRoom('AB23', 'Grace')).rejects.toBeInstanceOf(ApiClientError);
  });

  it('reports an unreachable server', async () => {
    const down = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    await expect(new ApiClient(down).createRoom('Ada')).rejects.toThrowError(/reach the server/);
  });
});
