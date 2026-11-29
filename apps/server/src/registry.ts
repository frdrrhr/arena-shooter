import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, type JoinRoomResponse } from '@arena/shared';
import { Room, RoomError, type RoomOptions } from './room.js';

export interface RegistryOptions {
  maxRooms: number;
  roomOptions: Omit<RoomOptions, 'code'>;
  random: () => number;
}

export class RoomRegistry {
  private readonly rooms = new Map<string, Room>();

  constructor(private readonly options: RegistryOptions) {}

  get size(): number {
    return this.rooms.size;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  createRoom(name: string): JoinRoomResponse {
    if (this.rooms.size >= this.options.maxRooms) {
      throw new RoomError('too_many_rooms', 'The server has reached its room limit');
    }
    const code = this.newCode();
    const room = new Room({ ...this.options.roomOptions, code });
    this.rooms.set(code, room);
    return { roomCode: code, ...room.join(name) };
  }

  joinRoom(code: string, name: string): JoinRoomResponse {
    const room = this.rooms.get(code);
    if (!room) throw new RoomError('room_not_found', 'Room not found');
    return { roomCode: code, ...room.join(name) };
  }

  authenticate(code: string, token: string): { room: Room; playerId: string } | undefined {
    const room = this.rooms.get(code);
    const playerId = room?.authenticate(token);
    return room && playerId ? { room, playerId } : undefined;
  }

  /** Advances every room by one tick and discards the ones nobody is in. */
  tick(): void {
    for (const [code, room] of this.rooms) {
      room.tick();
      if (room.isEmpty()) this.rooms.delete(code);
    }
  }

  private newCode(): string {
    let code: string;
    do {
      code = Array.from(
        { length: ROOM_CODE_LENGTH },
        () => ROOM_CODE_ALPHABET[Math.floor(this.options.random() * ROOM_CODE_ALPHABET.length)],
      ).join('');
    } while (this.rooms.has(code));
    return code;
  }
}
