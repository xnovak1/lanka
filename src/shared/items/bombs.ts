import { boxesOverlap, type Box } from '../simulation/collision.ts';
import type { GameMap } from '../simulation/GameMap.ts';
import { definitionOf } from './catalogue.ts';
import { hasSupport } from './ice.ts';
import type { PlacedItem } from './Item.ts';
import { footprint, onMap } from './placing.ts';

/** The areas that the Bombs among these Items clear. */
export function blastAreas(items: readonly PlacedItem[]): Box[] {
  return items
    .filter(isBomb)
    .flatMap((bomb) => (definitionOf(bomb).reach ?? []).map((box) => onMap(bomb, box)));
}

/** What is left once every Bomb has exploded, all at the same time. Ice goes with what it lies on. */
export function explodeBombs(map: GameMap, items: readonly PlacedItem[]): readonly PlacedItem[] {
  const areas = blastAreas(items);
  const left = items.filter((item) => !isBomb(item) && !areas.some((area) => boxesOverlap(area, footprint(item))));
  return left.filter((item) => !definitionOf(item).isCoating || hasSupport(map, left, item));
}

function isBomb(item: PlacedItem): boolean {
  return definitionOf(item).category === 'bomb';
}
