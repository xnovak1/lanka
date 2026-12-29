import { block } from './definitions/block.ts';
import { crumblingPlatform } from './definitions/crumblingPlatform.ts';
import { fireplace } from './definitions/fireplace.ts';
import { movingPlatform } from './definitions/movingPlatform.ts';
import { plank } from './definitions/plank.ts';
import { saw } from './definitions/saw.ts';
import { spikes } from './definitions/spikes.ts';
import type { ItemDefinition } from './Item.ts';

/** Every type of Item, in alphabetical order. Each also needs a drawing in `client/game/items/drawings.ts`. */
export const ITEMS = {
  block,
  crumblingPlatform,
  fireplace,
  movingPlatform,
  plank,
  saw,
  spikes,
} satisfies Record<string, ItemDefinition>;

export type ItemType = keyof typeof ITEMS;

export const ITEM_TYPES = Object.keys(ITEMS) as ItemType[];

export function definitionOf({ type }: { readonly type: ItemType }): ItemDefinition {
  return ITEMS[type];
}
