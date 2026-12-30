import { CELL_SIZE } from '../cells.ts';
import { bake, clearTape, crayon, handCut, paper, rounded, still } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;

/** Three lolly sticks, taped together. */
export const drawPlank: Drawing = (scene, figure) => {
  const key = bake(scene, 'plank', WIDTH, CELL_SIZE, (ctx) => {
    paper(ctx, handCut(rounded(0, 0, WIDTH, CELL_SIZE, 3), 9, 0.6), { fill: '#a9713a', rimWidth: 0.8, rim: '#c99659' });
    ['#efc98d', '#e6b974', '#f2d09a'].forEach((fill, i) => {
      const y = i * 10.6 + 0.2;
      paper(ctx, rounded(0.3, y, WIDTH - 0.6, 10.4, 4.6), { fill, shadow: 0.8, rim: '#fbe6bd', rimWidth: 1 });
      crayon(ctx, [[14 + i * 9, y + 4], [44 + i * 6, y + 5.5]], '#b98544', 0.9, i + 1);
      crayon(ctx, [[58 - i * 5, y + 6.5], [84, y + 5.5]], '#b98544', 0.9, i + 5);
    });
    clearTape(ctx, 20, 16, 34, 10, Math.PI / 2 + 0.06);
    clearTape(ctx, WIDTH - 20, 16, 34, 10, Math.PI / 2 - 0.05);
  });
  still(scene, figure, key);
};
