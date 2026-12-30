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
  /** Whether it leads somewhere, if it is a portal. */
  readonly isLinked?: boolean;
}

export function surroundingsOf(map: GameMap, items: readonly Placement[], item: Placement): Surroundings {
  const { isCoating, fires } = definitionOf(item);
  return {
    ...(isCoating && { covered: coatingPieces(map, items, item) }),
    ...(fires && { path: pathOf(map, items, item) }),
    ...(item.type === 'portal' && { isLinked: item.exit !== undefined }),
  };
}
