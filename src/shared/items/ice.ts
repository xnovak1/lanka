import { standsOn } from '../simulation/carrying.ts';
import { boxesOverlap, isFree, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { bodyBox, type Body, type Side } from '../simulation/movement.ts';
import { WALL_REACH } from '../simulation/tuning.ts';
import { facing } from './facing.ts';
import { firmSolids, footprint, type Placement } from './placing.ts';

/** Ice follows the shape of what it lies on in pieces of this length, in cells. */
export const ICE_PIECE = 0.25;
/** How far in front of a surface there has to be room for somebody to touch it. */
const IN_FRONT = 0.01;
/** Absorbs rounding errors. */
const TOUCHING = 1e-6;

/** A piece of frozen surface. */
export interface IcePiece {
  /** 0 is a floor, and otherwise it is a wall that faces this way. */
  readonly side: -1 | 0 | 1;
  /** Without any height on a floor, and without any width on a wall. */
  readonly surface: Box;
}

/**
 * What a coating of ice freezes: the first firm surface in each of its cells that somebody could touch from
 * the side it faces. Nothing on the underside of things, because nobody can stand or slide there.
 */
export function icePieces(map: GameMap, items: readonly Placement[], ice: Placement): IcePiece[] {
  const { x: side, y } = facing(ice);
  if (y > 0) return [];
  const area = footprint(ice);
  const near = firmSolids(map, items).filter((solid) => boxesOverlap(area, grown(solid)));
  const pieces: IcePiece[] = [];
  for (let cellX = area.x; cellX < area.x + area.width; cellX++) {
    for (let cellY = area.y; cellY < area.y + area.height; cellY++) {
      for (let along = 0; along < 1; along += ICE_PIECE) {
        const lane =
          side === 0
            ? { x: cellX + along, y: cellY, width: ICE_PIECE, height: 1 }
            : { x: cellX, y: cellY + along, width: 1, height: ICE_PIECE };
        const surface = surfaceIn(lane, side, near);
        if (surface && isFree(inFrontOf(surface, side), near)) pieces.push({ side, surface });
      }
    }
  }
  return pieces;
}

/** Whether there is anything at all that this ice could lie on, even if it is covered now. */
export function hasSupport(map: GameMap, items: readonly Placement[], ice: Placement): boolean {
  return !isFree(footprint(ice), firmSolids(map, items));
}

/** Takes the grip of a body on all the ice that it touches. */
export function slipOn(body: Body, pieces: readonly IcePiece[]): Body {
  const box = bodyBox(body);
  const slippery = pieces.some(({ side, surface }) => side === 0 && standsOn(body, surface));
  // Ice that faces right is on the left of whoever touches it.
  const icyWalls = ([-1, 1] as const).filter((wall) =>
    pieces.some(({ side, surface }) => side === -wall && isBeside(box, wall, surface)),
  );
  if (!slippery && icyWalls.length === 0) return body;
  return { ...body, slippery, icyWalls };
}

function isBeside(box: Box, wall: Side, { x, y, height }: Box): boolean {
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
