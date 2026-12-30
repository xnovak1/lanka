import { definitionOf } from '../../../shared/items/catalogue.ts';
import { icePieces, type IcePiece } from '../../../shared/items/ice.ts';
import type { Placement } from '../../../shared/items/placing.ts';
import { pathOf, type Path } from '../../../shared/items/projectiles.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';

/** What an Item looks like because of what is around it. */
export interface Surroundings {
  /** What it freezes, if it is ice. */
  readonly ice?: readonly IcePiece[];
  /** Where it sends what it fires. */
  readonly path?: Path;
}

export function surroundingsOf(map: GameMap, items: readonly Placement[], item: Placement): Surroundings {
  const { isCoating, fires } = definitionOf(item);
  return {
    ...(isCoating && { ice: icePieces(map, items, item) }),
    ...(fires && { path: pathOf(map, items, item) }),
  };
}
