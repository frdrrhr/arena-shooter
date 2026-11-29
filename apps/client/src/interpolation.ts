import type { SnapshotMessage } from '@arena/shared';

const MAX_BUFFERED = 30;

interface Entry {
  snapshot: SnapshotMessage;
  receivedAt: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpAngle = (a: number, b: number, t: number) => {
  const diff = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return a + diff * t;
};

/**
 * Renders the world slightly in the past so there are always two snapshots to blend,
 * which hides network jitter. Never extrapolates.
 */
export class SnapshotBuffer {
  private entries: Entry[] = [];

  constructor(private readonly delayMs: number) {}

  push(snapshot: SnapshotMessage, receivedAt: number): void {
    this.entries.push({ snapshot, receivedAt });
    if (this.entries.length > MAX_BUFFERED) this.entries.shift();
  }

  sample(now: number): SnapshotMessage | undefined {
    const first = this.entries[0];
    const last = this.entries.at(-1);
    if (!first || !last) return undefined;

    const renderTime = now - this.delayMs;
    if (renderTime <= first.receivedAt) return first.snapshot;
    if (renderTime >= last.receivedAt) return last.snapshot;

    const index = this.entries.findIndex((e, i) => {
      const next = this.entries[i + 1];
      return next !== undefined && e.receivedAt <= renderTime && renderTime < next.receivedAt;
    });
    const from = this.entries[index]!;
    const to = this.entries[index + 1]!;
    const alpha = (renderTime - from.receivedAt) / (to.receivedAt - from.receivedAt);
    return blend(from.snapshot, to.snapshot, alpha);
  }
}

function blend(a: SnapshotMessage, b: SnapshotMessage, alpha: number): SnapshotMessage {
  const discrete = alpha < 0.5 ? a : b;
  const before = new Map(a.players.map((p) => [p.id, p]));
  const bulletsBefore = new Map(a.bullets.map((x) => [x.id, x]));

  return {
    ...discrete,
    players: b.players.map((p) => {
      const prev = before.get(p.id);
      const source = alpha < 0.5 && prev ? prev : p;
      if (!prev) return p;
      return {
        ...source,
        x: lerp(prev.x, p.x, alpha),
        y: lerp(prev.y, p.y, alpha),
        aim: lerpAngle(prev.aim, p.aim, alpha),
      };
    }),
    bullets: b.bullets.map((bullet) => {
      const prev = bulletsBefore.get(bullet.id);
      return prev
        ? { ...bullet, x: lerp(prev.x, bullet.x, alpha), y: lerp(prev.y, bullet.y, alpha) }
        : bullet;
    }),
  };
}
