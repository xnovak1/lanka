import { backAndForth } from '../items/backAndForth.ts';
import { boxesOverlap, type Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { bodyBox, type Body } from './movement.ts';
import { PRESS, STEPS_PER_SECOND } from './tuning.ts';

/** A solid floor that goes back and forth between two places. */
export interface Lift {
  /** Where it is when a Run starts. */
  readonly from: Box;
  /** How many cells it goes, sideways and down. */
  readonly dx: number;
  readonly dy: number;
  readonly secondsOneWay: number;
}

/** Comes down again and again, and kills whoever it touches. */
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

/** Everything of a press that is below the ceiling. */
export function pressBox(press: Press, step: number): Box {
  const { x, y, width, reach } = press;
  const height = PRESS.headHeight + (reach - PRESS.headHeight) * pressAt(press, step).down;
  return { x, y, width, height };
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
