import { boxesOverlap, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { definitionOf } from './catalogue.ts';
import { hasSupport } from './coatings.ts';
import type { PlacedItem } from './Item.ts';
import { onMap, spaceOf } from './placing.ts';
import { linkPortals } from './portals.ts';

/** The areas that the Bombs among these Items clear. */
export function blastAreas(items: readonly PlacedItem[]): Box[] {
  return items
    .filter(isBomb)
    .flatMap((bomb) => (definitionOf(bomb).reach ?? []).map((box) => onMap(bomb, box)));
}

/**
 * What is left once every Bomb has exploded, all at the same time. Ice and honey go
 * with what they lie on, and a portal that has lost the other one waits for a new one.
 */
export function explodeBombs(map: GameMap, items: readonly PlacedItem[]): readonly PlacedItem[] {
  const areas = blastAreas(items);
  const left = items.filter((item) => !isBomb(item) && !areas.some((area) => spaceOf(item).some((part) => boxesOverlap(area, part))));
  return linkPortals(left.filter((item) => !definitionOf(item).isCoating || hasSupport(map, left, item)));
}

function isBomb(item: PlacedItem): boolean {
  return definitionOf(item).category === 'bomb';
}
