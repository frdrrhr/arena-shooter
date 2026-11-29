import {
  botInput,
  createGame,
  NO_INPUT,
  ranking,
  step,
  type EngineConfig,
  type GameState,
  type Input,
} from '@arena/engine';
import type { ClientMessage, RoomInfo, ServerMessage } from '@arena/shared';
import { pickBotName } from './bot-names.js';
import { toSnapshot } from './snapshot.js';

export type RoomErrorCode =
  'room_full' | 'room_in_progress' | 'room_not_found' | 'too_many_rooms' | 'already_connected';

export class RoomError extends Error {
  constructor(
    readonly code: RoomErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** Port through which a room talks to a player; the transport (WebSocket) is not the room's concern. */
export interface Connection {
  send(message: ServerMessage): void;
}

export interface RoomOptions {
  code: string;
  maxPlayers: number;
  engineConfig: EngineConfig;
  tickRate: number;
  /** Ticks to show the result of a finished round before returning to the lobby. */
  resetTicks: number;
  /** How long a joined player may take to open their WebSocket. */
  joinTimeoutMs: number;
  now: () => number;
  newId: () => string;
  /** Random number in [0, 1); injected so tests are deterministic. */
  random: () => number;
}

interface Member {
  id: string;
  name: string;
  token: string;
  isBot: boolean;
  joinedAt: number;
  connection: Connection | undefined;
  /** Left during a round; kept until the round is over so snapshots stay consistent. */
  left: boolean;
  input: Input;
}

export class Room {
  private readonly members = new Map<string, Member>();
  private hostId = '';
  private state: GameState | undefined;
  private resetCountdown = 0;
  private botCount = 0;

  constructor(private readonly options: RoomOptions) {}

  get phase(): 'lobby' | 'playing' {
    return this.state ? 'playing' : 'lobby';
  }

  info(): RoomInfo {
    return {
      code: this.options.code,
      phase: this.phase,
      hostId: this.hostId,
      maxPlayers: this.options.maxPlayers,
      players: [...this.members.values()].map(({ id, name, isBot }) => ({ id, name, isBot })),
    };
  }

  isEmpty(): boolean {
    return this.activeHumans().length === 0;
  }

  join(name: string): { playerId: string; token: string } {
    if (this.phase === 'playing')
      throw new RoomError('room_in_progress', 'The round has already started');
    if (this.members.size >= this.options.maxPlayers)
      throw new RoomError('room_full', 'The room is full');
    const member = this.addMember(name, false);
    if (!this.hostId) this.hostId = member.id;
    return { playerId: member.id, token: member.token };
  }

  authenticate(token: string): string | undefined {
    for (const member of this.members.values()) {
      if (!member.isBot && !member.left && member.token === token) return member.id;
    }
    return undefined;
  }

  attach(playerId: string, connection: Connection): void {
    const member = this.members.get(playerId);
    if (!member || member.left) return;
    if (member.connection) throw new RoomError('already_connected', 'Player is already connected');
    member.connection = connection;
    if (this.state) {
      connection.send(this.roundStarted(this.state));
      connection.send(toSnapshot(this.state));
    } else {
      this.broadcastLobby();
    }
  }

  detach(playerId: string): void {
    const member = this.members.get(playerId);
    if (member?.connection) this.leave(member);
  }

  handle(playerId: string, message: ClientMessage): void {
    const member = this.members.get(playerId);
    if (!member || member.left) return;

    if (message.type === 'input') {
      if (this.state) {
        const { up, down, left, right, aim, shoot } = message;
        member.input = { up, down, left, right, aim, shoot };
      }
      return;
    }

    if (playerId !== this.hostId)
      return this.fail(member, 'not_host', 'Only the host can start the round');
    if (this.state) return this.fail(member, 'invalid_state', 'The round has already started');
    if (message.fillBots) this.fillWithBots();
    if (this.members.size < 2)
      return this.fail(member, 'not_enough_players', 'At least two players are needed');
    this.startRound();
  }

  tick(): void {
    this.dropPlayersWhoNeverConnected();
    if (!this.state) return;

    if (this.state.phase === 'finished') {
      if (--this.resetCountdown <= 0) this.returnToLobby();
      return;
    }

    const inputs: Record<string, Input> = {};
    for (const member of this.members.values()) {
      if (member.left) continue;
      inputs[member.id] = member.isBot
        ? botInput(this.state, member.id, this.options.engineConfig)
        : member.input;
    }
    this.state = step(this.state, inputs, 1 / this.options.tickRate, this.options.engineConfig);
    this.broadcast(toSnapshot(this.state));
    if (this.state.phase === 'finished') {
      this.resetCountdown = this.options.resetTicks;
      this.broadcast(this.roundOver(this.state));
    }
  }

  private activeHumans(): Member[] {
    return [...this.members.values()].filter((m) => !m.isBot && !m.left);
  }

  private addMember(name: string, isBot: boolean): Member {
    const member: Member = {
      id: isBot ? `bot-${++this.botCount}` : this.options.newId(),
      name,
      token: isBot ? '' : this.options.newId(),
      isBot,
      joinedAt: this.options.now(),
      connection: undefined,
      left: false,
      input: NO_INPUT,
    };
    this.members.set(member.id, member);
    return member;
  }

  private fillWithBots(): void {
    while (this.members.size < this.options.maxPlayers) {
      const taken = new Set([...this.members.values()].map((m) => m.name));
      this.addMember(pickBotName(taken, this.options.random), true);
    }
  }

  private startRound(): void {
    this.state = createGame(
      [...this.members.keys()],
      this.options.engineConfig,
      this.options.random,
    );
    this.broadcast(this.roundStarted(this.state));
    this.broadcast(toSnapshot(this.state));
  }

  private leave(member: Member): void {
    member.connection = undefined;
    if (this.state) {
      member.left = true;
      this.state = {
        ...this.state,
        players: this.state.players.map((p) =>
          p.id === member.id ? { ...p, alive: false, health: 0 } : p,
        ),
      };
    } else {
      this.members.delete(member.id);
    }
    if (this.hostId === member.id) this.hostId = this.activeHumans()[0]?.id ?? '';
    if (!this.state) this.broadcastLobby();
  }

  private returnToLobby(): void {
    for (const member of [...this.members.values()]) {
      if (member.isBot || member.left) this.members.delete(member.id);
    }
    this.state = undefined;
    this.broadcastLobby();
  }

  private dropPlayersWhoNeverConnected(): void {
    const now = this.options.now();
    for (const member of this.activeHumans()) {
      if (!member.connection && now - member.joinedAt > this.options.joinTimeoutMs)
        this.leave(member);
    }
  }

  private roundStarted(state: GameState): ServerMessage {
    const c = this.options.engineConfig;
    return {
      type: 'roundStarted',
      arena: { width: c.arenaWidth, height: c.arenaHeight },
      playerRadius: c.playerRadius,
      bulletRadius: c.bulletRadius,
      maxHealth: c.maxHealth,
      obstacles: state.obstacles,
    };
  }

  private roundOver(state: GameState): ServerMessage {
    return {
      type: 'roundOver',
      winnerId: state.winnerId,
      scores: ranking(state).map((score) => ({
        ...score,
        name: this.members.get(score.id)?.name ?? '',
      })),
    };
  }

  private fail(member: Member, code: string, message: string): void {
    member.connection?.send({ type: 'error', code, message });
  }

  private broadcast(message: ServerMessage): void {
    for (const member of this.members.values()) member.connection?.send(message);
  }

  private broadcastLobby(): void {
    const room = this.info();
    for (const member of this.members.values())
      member.connection?.send({ type: 'lobby', you: member.id, room });
  }
}
