import { CRUMBLING_PLATFORM_STEPS, type SteppedOn } from '../../../shared/items/definitions/crumblingPlatform.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, crayon, CutOut, liftIn, line, paper, type Point } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const PIECES = 3;
const PIECE_WIDTH = (2 * CELL_SIZE) / PIECES;
/** How long the pieces fall before they are gone. */
const FALLING_STEPS = 35;

/** A sheet of brittle paper, torn in three. It shakes once somebody has stepped on it, and then falls. */
export const drawCrumblingPlatform: Drawing = (scene, figure) => {
  const lift = liftIn(figure);
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    const key = bake(scene, `crumbling-${index}`, PIECE_WIDTH, CELL_SIZE, (ctx) => {
      // Neighbours are torn along the same line, with a gap between them.
      const tear = (at: number) => (at % PIECES === 0 ? [0, 0, 0, 0, 0] : at === 1 ? [0, 3, -2.5, 3, -1] : [1, -3, 2, -3, 1.5]);
      const right = tear(index + 1).map((by, i): Point => [PIECE_WIDTH - (index === PIECES - 1 ? 0 : 1) + by, i * 8]);
      const left = tear(index).map((by, i): Point => [(index === 0 ? 0 : 1) + by, i * 8]).reverse();
      paper(ctx, [...right, ...left], { fill: ['#e59a7c', '#dd8d70', '#e8a287'][index]!, rim: '#fff0e2', rimWidth: 2, light: 0.2 });
      const x = PIECE_WIDTH / 2;
      crayon(ctx, [[x - 2, 3], [x + 2 - index, 11], [x - 3 + index, 18], [x + 1, 28]], '#7c3f2c', 1.8, index + 1);
      crayon(ctx, [[x + 2 - index, 11], [x + 6, 14]], '#7c3f2c', 1.4, index + 4);
      line(ctx, [[2, 5.5], [PIECE_WIDTH - 2, 5.5]], '#7c3f2c', 1.2, [0.1, 3.6]);
    });
    return new CutOut(scene, figure, key, lift, PIECE_WIDTH / 2, CELL_SIZE / 2);
  });

  return ({ step, state }) => {
    const steppedOn = state as SteppedOn;
    // Between two states, the step can be a little earlier than the one it remembers.
    const age = steppedOn === null ? 0 : Math.max(0, step - steppedOn);
    const fallen = Math.max(0, age - CRUMBLING_PLATFORM_STEPS);
    const shake = fallen > 0 ? 0 : (2.5 * age) / CRUMBLING_PLATFORM_STEPS + (age > 0 ? 1.5 : 0);
    pieces.forEach((piece, index) => {
      const side = index - (PIECES - 1) / 2;
      // Paper flutters as it falls.
      const flutter = Math.sin(fallen * 0.25 + index) * Math.min(6, fallen * 0.4);
      piece
        .place(
          (index + 0.5) * PIECE_WIDTH + Math.sin(age * 1.9 + index * 2) * shake + side * fallen * 0.5 + flutter,
          CELL_SIZE / 2 + Math.cos(age * 2.3 + index) * shake * 0.6 + fallen * fallen * 0.09,
        )
        .turn((side * fallen * 3 + flutter * 3) * (Math.PI / 180))
        .fade(Math.max(0, 1 - fallen / FALLING_STEPS));
    });
  };
};
