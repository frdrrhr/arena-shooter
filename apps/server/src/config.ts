import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).default('0.0.0.0'),
  TICK_RATE: z.coerce.number().int().min(1).max(120).default(20),
  MAX_ROOMS: z.coerce.number().int().min(1).default(100),
  MAX_PLAYERS_PER_ROOM: z.coerce.number().int().min(2).max(8).default(4),
  MAX_MESSAGES_PER_SECOND: z.coerce.number().int().min(1).default(120),
  ROUND_RESET_SECONDS: z.coerce.number().min(0).default(3),
  CLIENT_DIST: z.string().min(1).optional(),
});

export interface Config {
  port: number;
  host: string;
  tickRate: number;
  maxRooms: number;
  maxPlayersPerRoom: number;
  maxMessagesPerSecond: number;
  roundResetSeconds: number;
  clientDist: string | undefined;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid configuration: ${z.prettifyError(parsed.error)}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    host: e.HOST,
    tickRate: e.TICK_RATE,
    maxRooms: e.MAX_ROOMS,
    maxPlayersPerRoom: e.MAX_PLAYERS_PER_ROOM,
    maxMessagesPerSecond: e.MAX_MESSAGES_PER_SECOND,
    roundResetSeconds: e.ROUND_RESET_SECONDS,
    clientDist: e.CLIENT_DIST,
  };
}
