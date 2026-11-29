import { ClientMessageSchema, RoomCodeSchema, type ServerMessage } from '@arena/shared';
import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { RateLimiter } from './rate-limiter.js';
import type { RoomRegistry } from './registry.js';
import { RoomError, type Connection } from './room.js';

const POLICY_VIOLATION = 1008;

function toConnection(socket: WebSocket): Connection {
  return {
    send(message: ServerMessage) {
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
    },
  };
}

interface SocketDeps {
  registry: RoomRegistry;
  maxMessagesPerSecond: number;
}

/** GET /ws?room=<code>&token=<token>; the message contract is documented in asyncapi.json. */
export function registerGameSocket(
  app: FastifyInstance,
  { registry, maxMessagesPerSecond }: SocketDeps,
): void {
  app.get('/ws', { websocket: true }, (socket, request) => {
    const { room: code, token } = request.query as { room?: string; token?: string };
    const auth =
      RoomCodeSchema.safeParse(code).success && token
        ? registry.authenticate(code!, token)
        : undefined;
    if (!auth) return socket.close(POLICY_VIOLATION, 'unauthorized');

    const { room, playerId } = auth;
    try {
      room.attach(playerId, toConnection(socket));
    } catch (error) {
      if (error instanceof RoomError) return socket.close(POLICY_VIOLATION, error.code);
      throw error;
    }

    const limiter = new RateLimiter(maxMessagesPerSecond);
    socket.on('message', (data: Buffer) => {
      if (!limiter.allow()) return;
      let json: unknown;
      try {
        json = JSON.parse(data.toString());
      } catch {
        return;
      }
      const message = ClientMessageSchema.safeParse(json);
      if (message.success) room.handle(playerId, message.data);
    });
    socket.on('close', () => room.detach(playerId));
  });
}
