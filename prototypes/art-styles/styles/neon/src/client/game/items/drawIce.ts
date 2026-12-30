import { CELL_SIZE } from '../cells.ts';
import { baked, css, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;
const COLOR = 0x8fe6ff;

/** Frosted glass, bright all through, with a wet white top and snowflakes. */
export const drawIce: Drawing = (scene, figure) => {
  figure.add(
    baked(scene, 'item-ice', WIDTH, CELL_SIZE, (ctx) => {
      const fill = ctx.createLinearGradient(0, 0, 0, CELL_SIZE);
      fill.addColorStop(0, css(0xc9f4ff));
      fill.addColorStop(0.3, css(0x4aa6cc));
      fill.addColorStop(1, css(0x17526f));
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(0, 0, WIDTH, CELL_SIZE, 3);
      ctx.fill();
      ctx.fillStyle = css(0xffffff, 0.22);
      ctx.fill(new Path2D('M22 30L40 6h7L29 30zM70 30L86 8h3L73 30z'));
      tube(ctx, COLOR, `M2 29.5V4M${WIDTH - 2} 29.5V4M2 30H${WIDTH - 2}`, { width: 2, glow: 5, power: 0.7 });
      tube(ctx, 0xe6fbff, `M4 2.6H${WIDTH - 4}`, { width: 5, glow: 11 });
      for (const [x, y, size] of [
        [15, 18, 6.5],
        [55, 18.5, 7.5],
      ] as const) {
        const flake = new Path2D();
        for (let arm = 0; arm < 3; arm++) {
          const [dx, dy] = [Math.cos((arm * Math.PI) / 3) * size, Math.sin((arm * Math.PI) / 3) * size];
          flake.moveTo(x - dx, y - dy);
          flake.lineTo(x + dx, y + dy);
        }
        tube(ctx, 0xdff8ff, flake, { width: 1.8, glow: 3 });
      }
    }),
  );
};
