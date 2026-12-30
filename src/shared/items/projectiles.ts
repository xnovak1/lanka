import { boxesOverlap, moveBox, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { STEPS_PER_SECOND } from '../simulation/tuning.ts';
import { definitionOf } from './catalogue.ts';
import { facing, type Direction } from './facing.ts';
import type { ProjectileType, Rotation } from './Item.ts';
import { firmSolids, footprint, type Placement } from './placing.ts';

/** A straight part of the way of a Projectile. After a portal, the next one begins elsewhere. */
export interface Leg {
  readonly x: number;
  readonly y: number;
  readonly direction: Direction;
  readonly length: number;
}

/** The way of everything that a Trap fires, around mirrors, through portals, and up to the first thing that never gives way. */
export type Path = readonly Leg[];

/** One Projectile. Where it is follows from its Path, so it only needs to remember when things happened. */
export interface Flight {
  readonly firedAt: number;
  /** The step in which something stopped it. It harms nobody any more. */
  readonly stoppedAt?: number;
}

/** How many steps a stopped Projectile is remembered, so that browsers can show how it bursts. */
export const BURST_STEPS = 12;

/** Which way a mirror sends what flies in this direction, or undefined if it hits the back. */
export function reflect({ x, y }: Direction, rotation: Rotation): Direction | undefined {
  // The glass faces up and left while unturned, so between two directions.
  const [up, left] = [facing({ rotation }), facing({ rotation: ((rotation + 3) % 4) as Rotation })];
  const isAgainst = (side: Direction) => x === -side.x && y === -side.y;
  if (isAgainst(left)) return up;
  if (isAgainst(up)) return left;
  return undefined;
}

/** Where a Trap that `fires` something would send it, if these Items are on the Map. */
export function pathOf(map: GameMap, items: readonly Placement[], trap: Placement): Path {
  const { fires } = definitionOf(trap);
  if (!fires) return [];
  // Whatever hits a mirror turns in the middle of its cell, however much of that is glass.
  const isTurning = (item: Placement) => definitionOf(item).isMirror || item.exit;
  const turning = items.filter(isTurning);
  const others = items.filter((item) => !isTurning(item));
  const obstacles = [...firmSolids(map, others), ...turning.map(footprint), ...map.safeZones, ...around(map)];

  const legs: Leg[] = [];
  let direction = facing(trap);
  let x = trap.x + 0.5 + direction.x / 2;
  let y = trap.y + 0.5 + direction.y / 2;
  // It ends, because a way that came back to a mirror or portal from the same side would lead back out of the Trap.
  for (;;) {
    const length = freeWay(x, y, direction, fires.width, map.width + map.height, obstacles);
    const [endX, endY] = [x + direction.x * (length + 0.01), y + direction.y * (length + 0.01)];
    const hit = turning.find((item) => isInside(footprint(item), endX, endY));
    const next = hit && (hit.exit ? direction : reflect(direction, hit.rotation));
    if (!next) {
      legs.push({ x, y, direction, length });
      return legs;
    }
    // On to the middle, and from there it leaves in the new direction, or from the same place in the other end.
    const { width, height } = footprint(hit);
    const toMiddle = Math.abs(direction.x * width + direction.y * height) / 2;
    legs.push({ x, y, direction, length: length + toMiddle });
    const { exit = hit } = hit;
    x += direction.x * (length + toMiddle) + exit.x - hit.x;
    y += direction.y * (length + toMiddle) + exit.y - hit.y;
    direction = next;
  }
}

function isInside(box: Box, x: number, y: number): boolean {
  return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
}

export function lengthOf(path: Path): number {
  return path.reduce((sum, { length }) => sum + length, 0);
}

/** A point on a Path, and which way it leads there. */
export function pointOn(path: Path, distance: number): { x: number; y: number; direction: Direction } {
  let left = Math.max(0, distance);
  for (const [index, { x, y, direction, length }] of path.entries()) {
    if (left <= length || index === path.length - 1) {
      const along = Math.min(left, length);
      return { x: x + direction.x * along, y: y + direction.y * along, direction };
    }
    left -= length;
  }
  throw new Error('A Path has at least one leg');
}

/** How far the front of a Projectile has come at a step, which can lie between two whole ones. */
export function distanceAt({ speed }: ProjectileType, { firedAt, stoppedAt = Infinity }: Flight, step: number): number {
  return ((Math.min(step, stoppedAt) - firedAt) * speed) / STEPS_PER_SECOND;
}

/** The space a Projectile takes up. That is several boxes while it goes around a corner or through a portal. */
export function boxesOf(type: ProjectileType, path: Path, flight: Flight, step: number): Box[] {
  const front = distanceAt(type, flight, step);
  let legStart = 0;
  return path.flatMap(({ x, y, direction, length }) => {
    const [from, to] = [Math.max(0, front - type.length - legStart), Math.min(length, front - legStart)];
    legStart += length;
    if (to <= from) return [];
    const half = type.width / 2;
    const alongX = [x + direction.x * from, x + direction.x * to];
    const alongY = [y + direction.y * from, y + direction.y * to];
    const [marginX, marginY] = direction.x === 0 ? [half, 0] : [0, half];
    const left = Math.min(...alongX) - marginX;
    const top = Math.min(...alongY) - marginY;
    return [{ x: left, y: top, width: Math.max(...alongX) + marginX - left, height: Math.max(...alongY) + marginY - top }];
  });
}

/** Everything a Trap has fired, one step later. `loose` is what can get in the way, but isn't always there. */
export function stepFlights(
  type: ProjectileType,
  path: Path,
  flights: readonly Flight[],
  loose: readonly Box[],
  step: number,
): Flight[] {
  const end = lengthOf(path);
  const isFiring = step % (type.everySeconds * STEPS_PER_SECOND) === 0;
  return [...flights, ...(isFiring ? [{ firedAt: step }] : [])]
    .filter(({ stoppedAt = step }) => step - stoppedAt < BURST_STEPS)
    .map((flight) => {
      if (flight.stoppedAt !== undefined) return flight;
      const isStopped =
        distanceAt(type, flight, step) >= end ||
        boxesOf(type, path, flight, step).some((box) => loose.some((solid) => boxesOverlap(box, solid)));
      return isStopped ? { ...flight, stoppedAt: step } : flight;
    });
}

/** How far something this wide gets before it hits something. */
function freeWay(x: number, y: number, { x: dx, y: dy }: Direction, width: number, far: number, obstacles: readonly Box[]): number {
  const front =
    dx === 0 ? { x: x - width / 2, y, width, height: 0 } : { x, y: y - width / 2, width: 0, height: width };
  const move = moveBox(front, dx * far, dy * far, obstacles);
  return Math.abs(move.dx + move.dy);
}

/** The space outside the Map on every side. */
function around({ width, height }: GameMap): Box[] {
  return [
    { x: -1, y: -1, width: 1, height: height + 2 },
    { x: width, y: -1, width: 1, height: height + 2 },
    { x: -1, y: -1, width: width + 2, height: 1 },
    { x: -1, y: height, width: width + 2, height: 1 },
  ];
}
