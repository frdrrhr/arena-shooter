import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import {
  CreateRoomRequestSchema,
  JoinRoomRequestSchema,
  RoomCodeSchema,
  type JoinRoomResponse,
  type RoomInfo,
} from '@arena/shared';
import Fastify, { type FastifyInstance } from 'fastify';
import type { z } from 'zod';
import type { Config } from './config.js';
import type { RoomRegistry } from './registry.js';
import { RoomError, type RoomErrorCode } from './room.js';
import { registerGameSocket } from './ws.js';

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const STATUS_BY_ROOM_ERROR: Record<RoomErrorCode, number> = {
  room_not_found: 404,
  room_full: 409,
  room_in_progress: 409,
  already_connected: 409,
  too_many_rooms: 503,
};

function parse<S extends z.ZodType>(schema: S, value: unknown, code: string): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiError(400, code, 'Invalid request');
  return result.data;
}

export interface AppDeps {
  config: Config;
  registry: RoomRegistry;
}

export function buildApp({ config, registry }: AppDeps): FastifyInstance {
  const app = Fastify();

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ApiError) {
      return reply
        .status(error.status)
        .send({ error: { code: error.code, message: error.message } });
    }
    if (error instanceof RoomError) {
      return reply
        .status(STATUS_BY_ROOM_ERROR[error.code])
        .send({ error: { code: error.code, message: error.message } });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply
        .status(status)
        .send({ error: { code: 'invalid_request', message: 'Invalid request' } });
    }
    app.log.error(error);
    return reply.status(500).send({ error: { code: 'internal_error', message: 'Internal error' } });
  });

  app.get('/health', async () => ({ status: 'ok' as const }));

  app.post('/api/rooms', async (request, reply): Promise<JoinRoomResponse> => {
    const { name } = parse(CreateRoomRequestSchema, request.body, 'invalid_request');
    reply.status(201);
    return registry.createRoom(name);
  });

  app.get<{ Params: { code: string } }>('/api/rooms/:code', async (request): Promise<RoomInfo> => {
    const code = parse(RoomCodeSchema, request.params.code, 'invalid_room_code');
    const room = registry.get(code);
    if (!room) throw new RoomError('room_not_found', 'Room not found');
    return room.info();
  });

  app.post<{ Params: { code: string } }>('/api/rooms/:code/join', async (request) => {
    const code = parse(RoomCodeSchema, request.params.code, 'invalid_room_code');
    const { name } = parse(JoinRoomRequestSchema, request.body, 'invalid_request');
    return registry.joinRoom(code, name);
  });

  app.register(fastifyWebsocket, { options: { maxPayload: 4096 } });
  app.register(async (scope) =>
    registerGameSocket(scope, { registry, maxMessagesPerSecond: config.maxMessagesPerSecond }),
  );

  if (config.clientDist) {
    app.register(fastifyStatic, { root: config.clientDist });
  }

  return app;
}
