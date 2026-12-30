import { boxesOverlap, contains, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { liftSpace, pressSpace } from '../simulation/machines.ts';
import { definitionOf } from './catalogue.ts';
import { coatingPieces } from './coatings.ts';
import type { PlacedItem, Rotation } from './Item.ts';

/** An Item somewhere, whether it has been placed or is only being considered. */
export type Placement = Pick<PlacedItem, 'type' | 'x' | 'y' | 'rotation' | 'exit'>;

/** The rectangle of cells that an Item fits into. See `spaceOf` for what it takes up of them. */
export function footprint(item: Placement): Box {
  return onMap(item, { x: 0, y: 0, ...definitionOf(item).size });
}

/** Where a box that belongs to an Item is on the Map, now that the Item has been placed and turned. */
export function onMap(item: Placement, box: Box): Box {
  const { width, height } = definitionOf(item).size;
  const turned = turn(box, item.rotation, width, height);
  return { ...turned, x: item.x + turned.x, y: item.y + turned.y };
}

function turn(box: Box, rotation: Rotation, width: number, height: number): Box {
  const right = width - box.x - box.width;
  const below = height - box.y - box.height;
  switch (rotation) {
    case 0:
      return box;
    case 1:
      return { x: below, y: box.x, width: box.height, height: box.width };
    case 2:
      return { x: right, y: below, width: box.width, height: box.height };
    case 3:
      return { x: box.y, y: right, width: box.height, height: box.width };
  }
}

/** What nothing else can be placed on: all of its cells, or only the solid parts of something firm. */
export function spaceOf(item: Placement): Box[] {
  const solids = firmSolidsOf(item);
  return solids.length > 0 ? solids : [footprint(item)];
}

function firmSolidsOf(item: Placement): Box[] {
  const { isFirm, solids } = definitionOf(item);
  // Being firm, it is the same at every moment.
  return isFirm && solids ? solids({ step: 0, state: undefined }).map((box) => onMap(item, box)) : [];
}

/** Everything on the Map that stays solid and in its place for a whole Run. */
export function firmSolids(map: GameMap, items: readonly Placement[]): Box[] {
  return [...map.terrain, ...map.fixtures.flatMap(firmSolidsOf), ...items.flatMap(firmSolidsOf)];
}

/**
 * Whether something deadly or solid could get into a Safe Zone from outside, and trap Players at the
 * start or block the finish. Helpers may reach in, because they do neither.
 */
function reachesSafeZone({ safeZones }: GameMap, placement: Placement): boolean {
  const { category, reach = [] } = definitionOf(placement);
  if (category !== 'trap' && category !== 'platform') return false;
  return reach.some((box) => safeZones.some((zone) => boxesOverlap(onMap(placement, box), zone)));
}

/** Cells that stay free above a lift, or it would press its passengers against an Item. */
const LIFT_HEADROOM = 2;

/** What belongs to the Map, and can't be built on. Items can be in an updraft. */
function partsOf({ terrain, fixtures, lifts, presses }: GameMap): Box[] {
  const items = fixtures.filter((item) => !definitionOf(item).isCoating);
  const ways = lifts.map(liftSpace).map((way) => ({ ...way, y: way.y - LIFT_HEADROOM, height: way.height + LIFT_HEADROOM }));
  return [...terrain, ...items.flatMap(spaceOf), ...ways, ...presses.map(pressSpace)];
}

/**
 * Whether an Item may be placed here: inside the Map, on free cells, and outside the Safe Zones. Ice and
 * honey need something to lie on instead of free cells.
 */
export function canPlace(map: GameMap, items: readonly Placement[], placement: Placement): boolean {
  const space = spaceOf(placement);
  const isBlocked = (box: Box) => space.some((part) => boxesOverlap(part, box));
  if (!contains({ x: 0, y: 0, width: map.width, height: map.height }, footprint(placement))) return false;
  if (map.safeZones.some(isBlocked)) return false;
  const { category, isCoating } = definitionOf(placement);
  if (isCoating) {
    const isSame = (item: Placement) => definitionOf(item).isCoating && item.rotation === placement.rotation;
    if ([...map.fixtures, ...items].some((item) => isSame(item) && isBlocked(footprint(item)))) return false;
    return coatingPieces(map, items, placement).length > 0;
  }
  if (partsOf(map).some(isBlocked)) return false;
  if (reachesSafeZone(map, placement)) return false;
  // Bombs go over other Items, because they are meant to remove them.
  return category === 'bomb' || !items.some((item) => !definitionOf(item).isCoating && spaceOf(item).some(isBlocked));
}
