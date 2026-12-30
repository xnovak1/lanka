import type { ItemType } from '../../../shared/items/catalogue.ts';
import { drawAxe } from './drawAxe.ts';
import { drawBlock } from './drawBlock.ts';
import { drawBomb } from './drawBomb.ts';
import { drawConveyorBelt } from './drawConveyorBelt.ts';
import { drawCrumblingPlatform } from './drawCrumblingPlatform.ts';
import type { Drawing } from './Drawing.ts';
import { drawFan } from './drawFan.ts';
import { drawFlamethrower } from './drawFlamethrower.ts';
import { drawHoney, drawIce } from './drawCoatings.ts';
import { drawLaser } from './drawLaser.ts';
import { drawMirror } from './drawMirror.ts';
import { drawMovingPlatform } from './drawMovingPlatform.ts';
import { drawPlank } from './drawPlank.ts';
import { drawPortal } from './drawPortal.ts';
import { drawSaw } from './drawSaw.ts';
import { drawSpikes } from './drawSpikes.ts';
import { drawSpring } from './drawSpring.ts';
import { drawStairs } from './drawStairs.ts';

/** What every type of Item looks like, in alphabetical order. */
export const DRAWINGS: Record<ItemType, Drawing> = {
  axe: drawAxe,
  block: drawBlock,
  bomb: drawBomb,
  conveyorBelt: drawConveyorBelt,
  crumblingPlatform: drawCrumblingPlatform,
  fan: drawFan,
  flamethrower: drawFlamethrower,
  honey: drawHoney,
  ice: drawIce,
  laser: drawLaser,
  mirror: drawMirror,
  movingPlatform: drawMovingPlatform,
  plank: drawPlank,
  portal: drawPortal,
  saw: drawSaw,
  spikes: drawSpikes,
  spring: drawSpring,
  stairs: drawStairs,
};
