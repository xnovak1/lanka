import { block } from './definitions/block.ts';
import { bomb } from './definitions/bomb.ts';
import { crumblingPlatform } from './definitions/crumblingPlatform.ts';
import { fan } from './definitions/fan.ts';
import { fireplace } from './definitions/fireplace.ts';
import { ice } from './definitions/ice.ts';
import { movingPlatform } from './definitions/movingPlatform.ts';
import { plank } from './definitions/plank.ts';
import { saw } from './definitions/saw.ts';
import { spikes } from './definitions/spikes.ts';
import { spring } from './definitions/spring.ts';
import type { ItemDefinition } from './Item.ts';

/** Every type of Item, in alphabetical order. Each also needs a drawing in `client/game/items/drawings.ts`. */
export const ITEMS = {
  block,
  bomb,
  crumblingPlatform,
  fan,
  fireplace,
  ice,
  movingPlatform,
  plank,
  saw,
  spikes,
  spring,
} satisfies Record<string, ItemDefinition>;

export type ItemType = keyof typeof ITEMS;

export const ITEM_TYPES = Object.keys(ITEMS) as ItemType[];

export function definitionOf({ type }: { readonly type: ItemType }): ItemDefinition {
  return ITEMS[type];
}
