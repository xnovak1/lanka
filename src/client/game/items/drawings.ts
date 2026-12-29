import type { ItemType } from '../../../shared/items/catalogue.ts';
import { drawBlock } from './drawBlock.ts';
import { drawBomb } from './drawBomb.ts';
import type { Drawing } from './Drawing.ts';
import { drawPlank } from './drawPlank.ts';
import { drawSpikes } from './drawSpikes.ts';

/** What every type of Item looks like, in alphabetical order. */
export const DRAWINGS: Record<ItemType, Drawing> = {
  block: drawBlock,
  bomb: drawBomb,
  plank: drawPlank,
  spikes: drawSpikes,
};
