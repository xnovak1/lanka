import { CELL_SIZE } from '../cells.ts';
import { bake, dangerTape, line, paper, still, trace } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const POINTS = 3;
const BASE = 7;

/** Folded silver points with red tips, held by a strip of danger tape. */
export const drawSpikes: Drawing = (scene, figure) => {
  const key = bake(scene, 'spikes', CELL_SIZE, CELL_SIZE, (ctx) => {
    const width = CELL_SIZE / POINTS;
    for (let i = 0; i < POINTS; i++) {
      const [left, middle, right] = [i * width, (i + 0.5) * width, (i + 1) * width];
      const bottom = CELL_SIZE - 2;
      paper(ctx, [[middle, 2], [right, bottom], [left, bottom]], {
        fill: '#f3f1f0',
        rim: '#6d6a80',
        rimWidth: 0.6,
        shadow: 1,
        inside() {
          // Folded in the middle, so that one half is in the shade.
          trace(ctx, [[middle, 2], [right, bottom], [middle, bottom]]);
          ctx.fillStyle = '#a9a8bb';
          ctx.fill();
          ctx.fillStyle = '#d8324a';
          ctx.fillRect(left, 0, width / 2, 17);
          ctx.fillStyle = '#a81f38';
          ctx.fillRect(middle, 0, width / 2, 17);
        },
      });
      line(ctx, [[middle, 5], [middle, bottom]], 'rgb(255 255 255 / 45%)', 0.6);
    }
    dangerTape(ctx, 0, CELL_SIZE - BASE, CELL_SIZE, BASE);
  });
  still(scene, figure, key);
};
