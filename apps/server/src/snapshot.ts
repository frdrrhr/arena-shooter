import type { GameState } from '@arena/engine';
import type { SnapshotMessage } from '@arena/shared';

export function toSnapshot(state: GameState): SnapshotMessage {
  return {
    type: 'snapshot',
    tick: state.tick,
    phase: state.phase,
    winnerId: state.winnerId,
    players: state.players.map(({ id, x, y, aim, health, alive }) => ({
      id,
      x,
      y,
      aim,
      health,
      alive,
    })),
    bullets: state.bullets.map(({ id, x, y }) => ({ id, x, y })),
  };
}
