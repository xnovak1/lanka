import { CELL_SIZE } from '../cells.ts';
import { baked, css, mix, tube, GLASS } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const COLOR = 0xf4f1ff;

/** A round flask with a white ring, and a fuse with a burning end. */
export const drawBomb: Drawing = (scene, figure) => {
  figure.add(
    baked(scene, 'item-bomb', CELL_SIZE, CELL_SIZE, (ctx) => {
      const [x, y] = [14, 19.5];
      const fill = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 12);
      fill.addColorStop(0, css(mix(GLASS, COLOR, 0.6)));
      fill.addColorStop(0.5, css(mix(GLASS, COLOR, 0.2)));
      fill.addColorStop(1, css(GLASS));
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, 7);
      ctx.fill();
      tube(ctx, COLOR, `M${x + 6} ${y - 8.4}A10.3 10.3 0 1 1 ${x + 3} ${y - 9.8}`, { width: 2.8, glow: 8 });
      tube(ctx, 0xffc53d, `M${x + 1.5} ${y - 6}L${x - 3.5} ${y + 1}H${x + 3}L${x - 1.5} ${y + 7}`, { width: 2.2, glow: 4 });
      tube(ctx, 0xb98a4a, `M${x + 6} ${y - 9}Q${x + 7} ${y - 14} ${x + 12} ${y - 13}`, { width: 2, glow: 2 });
      tube(ctx, 0xffc53d, 'M27 1.5V10.5M22.5 6H31.5M24 3L30 9M30 3L24 9', { width: 1.7, glow: 8 });
    }),
  );
};
