import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('provides defaults for an empty environment', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      host: '0.0.0.0',
      tickRate: 20,
      maxRooms: 100,
      maxPlayersPerRoom: 4,
      maxMessagesPerSecond: 120,
      roundResetSeconds: 3,
      clientDist: undefined,
    });
  });

  it('reads overrides from the environment', () => {
    const config = loadConfig({
      PORT: '8080',
      TICK_RATE: '30',
      MAX_ROOMS: '5',
      MAX_PLAYERS_PER_ROOM: '2',
      CLIENT_DIST: '/srv/client',
    });
    expect(config).toMatchObject({
      port: 8080,
      tickRate: 30,
      maxRooms: 5,
      maxPlayersPerRoom: 2,
      clientDist: '/srv/client',
    });
  });

  it.each([
    { PORT: 'abc' },
    { PORT: '70000' },
    { TICK_RATE: '0' },
    { MAX_PLAYERS_PER_ROOM: '1' },
    { MAX_ROOMS: '-3' },
  ])('fails fast on invalid value %j', (env) => {
    expect(() => loadConfig(env)).toThrow(/Invalid configuration/);
  });
});
