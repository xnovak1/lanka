import { CELL_SIZE } from '../cells.ts';
import { baked, clip, glass, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;
const COLOR = 0xffb347;

/** A long sign without letters: a frame of amber tubes with two bars. */
export const drawPlank: Drawing = (scene, figure) => {
  figure.add(
    baked(scene, 'item-plank', WIDTH, CELL_SIZE, (ctx) => {
      glass(ctx, COLOR, 0, 0, WIDTH, CELL_SIZE);
      tube(ctx, COLOR, `M7 2.5H${WIDTH - 7}Q${WIDTH - 2.5} 2.5 ${WIDTH - 2.5} 7V25Q${WIDTH - 2.5} 29.5 ${WIDTH - 7} 29.5H7Q2.5 29.5 2.5 25V7Q2.5 2.5 7 2.5`);
      tube(ctx, COLOR, 'M14 12.5H58M66 12.5H82M14 20H34M42 20H82', { width: 2, glow: 5, power: 0.8 });
      for (const x of [24, WIDTH - 24]) for (const y of [2.7, 29.3]) clip(ctx, x, y, 5, 4);
    }),
  );
};
