import { boxesOverlap, contains, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { definitionOf } from './catalogue.ts';
import { coatingPieces } from './coatings.ts';
import type { PlacedItem, Rotation } from './Item.ts';

/** An Item somewhere, whether it has been placed or is only being considered. */
export type Placement = Pick<PlacedItem, 'type' | 'x' | 'y' | 'rotation' | 'exit'>;

/** The cells an Item takes up. */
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

/** Everything on the Map that stays solid and in its place for a whole Run. */
export function firmSolids(map: GameMap, items: readonly Placement[]): Box[] {
  const ofItems = items.flatMap((item) => {
    const { isFirm, solids } = definitionOf(item);
    // Being firm, it is the same at every moment.
    return isFirm && solids ? solids({ step: 0, state: undefined }).map((box) => onMap(item, box)) : [];
  });
  return [...map.terrain, ...ofItems];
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

/**
 * Whether an Item may be placed here: inside the Map, on free cells, and outside the Safe Zones. Ice and
 * honey need something to lie on instead of free cells.
 */
export function canPlace(map: GameMap, items: readonly Placement[], placement: Placement): boolean {
  const cells = footprint(placement);
  const isBlocked = (box: Box) => boxesOverlap(cells, box);
  if (!contains({ x: 0, y: 0, width: map.width, height: map.height }, cells)) return false;
  if (map.safeZones.some(isBlocked)) return false;
  const { category, isCoating } = definitionOf(placement);
  if (isCoating) {
    const isSame = (item: Placement) => definitionOf(item).isCoating && item.rotation === placement.rotation;
    if (items.some((item) => isSame(item) && isBlocked(footprint(item)))) return false;
    return coatingPieces(map, items, placement).length > 0;
  }
  if (map.terrain.some(isBlocked)) return false;
  if (reachesSafeZone(map, placement)) return false;
  // Bombs go over other Items, because they are meant to remove them.
  return category === 'bomb' || !items.some((item) => !definitionOf(item).isCoating && isBlocked(footprint(item)));
}

/** An Item where a Player wants it, or both ends of a pair. */
export function bothEnds({ exit, ...first }: Placement): Placement[] {
  if (!exit) return [first];
  return [{ ...first, exit }, { ...first, ...exit, exit: { x: first.x, y: first.y } }];
}
