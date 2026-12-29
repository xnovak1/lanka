import type { ItemType } from '../../../shared/items/catalogue.ts';
import { drawBlock } from './drawBlock.ts';
import { drawBomb } from './drawBomb.ts';
import { drawFireplace } from './drawFireplace.ts';
import type { Drawing } from './Drawing.ts';
import { drawPlank } from './drawPlank.ts';
import { drawSaw } from './drawSaw.ts';
import { drawSpikes } from './drawSpikes.ts';

/** What every type of Item looks like, in alphabetical order. */
export const DRAWINGS: Record<ItemType, Drawing> = {
  block: drawBlock,
  bomb: drawBomb,
  fireplace: drawFireplace,
  plank: drawPlank,
  saw: drawSaw,
  spikes: drawSpikes,
};
