import { movingPlatformOffset } from '../../../shared/items/definitions/movingPlatform.ts';
import { MOVING_PLATFORM_TRAVEL } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, CutOut, handCut, liftIn, line, paper, rect, still } from '../paper.ts';
import type { Drawing } from './Drawing.ts';
import { rail } from './rail.ts';

const WIDTH = 2 * CELL_SIZE;

/** A matchbox with an arrow each way, on a string that shows how far it goes. */
export const drawMovingPlatform: Drawing = (scene, figure) => {
  still(scene, figure, rail(scene, 'platform-rail', WIDTH / 2, WIDTH / 2 + MOVING_PLATFORM_TRAVEL * CELL_SIZE, ['#8a7a68', '#d9ccb4']));
  const key = bake(scene, 'matchbox', WIDTH, CELL_SIZE, (ctx) => {
    paper(ctx, handCut(rect(0, 0, WIDTH, CELL_SIZE), 21, 0.7), {
      fill: '#f3b52f',
      inside() {
        // Where matches are struck.
        ctx.fillStyle = '#7a4b34';
        ctx.fillRect(0, 0, WIDTH, 6);
        ctx.fillRect(0, CELL_SIZE - 6, WIDTH, 6);
        for (let x = 3; x < WIDTH; x += 4) line(ctx, [[x, 3], [x, 3.1]], '#a87455', 1.2);
        for (let x = 5; x < WIDTH; x += 4) line(ctx, [[x, 29], [x, 29.1]], '#a87455', 1.2);
      },
    });
    paper(ctx, [[8, 16], [18, 8.5], [18, 13], [27, 13], [27, 19], [18, 19], [18, 23.5]], { fill: '#fffaf0', shadow: 1.2, rimWidth: 0 });
    paper(ctx, [[56, 16], [46, 23.5], [46, 19], [37, 19], [37, 13], [46, 13], [46, 8.5]], { fill: '#fffaf0', shadow: 1.2, rimWidth: 0 });
  });
  const cart = new CutOut(scene, figure, key, liftIn(figure, 4));
  return ({ step }) => {
    cart.place(movingPlatformOffset(step) * CELL_SIZE, 0);
  };
};
