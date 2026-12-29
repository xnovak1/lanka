import { block } from './definitions/block.ts';
import { fan } from './definitions/fan.ts';
import { ice } from './definitions/ice.ts';
import { plank } from './definitions/plank.ts';
import { spikes } from './definitions/spikes.ts';
import { spring } from './definitions/spring.ts';
import type { ItemDefinition } from './Item.ts';

/** Every type of Item, in alphabetical order. Each also needs a drawing in `client/game/items/drawings.ts`. */
export const ITEMS = {
  block,
  fan,
  ice,
  plank,
  spikes,
  spring,
} satisfies Record<string, ItemDefinition>;

export type ItemType = keyof typeof ITEMS;

export const ITEM_TYPES = Object.keys(ITEMS) as ItemType[];

export function definitionOf({ type }: { readonly type: ItemType }): ItemDefinition {
  return ITEMS[type];
}
