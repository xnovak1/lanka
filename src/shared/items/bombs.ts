import { boxesOverlap, type Box } from '../simulation/collision.ts';
import { definitionOf } from './catalogue.ts';
import type { PlacedItem } from './Item.ts';
import { footprint, onMap } from './placing.ts';

/** The areas that the Bombs among these Items clear. */
export function blastAreas(items: readonly PlacedItem[]): Box[] {
  return items
    .filter(isBomb)
    .flatMap((bomb) => (definitionOf(bomb).reach ?? []).map((box) => onMap(bomb, box)));
}

/** What is left once every Bomb has exploded, all at the same time. */
export function explodeBombs(items: readonly PlacedItem[]): readonly PlacedItem[] {
  const areas = blastAreas(items);
  return items.filter((item) => !isBomb(item) && !areas.some((area) => boxesOverlap(area, footprint(item))));
}

function isBomb(item: PlacedItem): boolean {
  return definitionOf(item).category === 'bomb';
}
