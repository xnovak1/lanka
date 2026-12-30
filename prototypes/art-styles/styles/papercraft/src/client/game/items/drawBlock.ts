import { CELL_SIZE } from '../cells.ts';
import { bake, handCut, line, paper, rect, still, trace } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

/** A box folded from blue paper, with a stitched edge. */
export const drawBlock: Drawing = (scene, figure) => {
  const key = bake(scene, 'block', CELL_SIZE, CELL_SIZE, (ctx) => {
    paper(ctx, handCut(rect(0, 0, 32, 32), 4, 0.8), {
      fill: '#7f8fc4',
      inside() {
        const fold = (points: readonly (readonly [number, number])[], color: string) => {
          trace(ctx, points);
          ctx.fillStyle = color;
          ctx.fill();
        };
        fold([[0, 0], [32, 0], [16, 16]], '#a9b6e0');
        fold([[0, 0], [16, 16], [0, 32]], '#93a2d3');
        fold([[0, 32], [16, 16], [32, 32]], '#6777ad');
        line(ctx, [[0, 0], [32, 32]], 'rgb(255 255 255 / 45%)', 0.8);
        line(ctx, [[32, 0], [0, 32]], 'rgb(255 255 255 / 45%)', 0.8);
        line(ctx, [[5, 5], [27, 5], [27, 27], [5, 27], [5, 5]], '#f4f1ff', 1.3, [3, 3.3]);
      },
    });
    paper(ctx, rect(11, 11, 10, 10), { fill: '#c5cff0', shadow: 1, rimWidth: 0.8 });
  });
  still(scene, figure, key);
};
