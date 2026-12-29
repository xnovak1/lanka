import type { ItemType } from '../../../shared/items/catalogue.ts';
import { drawBlock } from './drawBlock.ts';
import type { Drawing } from './Drawing.ts';
import { drawFan } from './drawFan.ts';
import { drawIce } from './drawIce.ts';
import { drawPlank } from './drawPlank.ts';
import { drawSpikes } from './drawSpikes.ts';
import { drawSpring } from './drawSpring.ts';

/** What every type of Item looks like, in alphabetical order. */
export const DRAWINGS: Record<ItemType, Drawing> = {
  block: drawBlock,
  fan: drawFan,
  ice: drawIce,
  plank: drawPlank,
  spikes: drawSpikes,
  spring: drawSpring,
};
