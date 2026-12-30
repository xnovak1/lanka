import { definitionOf } from '../../../shared/items/catalogue.ts';
import { coatingPieces, type CoatingPiece } from '../../../shared/items/coatings.ts';
import type { Cell } from '../../../shared/items/Item.ts';
import type { Placement } from '../../../shared/items/placing.ts';
import { pathOf, type Path } from '../../../shared/items/projectiles.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';

/** What an Item looks like because of what is around it. */
export interface Surroundings {
  /** What it covers, if it is ice or honey. */
  readonly covered?: readonly CoatingPiece[];
  /** Where it sends what it fires. */
  readonly path?: Path;
  /** Which pair of portals it belongs to, counted from 0, or null if it leads nowhere yet. */
  readonly pair?: number | null;
}

export function surroundingsOf(map: GameMap, items: readonly Placement[], item: Placement): Surroundings {
  const { isCoating, fires } = definitionOf(item);
  return {
    ...(isCoating && { covered: coatingPieces(map, items, item) }),
    ...(fires && { path: pathOf(map, items, item) }),
    ...(item.type === 'portal' && { pair: pairOf(items, item) }),
  };
}

/** Pairs count in the order in which they were completed. */
function pairOf(items: readonly Placement[], { x, y }: Placement): number | null {
  const linked = items.filter(({ exit }) => exit);
  const isAt = (cell: Cell | undefined) => cell?.x === x && cell.y === y;
  const completing = linked.filter(({ exit }, index) =>
    linked.slice(0, index).some((earlier) => earlier.x === exit!.x && earlier.y === exit!.y),
  );
  const pair = completing.findIndex((item) => isAt(item) || isAt(item.exit));
  return pair === -1 ? null : pair;
}
