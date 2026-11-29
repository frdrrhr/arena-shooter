import type { EngineConfig } from './config.js';
import { distanceToRect, segmentRectEntry, type Point } from './geometry.js';
import { NO_INPUT } from './game.js';
import type { GameState, Input, Obstacle } from './types.js';

const TOO_CLOSE = 120;
const TOO_FAR = 250;
const AIM_WOBBLE = 0.1; // keeps bots beatable
const STRAFE_TICKS = 30;
const AXIS_DEADZONE = 0.3;
const LOOKAHEAD = 30;

const hasLineOfSight = (from: Point, to: Point, obstacles: readonly Obstacle[], margin: number) =>
  obstacles.every((o) => segmentRectEntry(from, to, o, margin) === undefined);

/** The obstacle that walking `direction` for a moment would run the bot into, if any. */
const obstacleAhead = (
  me: Point,
  direction: Point,
  obstacles: readonly Obstacle[],
  radius: number,
): Obstacle | undefined => {
  const ahead = { x: me.x + direction.x * LOOKAHEAD, y: me.y + direction.y * LOOKAHEAD };
  return obstacles.find((o) => distanceToRect(ahead, o) < radius + 2);
};

/**
 * Walks where the bot wants to, but when an obstacle is in the way, slides round it on the side
 * that leads away from the obstacle's centre. Always choosing the same side (rather than
 * alternating) is what gets the bot past wide obstacles.
 */
function steer(
  me: Point,
  wanted: Point,
  toward: Point,
  fallback: Point,
  obstacles: readonly Obstacle[],
  radius: number,
): Point {
  const blocker = obstacleAhead(me, wanted, obstacles, radius);
  if (!blocker) return wanted;

  const perpendicular = { x: -toward.y, y: toward.x };
  const awayFromCentre = {
    x: me.x - (blocker.x + blocker.width / 2),
    y: me.y - (blocker.y + blocker.height / 2),
  };
  const side =
    perpendicular.x * awayFromCentre.x + perpendicular.y * awayFromCentre.y >= 0 ? 1 : -1;
  const preferred = { x: perpendicular.x * side, y: perpendicular.y * side };
  const other = { x: -preferred.x, y: -preferred.y };

  if (!obstacleAhead(me, preferred, obstacles, radius)) return preferred;
  if (!obstacleAhead(me, other, obstacles, radius)) return other;
  return fallback;
}

/**
 * Deterministic AI: a bot is just another source of `Input` for the engine.
 * Deliberately simple (no pathfinding): it only shoots with a clear line of sight and
 * sidesteps when an obstacle is in its way.
 */
export function botInput(state: GameState, botId: string, config: EngineConfig): Input {
  const me = state.players.find((p) => p.id === botId);
  if (!me?.alive) return NO_INPUT;

  let target: { dx: number; dy: number; distance: number } | undefined;
  for (const other of state.players) {
    if (other.id === botId || !other.alive) continue;
    const dx = other.x - me.x;
    const dy = other.y - me.y;
    const distance = Math.hypot(dx, dy);
    if (!target || distance < target.distance) target = { dx, dy, distance };
  }
  if (!target) return NO_INPUT;

  const targetPoint = { x: me.x + target.dx, y: me.y + target.dy };
  const exposed = hasLineOfSight(me, targetPoint, state.obstacles, config.bulletRadius);

  const toward = { x: target.dx / target.distance, y: target.dy / target.distance };
  const strafeSign = Math.floor(state.tick / STRAFE_TICKS) % 2 === 0 ? 1 : -1;
  const strafe = { x: -toward.y * strafeSign, y: toward.x * strafeSign };
  // Hiding targets are hunted down; otherwise keep a comfortable distance and strafe.
  const wanted = !exposed
    ? toward
    : target.distance > TOO_FAR
      ? toward
      : target.distance < TOO_CLOSE
        ? { x: -toward.x, y: -toward.y }
        : strafe;

  const move = steer(me, wanted, toward, strafe, state.obstacles, config.playerRadius);

  return {
    up: move.y < -AXIS_DEADZONE,
    down: move.y > AXIS_DEADZONE,
    left: move.x < -AXIS_DEADZONE,
    right: move.x > AXIS_DEADZONE,
    aim: Math.atan2(target.dy, target.dx) + Math.sin(state.tick * 0.3) * AIM_WOBBLE,
    shoot: exposed,
  };
}
