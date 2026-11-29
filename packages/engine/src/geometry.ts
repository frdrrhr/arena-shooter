export interface Point {
  x: number;
  y: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export interface Rect {
  /** Top-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Distance from a point to the nearest point of a rectangle (0 inside or on the edge). */
export function distanceToRect(p: Point, rect: Rect): number {
  const dx = Math.max(rect.x - p.x, 0, p.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - p.y, 0, p.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
}

/** Shortest distance between two rectangles (0 when they touch or overlap). */
export function rectDistance(a: Rect, b: Rect): number {
  const dx = Math.max(a.x - (b.x + b.width), 0, b.x - (a.x + a.width));
  const dy = Math.max(a.y - (b.y + b.height), 0, b.y - (a.y + a.height));
  return Math.hypot(dx, dy);
}

/**
 * Fraction (0..1) of the segment from `from` to `to` at which it enters the rectangle grown by
 * `margin`, or undefined if it never does. 0 means the segment starts inside.
 */
export function segmentRectEntry(
  from: Point,
  to: Point,
  rect: Rect,
  margin = 0,
): number | undefined {
  const axes = [
    {
      start: from.x,
      delta: to.x - from.x,
      min: rect.x - margin,
      max: rect.x + rect.width + margin,
    },
    {
      start: from.y,
      delta: to.y - from.y,
      min: rect.y - margin,
      max: rect.y + rect.height + margin,
    },
  ];
  let enter = 0;
  let leave = 1;
  for (const { start, delta, min, max } of axes) {
    if (delta === 0) {
      if (start < min || start > max) return undefined;
      continue;
    }
    const t1 = (min - start) / delta;
    const t2 = (max - start) / delta;
    enter = Math.max(enter, Math.min(t1, t2));
    leave = Math.min(leave, Math.max(t1, t2));
    if (enter > leave) return undefined;
  }
  return enter;
}

/** Fraction (0..1) of the segment at which it enters the circle, or undefined if it never does. */
export function segmentCircleEntry(
  from: Point,
  to: Point,
  center: Point,
  radius: number,
): number | undefined {
  const fx = from.x - center.x;
  const fy = from.y - center.y;
  if (fx * fx + fy * fy <= radius * radius) return 0;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const a = dx * dx + dy * dy;
  if (a === 0) return undefined;
  const b = 2 * (fx * dx + fy * dy);
  const discriminant = b * b - 4 * a * (fx * fx + fy * fy - radius * radius);
  if (discriminant < 0) return undefined;
  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  return t >= 0 && t <= 1 ? t : undefined;
}

/**
 * Moves a circle out of a rectangle along the shortest way, so that it just touches it.
 * A centre that is inside the rectangle leaves through the nearest side.
 */
export function pushCircleOutOfRect(center: Point, radius: number, rect: Rect): Point {
  const nearestX = clamp(center.x, rect.x, rect.x + rect.width);
  const nearestY = clamp(center.y, rect.y, rect.y + rect.height);
  const dx = center.x - nearestX;
  const dy = center.y - nearestY;
  const distance = Math.hypot(dx, dy);

  if (distance >= radius) return center;
  if (distance > 0) {
    return { x: nearestX + (dx / distance) * radius, y: nearestY + (dy / distance) * radius };
  }

  const exits = [
    { gap: center.x - rect.x, point: { x: rect.x - radius, y: center.y } },
    {
      gap: rect.x + rect.width - center.x,
      point: { x: rect.x + rect.width + radius, y: center.y },
    },
    { gap: center.y - rect.y, point: { x: center.x, y: rect.y - radius } },
    {
      gap: rect.y + rect.height - center.y,
      point: { x: center.x, y: rect.y + rect.height + radius },
    },
  ];
  return exits.reduce((best, exit) => (exit.gap < best.gap ? exit : best)).point;
}
