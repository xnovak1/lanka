/** A rectangle in cells. `x` and `y` are its top left corner, and y grows downwards. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Boxes that overlap by less than this only touch. It absorbs rounding errors. */
const TOUCHING = 1e-6;

export interface Move {
  dx: number;
  dy: number;
  /** Something solid cut the movement short. */
  hitX: boolean;
  hitY: boolean;
}

/**
 * How far a box gets on its way by (dx, dy), first sideways and then up or down. It can't skip over thin
 * solids at any speed, and solids it is already inside don't hold it.
 */
export function moveBox(box: Box, dx: number, dy: number, solids: readonly Box[]): Move {
  let allowedX = dx;
  for (const solid of solids) {
    if (!overlaps(box.y, box.height, solid.y, solid.height)) continue;
    allowedX = limit(allowedX, box.x, box.width, solid.x, solid.width);
  }
  const x = box.x + allowedX;
  let allowedY = dy;
  for (const solid of solids) {
    if (!overlaps(x, box.width, solid.x, solid.width)) continue;
    allowedY = limit(allowedY, box.y, box.height, solid.y, solid.height);
  }
  return { dx: allowedX, dy: allowedY, hitX: allowedX !== dx, hitY: allowedY !== dy };
}

/** Whether one box is completely inside another. */
export function contains(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return overlaps(a.x, a.width, b.x, b.width) && overlaps(a.y, a.height, b.y, b.height);
}

/** Whether nothing solid is in this space. */
export function isFree(box: Box, solids: readonly Box[]): boolean {
  return !solids.some((solid) => boxesOverlap(box, solid));
}

function overlaps(start: number, size: number, otherStart: number, otherSize: number): boolean {
  return start + size > otherStart + TOUCHING && otherStart + otherSize > start + TOUCHING;
}

/** Shortens a movement along one axis so that it ends at the solid, if that is ahead. */
function limit(distance: number, start: number, size: number, solidStart: number, solidSize: number): number {
  if (distance > 0) {
    const gap = solidStart - (start + size);
    if (gap >= -TOUCHING) return Math.min(distance, Math.max(0, gap));
  } else if (distance < 0) {
    const gap = solidStart + solidSize - start;
    if (gap <= TOUCHING) return Math.max(distance, Math.min(0, gap));
  }
  return distance;
}
