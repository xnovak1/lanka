import { standsOn } from '../simulation/carrying.ts';
import { boxesOverlap, isFree, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { bodyBox, type Body, type Side } from '../simulation/movement.ts';
import { WALL_REACH } from '../simulation/tuning.ts';
import type { ItemType } from './catalogue.ts';
import { facing } from './facing.ts';
import { firmSolids, footprint, type Placement } from './placing.ts';

/** A coating follows the shape of what it lies on in pieces of this length, in cells. */
export const COATING_PIECE = 0.25;
/** How far in front of a surface there has to be room for somebody to touch it. */
const IN_FRONT = 0.01;
/** Absorbs rounding errors. */
const TOUCHING = 1e-6;

/** A piece of a surface that is covered. */
export interface CoatingPiece {
  readonly type: ItemType;
  /** 0 is a floor, and otherwise it is a wall that faces this way. */
  readonly side: -1 | 0 | 1;
  /** Without any height on a floor, and without any width on a wall. */
  readonly surface: Box;
}

/**
 * What ice or honey covers: the first firm surface in each of its cells that somebody could touch from
 * the side it faces. Nothing on the underside of things, because nobody can stand or slide there.
 */
export function coatingPieces(map: GameMap, items: readonly Placement[], coating: Placement): CoatingPiece[] {
  const { x: side, y } = facing(coating);
  if (y > 0) return [];
  const { type } = coating;
  const area = footprint(coating);
  const near = firmSolids(map, items).filter((solid) => boxesOverlap(area, grown(solid)));
  const pieces: CoatingPiece[] = [];
  for (let cellX = area.x; cellX < area.x + area.width; cellX++) {
    for (let cellY = area.y; cellY < area.y + area.height; cellY++) {
      for (let along = 0; along < 1; along += COATING_PIECE) {
        const lane =
          side === 0
            ? { x: cellX + along, y: cellY, width: COATING_PIECE, height: 1 }
            : { x: cellX, y: cellY + along, width: 1, height: COATING_PIECE };
        const surface = surfaceIn(lane, side, near);
        if (surface && isFree(inFrontOf(surface, side), near)) pieces.push({ type, side, surface });
      }
    }
  }
  return pieces;
}

/** Whether there is anything at all that this coating could lie on, even if it is covered now. */
export function hasSupport(map: GameMap, items: readonly Placement[], coating: Placement): boolean {
  return !isFree(footprint(coating), firmSolids(map, items));
}

/** Lets a body feel all the ice and honey that it touches. */
export function feelCoatings(body: Body, pieces: readonly CoatingPiece[]): Body {
  const box = bodyBox(body);
  // What faces right is on the left of whoever touches it.
  const touched = pieces.filter(({ side, surface }) =>
    side === 0 ? standsOn(body, surface) : isBeside(box, side === 1 ? -1 : 1, surface),
  );
  if (touched.length === 0) return body;
  const isOn = (type: ItemType) => touched.some((piece) => piece.type === type && piece.side === 0);
  const wallsWith = (type: ItemType) =>
    ([-1, 1] as const).filter((wall) => touched.some((piece) => piece.type === type && piece.side === -wall));
  return {
    ...body,
    slippery: isOn('ice'),
    sticky: isOn('honey'),
    icyWalls: wallsWith('ice'),
    stickyWalls: wallsWith('honey'),
  };
}

/** Whether a wall with this surface is within reach on this side. */
export function isBeside(box: Box, wall: Side, { x, y, height }: Box): boolean {
  const gap = wall > 0 ? x - (box.x + box.width) : box.x - x;
  if (gap < -TOUCHING || gap > WALL_REACH + TOUCHING) return false;
  return box.y + box.height > y + TOUCHING && y + height > box.y + TOUCHING;
}

/** The outermost surface that faces this way in a strip of a cell. */
function surfaceIn(lane: Box, side: Side, solids: readonly Box[]): Box | undefined {
  const inside = solids.filter((solid) => boxesOverlap(lane, solid));
  if (inside.length === 0) return undefined;
  if (side === 0) return { ...lane, y: Math.max(lane.y, Math.min(...inside.map(({ y }) => y))), height: 0 };
  const x =
    side > 0
      ? Math.min(lane.x + 1, Math.max(...inside.map(({ x, width }) => x + width)))
      : Math.max(lane.x, Math.min(...inside.map(({ x }) => x)));
  return { ...lane, x, width: 0 };
}

function inFrontOf(surface: Box, side: Side): Box {
  if (side === 0) return { ...surface, y: surface.y - IN_FRONT, height: IN_FRONT };
  return { ...surface, x: side > 0 ? surface.x : surface.x - IN_FRONT, width: IN_FRONT };
}

function grown({ x, y, width, height }: Box): Box {
  return { x: x - 1, y: y - 1, width: width + 2, height: height + 2 };
}
