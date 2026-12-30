import { STAIRS } from '../../../shared/items/definitions/stairs.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';
import { paintBoard, paintNail } from './wood.ts';

const SIZE = 2 * CELL;

/** Wooden steps with a light tread each, on a closed side of boards. */
export const drawStairs: Drawing = (scene, figure) => {
  const key = texture(scene, 'stairs', SIZE, SIZE, (art) => {
    const step = SIZE / STAIRS.length;
    // Boards from the bottom to the top, each as long as the steps above it leave room for.
    STAIRS.forEach((_, row) => {
      const left = SIZE - (row + 1) * step;
      paintBoard(art, left + 1, row * step + 1, SIZE - left - 2, step, row + 3);
    });
    STAIRS.forEach((_, row) => {
      const [left, top] = [SIZE - (row + 1) * step, row * step];
      // The shadow that a tread throws, and the tread.
      art.rect(left + 1, top + 3, step - 1, 1, P.wood0);
      art.rect(left + 1, top + 1, step + (row === 0 ? -2 : 0), 1, P.wood4);
      art.rect(left + 1, top + 2, step + (row === 0 ? -2 : 0), 1, P.wood3);
    });
    for (const [x, y] of [[SIZE - 5, 5], [SIZE - 5, SIZE - 6], [5, SIZE - 5]] as const) paintNail(art, x, y);
    // The bottom and the right edge stay inside the cells.
    for (let i = 0; i < SIZE; i++) {
      art.erase(i, SIZE - 1);
      art.erase(SIZE - 1, i);
    }
    art.outline(P.ink);
  });
  figure.add(picture(scene, key));
};
