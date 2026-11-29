import { z } from 'zod';

export const PLAYER_NAME_MAX_LENGTH = 16;

// Unambiguous characters only: no 0/O or 1/I.
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

export const PlayerNameSchema = z.string().trim().min(1).max(PLAYER_NAME_MAX_LENGTH);
export const RoomCodeSchema = z
  .string()
  .regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`));

export const RoomPhaseSchema = z.enum(['lobby', 'playing']);

export const RoomInfoSchema = z.object({
  code: RoomCodeSchema,
  phase: RoomPhaseSchema,
  hostId: z.string(),
  maxPlayers: z.number().int().positive(),
  players: z.array(z.object({ id: z.string(), name: z.string(), isBot: z.boolean() })),
});

// ---- REST ----

export const CreateRoomRequestSchema = z.strictObject({ name: PlayerNameSchema });
export const JoinRoomRequestSchema = z.strictObject({ name: PlayerNameSchema });

export const JoinRoomResponseSchema = z.object({
  roomCode: RoomCodeSchema,
  playerId: z.string(),
  token: z.string(),
});

export const HealthResponseSchema = z.object({ status: z.literal('ok') });

export const ErrorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

// ---- WebSocket: client -> server ----

export const InputMessageSchema = z.object({
  type: z.literal('input'),
  up: z.boolean(),
  down: z.boolean(),
  left: z.boolean(),
  right: z.boolean(),
  aim: z.number().finite(),
  shoot: z.boolean(),
});

export const StartMessageSchema = z.object({
  type: z.literal('start'),
  fillBots: z.boolean(),
});

export const ClientMessageSchema = z.discriminatedUnion('type', [
  InputMessageSchema,
  StartMessageSchema,
]);

// ---- WebSocket: server -> client ----

export const LobbyMessageSchema = z.object({
  type: z.literal('lobby'),
  you: z.string(),
  room: RoomInfoSchema,
});

export const ObstacleSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const RoundStartedMessageSchema = z.object({
  type: z.literal('roundStarted'),
  arena: z.object({ width: z.number(), height: z.number() }),
  playerRadius: z.number(),
  bulletRadius: z.number(),
  maxHealth: z.number(),
  /** Axis-aligned rectangles (x, y = top-left corner); fixed for the whole round. */
  obstacles: z.array(ObstacleSchema),
});

export const SnapshotMessageSchema = z.object({
  type: z.literal('snapshot'),
  tick: z.number().int().nonnegative(),
  phase: z.enum(['playing', 'finished']),
  winnerId: z.string().nullable(),
  players: z.array(
    z.object({
      id: z.string(),
      x: z.number(),
      y: z.number(),
      aim: z.number(),
      health: z.number(),
      alive: z.boolean(),
    }),
  ),
  bullets: z.array(z.object({ id: z.number().int(), x: z.number(), y: z.number() })),
});

export const ErrorMessageSchema = z.object({
  type: z.literal('error'),
  code: z.string(),
  message: z.string(),
});

/** Sent once when a round ends. `scores` is ordered: the winner first, then the rest by performance. */
export const RoundOverMessageSchema = z.object({
  type: z.literal('roundOver'),
  winnerId: z.string().nullable(),
  scores: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      shotsFired: z.number().int().nonnegative(),
      shotsHit: z.number().int().nonnegative(),
    }),
  ),
});

export const ServerMessageSchema = z.discriminatedUnion('type', [
  LobbyMessageSchema,
  RoundStartedMessageSchema,
  SnapshotMessageSchema,
  RoundOverMessageSchema,
  ErrorMessageSchema,
]);

export type RoomInfo = z.infer<typeof RoomInfoSchema>;
export type JoinRoomResponse = z.infer<typeof JoinRoomResponseSchema>;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type InputMessage = z.infer<typeof InputMessageSchema>;
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
export type SnapshotMessage = z.infer<typeof SnapshotMessageSchema>;
export type RoundStartedMessage = z.infer<typeof RoundStartedMessageSchema>;
export type RoundOverMessage = z.infer<typeof RoundOverMessageSchema>;
