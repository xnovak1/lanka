import { backAndForth } from '../items/backAndForth.ts';
import type { MovingSolid } from './carrying.ts';
import { boxesOverlap, moveBox, type Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { bodyBox, type Body } from './movement.ts';
import { PRESS, PRESS_BRUSH, STEPS_PER_SECOND } from './tuning.ts';

/** A solid floor that goes back and forth between two places. */
export interface Lift {
  /** Where it is when a Run starts. */
  readonly from: Box;
  /** How many cells it goes, sideways and down. */
  readonly dx: number;
  readonly dy: number;
  readonly secondsOneWay: number;
}

/** A head on a rod that comes down again and again. It is solid, and kills only those it crushes. */
export interface Press {
  readonly x: number;
  /** The ceiling it hangs from. */
  readonly y: number;
  readonly width: number;
  /** How far down it comes, in cells from the ceiling. */
  readonly reach: number;
  /** How much later it comes down than one without a delay. */
  readonly delaySeconds: number;
}

/** Lava that leaves the pit during a Run, so that nobody can wait. */
export interface RisingLava {
  readonly afterSeconds: number;
  readonly cellsPerSecond: number;
  /** Where it stops. */
  readonly top: number;
}

/** How a press moves: it waits, trembles, drops, stays down, and goes up again. */
export type PressMotion = 'waiting' | 'warning' | 'moving' | 'down';

export function liftAt({ from, dx, dy, secondsOneWay }: Lift, step: number): Box {
  const way = backAndForth(step, secondsOneWay);
  return { ...from, x: from.x + dx * way, y: from.y + dy * way };
}

/** What a press does at a step, which can lie between two whole ones, and how far it is down, from 0 to 1. */
export function pressAt({ delaySeconds }: Press, step: number): { motion: PressMotion; down: number } {
  const { waitSeconds, warningSeconds, dropSeconds, downSeconds, riseSeconds } = PRESS;
  const whole = waitSeconds + warningSeconds + dropSeconds + downSeconds + riseSeconds;
  let seconds = (step / STEPS_PER_SECOND + whole - (delaySeconds % whole)) % whole;
  if (seconds < waitSeconds) return { motion: 'waiting', down: 0 };
  seconds -= waitSeconds;
  if (seconds < warningSeconds) return { motion: 'warning', down: 0 };
  seconds -= warningSeconds;
  if (seconds < dropSeconds) return { motion: 'moving', down: seconds / dropSeconds };
  seconds -= dropSeconds;
  if (seconds < downSeconds) return { motion: 'down', down: 1 };
  return { motion: 'moving', down: 1 - (seconds - downSeconds) / riseSeconds };
}

/** The wide end of a press, which Players can stand on and be crushed by. */
export function pressHead(press: Press, step: number): Box {
  const { x, y, width, reach } = press;
  const { headHeight } = PRESS;
  return { x, y: y + (reach - headHeight) * pressAt(press, step).down, width, height: headHeight };
}

/** What the head hangs from. */
export function pressRod(press: Press, step: number): Box {
  const { x, y, width } = press;
  return { x: x + PRESS.ledge, y, width: width - 2 * PRESS.ledge, height: pressHead(press, step).y - y };
}

/**
 * Whether the head of a press moves into a body that can't get out of its way: down onto someone on the ground,
 * or up with someone on it who is already at the ceiling. It doesn't matter how the body touches it otherwise.
 */
export function isCrushed(body: Body, { from, to }: MovingSolid, solids: readonly Box[]): boolean {
  const box = bodyBox(body);
  const isDown = to.y > from.y;
  const isAhead = isDown ? box.y + box.height > from.y + from.height : box.y < from.y;
  if (to.y === from.y || !isAhead || !boxesOverlap(box, to)) return false;
  const shared = Math.min(box.x + box.width, to.x + to.width) - Math.max(box.x, to.x);
  const way = isDown ? to.y + to.height - box.y : to.y - box.y - box.height;
  return shared > PRESS_BRUSH && moveBox(box, 0, way, solids).hitY;
}

/** What a press takes up of the Map at one time or another. */
export function pressSpace({ x, y, width, reach }: Press): Box {
  return { x, y, width, height: reach };
}

/** Everything that a lift passes. */
export function liftSpace({ from, dx, dy }: Lift): Box {
  return {
    x: from.x + Math.min(0, dx),
    y: from.y + Math.min(0, dy),
    width: from.width + Math.abs(dx),
    height: from.height + Math.abs(dy),
  };
}

/** How far down the lava is, in cells from the top. Whoever's feet are below that dies. */
export function lavaAt({ height, risingLava }: GameMap, step: number): number {
  if (!risingLava) return height;
  const { afterSeconds, cellsPerSecond, top } = risingLava;
  const seconds = Math.max(0, step / STEPS_PER_SECOND - afterSeconds);
  return Math.max(top, height - seconds * cellsPerSecond);
}

/** Lets a body feel the wind of an updraft, which is as strong as that of a fan. */
export function feelUpdrafts(body: Body, updrafts: readonly Box[]): Body {
  const box = bodyBox(body);
  if (!updrafts.some((updraft) => boxesOverlap(box, updraft))) return body;
  const { wind = { x: 0, y: 0 } } = body;
  return { ...body, wind: { ...wind, y: wind.y - 1 } };
}
