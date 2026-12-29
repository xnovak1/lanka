import { boxesOverlap, isFree, moveBox, type Box } from './collision.ts';
import { bodyBox, type Body } from './movement.ts';

/** Something solid, before and after a step. What doesn't move is in the same place twice. */
export interface MovingSolid {
  readonly from: Box;
  readonly to: Box;
}

/** Feet closer than this to the top of something, in cells, are on it. */
const ON_TOP = 0.02;

/** Whether a body stands on this box. */
export function standsOn(body: Body, box: Box): boolean {
  return body.grounded && Math.abs(body.y - box.y) < ON_TOP && sharedWidth(bodyBox(body), box) > 0;
}

/** Takes a body along with what it stands on, as far as nothing else is in the way. */
export function ride(body: Body, solids: readonly MovingSolid[]): Body {
  const box = bodyBox(body);
  const below = solids.filter(({ from }) => standsOn(body, from));
  if (!below.some(isMoving)) return body;
  // With a foot on each of two things, the Player goes with the one below more of them.
  const ground = below.reduce((best, solid) =>
    sharedWidth(box, solid.from) > sharedWidth(box, best.from) ? solid : best,
  );
  const { from, to } = ground;
  return shift(body, to.x - from.x, to.y - from.y, without(ground, solids));
}

/** Moves a body by one step along with what it stands on, and out of the way of what moves into it. */
export function carryBody(body: Body, solids: readonly MovingSolid[]): Body {
  return solids.filter(isMoving).reduce((current, solid) => makeWay(current, solid, solids), ride(body, solids));
}

/**
 * Gets a body out of something that has moved into it, by the shortest way that is free. A Player with a
 * ceiling coming down on them ducks first. With no way out they stay where they are until it has moved on,
 * because solids they are already inside don't hold them.
 */
function makeWay(body: Body, solid: MovingSolid, solids: readonly MovingSolid[]): Body {
  const box = bodyBox(body);
  const { to } = solid;
  if (!boxesOverlap(box, to)) return body;

  const others = without(solid, solids);
  const [shortest, ...further] = [
    { dx: to.x - box.x - box.width, dy: 0 },
    { dx: to.x + to.width - box.x, dy: 0 },
    { dx: 0, dy: to.y - box.y - box.height },
    { dx: 0, dy: to.y + to.height - box.y },
  ]
    .toSorted((a, b) => Math.abs(a.dx + a.dy) - Math.abs(b.dx + b.dy))
    .map(({ dx, dy }) => shift(body, dx, dy, others));
  const ways = [shortest!, { ...body, crouched: true }, ...further];
  // Something else that is in the way already gets its own turn.
  const avoided = [to, ...others.filter((other) => !boxesOverlap(box, other))];
  return ways.find((way) => isFree(bodyBox(way), avoided)) ?? body;
}

function shift(body: Body, dx: number, dy: number, solids: readonly Box[]): Body {
  const move = moveBox(bodyBox(body), dx, dy, solids);
  return { ...body, x: body.x + move.dx, y: body.y + move.dy };
}

function isMoving({ from, to }: MovingSolid): boolean {
  return from.x !== to.x || from.y !== to.y;
}

function without(solid: MovingSolid, solids: readonly MovingSolid[]): Box[] {
  return solids.flatMap((other) => (other === solid ? [] : [other.to]));
}

function sharedWidth(a: Box, b: Box): number {
  return Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
}
