import { CELL_SIZE } from '../cells.ts';
import { baked, clip, css, glass, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const COLOR = 0x9db4ff;

/** A glass brick with a tube around it. */
export const drawBlock: Drawing = (scene, figure) => {
  figure.add(
    baked(scene, 'item-block', CELL_SIZE, CELL_SIZE, (ctx) => {
      glass(ctx, COLOR, 0, 0, CELL_SIZE, CELL_SIZE);
      ctx.fillStyle = css(0xffffff, 0.13);
      ctx.fill(new Path2D('M8 24L20 8h5L13 24z'));
      tube(ctx, COLOR, 'M7 2.5H25Q29.5 2.5 29.5 7V25Q29.5 29.5 25 29.5H7Q2.5 29.5 2.5 25V7Q2.5 2.5 7 2.5', { width: 3 });
      tube(ctx, COLOR, 'M10 10h4M10 10v4M22 22h-4M22 22v-4', { width: 1.8, glow: 3, power: 0.8 });
      clip(ctx, 16, 2.7, 5, 4);
      clip(ctx, 16, 29.3, 5, 4);
    }),
  );
};
