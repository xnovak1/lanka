import { CELL_SIZE, DANGER } from '../cells.ts';
import { baked, clip, css, dangerPlate, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const POINTS = 3;
const BASE = 6;
const TOP = 4;

/** One red tube bent into sharp points, on a striped plate. */
export const drawSpikes: Drawing = (scene, figure) => {
  figure.add(
    baked(scene, 'item-spikes', CELL_SIZE, CELL_SIZE, (ctx) => {
      const width = (CELL_SIZE - 5) / POINTS;
      const bottom = CELL_SIZE - BASE - 1;
      const points = new Path2D(`M2.5 ${bottom}`);
      for (let i = 0; i < POINTS; i++) {
        points.lineTo(2.5 + (i + 0.5) * width, TOP);
        points.lineTo(2.5 + (i + 1) * width, bottom);
      }
      const fill = ctx.createLinearGradient(0, TOP, 0, bottom);
      fill.addColorStop(0, css(0xffd9dd));
      fill.addColorStop(0.45, css(DANGER, 0.75));
      fill.addColorStop(1, css(0x4a0614));
      ctx.fillStyle = fill;
      ctx.fill(points);
      tube(ctx, DANGER, points, { width: 2.4, glow: 8 });
      dangerPlate(ctx, DANGER, 0, CELL_SIZE - BASE, CELL_SIZE, BASE);
      clip(ctx, 2.5, bottom + 1, 3, 5);
      clip(ctx, CELL_SIZE - 2.5, bottom + 1, 3, 5);
    }),
  );
};
