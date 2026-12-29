import type { Box } from '../../simulation/collision.ts';
import type { GameMap } from '../../simulation/GameMap.ts';
import type { ItemType } from '../catalogue.ts';
import type { Placement } from '../placing.ts';

/** The two Items that form a Combo, in the order in which its definition names their types. */
export type Parts<Part extends Placement = Placement> = readonly [Part, Part];

/**
 * What two types of Item do together when they share the edge of a cell, on top of what each does by
 * itself. As in an `ItemDefinition`, all functions may depend only on their arguments.
 */
export interface ComboDefinition {
  readonly name: string;
  readonly parts: readonly [ItemType, ItemType];
  /**
   * Touching this kills, in the same way as the `danger` of an Item. These boxes are where they are on
   * the Map, and have to stay out of its Safe Zones.
   */
  danger?(parts: Parts, map: GameMap, step: number): readonly Box[];
}
