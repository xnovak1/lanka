import { definitionOf } from '../../../shared/items/catalogue.ts';
import { coatingPieces, type CoatingPiece } from '../../../shared/items/coatings.ts';
import type { Placement } from '../../../shared/items/placing.ts';
import { pathOf, type Path } from '../../../shared/items/projectiles.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';

/** What an Item looks like because of what is around it. */
export interface Surroundings {
  /** What it covers, if it is ice or honey. */
  readonly covered?: readonly CoatingPiece[];
  /** Where it sends what it fires. */
  readonly path?: Path;
  /** How many pairs of this type were there before, so that each can look different. */
  readonly pair?: number;
}

export function surroundingsOf(map: GameMap, items: readonly Placement[], item: Placement): Surroundings {
  const { isCoating, fires, isPair } = definitionOf(item);
  return {
    ...(isCoating && { covered: coatingPieces(map, items, item) }),
    ...(fires && { path: pathOf(map, items, item) }),
    // Both ends are next to each other in the list.
    ...(isPair && { pair: Math.floor(items.filter(({ type }) => type === item.type).indexOf(item) / 2) }),
  };
}
