import { randomUUID } from 'node:crypto';
import { DEFAULT_CONFIG } from '@arena/engine';
import { buildApp } from './app.js';
import { loadConfig, type Config } from './config.js';
import { GameLoop } from './game-loop.js';
import { RoomRegistry } from './registry.js';

/** Composition root: wires configuration, domain and transport together. */
export function createServer(overrides: Partial<Config> = {}) {
  const config: Config = { ...loadConfig({}), ...overrides };
  const registry = new RoomRegistry({
    maxRooms: config.maxRooms,
    random: Math.random,
    roomOptions: {
      maxPlayers: config.maxPlayersPerRoom,
      engineConfig: DEFAULT_CONFIG,
      tickRate: config.tickRate,
      resetTicks: Math.round(config.roundResetSeconds * config.tickRate),
      joinTimeoutMs: 30_000,
      now: Date.now,
      newId: randomUUID,
      random: Math.random,
    },
  });
  const app = buildApp({ config, registry });
  const loop = new GameLoop(() => registry.tick(), config.tickRate);
  app.addHook('onClose', async () => loop.stop());
  return { app, registry, loop, config };
}
