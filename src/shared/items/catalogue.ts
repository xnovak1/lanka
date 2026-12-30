import { axe } from './definitions/axe.ts';
import { block } from './definitions/block.ts';
import { bomb } from './definitions/bomb.ts';
import { conveyorBelt } from './definitions/conveyorBelt.ts';
import { crumblingPlatform } from './definitions/crumblingPlatform.ts';
import { fan } from './definitions/fan.ts';
import { flamethrower } from './definitions/flamethrower.ts';
import { honey } from './definitions/honey.ts';
import { ice } from './definitions/ice.ts';
import { laser } from './definitions/laser.ts';
import { mirror } from './definitions/mirror.ts';
import { movingPlatform } from './definitions/movingPlatform.ts';
import { plank } from './definitions/plank.ts';
import { portal } from './definitions/portal.ts';
import { saw } from './definitions/saw.ts';
import { spikes } from './definitions/spikes.ts';
import { spring } from './definitions/spring.ts';
import { stairs } from './definitions/stairs.ts';
import type { ItemDefinition } from './Item.ts';

/** Every type of Item, in alphabetical order. Each also needs a drawing in `client/game/items/drawings.ts`. */
export const ITEMS = {
  axe,
  block,
  bomb,
  conveyorBelt,
  crumblingPlatform,
  fan,
  flamethrower,
  honey,
  ice,
  laser,
  mirror,
  movingPlatform,
  plank,
  portal,
  saw,
  spikes,
  spring,
  stairs,
} satisfies Record<string, ItemDefinition>;

export type ItemType = keyof typeof ITEMS;

export const ITEM_TYPES = Object.keys(ITEMS) as ItemType[];

export function definitionOf({ type }: { readonly type: ItemType }): ItemDefinition {
  return ITEMS[type];
}
