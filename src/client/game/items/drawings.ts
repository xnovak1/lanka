import type { ItemType } from '../../../shared/items/catalogue.ts';
import { drawBlock } from './drawBlock.ts';
import { drawCrumblingPlatform } from './drawCrumblingPlatform.ts';
import { drawFireplace } from './drawFireplace.ts';
import type { Drawing } from './Drawing.ts';
import { drawMovingPlatform } from './drawMovingPlatform.ts';
import { drawPlank } from './drawPlank.ts';
import { drawSaw } from './drawSaw.ts';
import { drawSpikes } from './drawSpikes.ts';

/** What every type of Item looks like, in alphabetical order. */
export const DRAWINGS: Record<ItemType, Drawing> = {
  block: drawBlock,
  crumblingPlatform: drawCrumblingPlatform,
  fireplace: drawFireplace,
  movingPlatform: drawMovingPlatform,
  plank: drawPlank,
  saw: drawSaw,
  spikes: drawSpikes,
};
