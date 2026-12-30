import { bake, disc, line, paper, star, still } from '../paper.ts';
import { CELL_SIZE } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

/** A round bomb of black card, with a fuse of string and a spark of yellow paper. */
export const drawBomb: Drawing = (scene, figure) => {
  const key = bake(scene, 'bomb', CELL_SIZE, CELL_SIZE, (ctx) => {
    line(ctx, [[19, 10], [21, 6], [25, 6]], '#7c5a34', 3.2);
    line(ctx, [[19, 10], [21, 6], [25, 6]], '#e2c08c', 1.8, [1, 2.6]);
    paper(ctx, [[14, 6], [21, 9], [18.5, 14], [12, 11]], { fill: '#565067', rimWidth: 0.9 });
    paper(ctx, disc(14, 19.5, 12.2, 12.2, 26), { fill: '#322e42', rimWidth: 1.5, light: 0.3 });
    paper(ctx, disc(9.5, 14.5, 3.4, 2.4, 12), { fill: '#fffaf0', rimWidth: 0 });
    line(ctx, [[8, 23], [11, 27], [16, 28.5]], 'rgb(255 255 255 / 45%)', 1.1, [2, 2.6]);
    paper(ctx, star(26, 6, 8, 3, 6), { fill: '#ff9d2e', rimWidth: 0.8, shadow: 0.8 });
    paper(ctx, star(26, 6, 6, 1.6, 3.4), { fill: '#fff0a0', rimWidth: 0 });
  });
  still(scene, figure, key);
};
