import { STAIRS, STAIRS_SIZE } from '../../../shared/items/definitions/stairs.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';
import { paintBoard, paintNail } from './wood.ts';

const SIZE = STAIRS_SIZE * CELL;

/** Wooden steps with a light tread each, and nothing below them. */
export const drawStairs: Drawing = (scene, figure) => {
  const key = texture(scene, 'stairs', SIZE, SIZE, (art) => {
    const step = SIZE / STAIRS.length;
    // One board for each step from the top. It reaches back below the next one, which carries that.
    STAIRS.forEach((_, row) => {
      const [left, top] = [SIZE - (row + 1) * step, row * step];
      const width = Math.min(2 * step, SIZE - left);
      paintBoard(art, left + 1, top + 1, width - 2, step - 1, row + 3);
      // The seam to the board above, and the tread.
      if (row > 0) art.rect(left + step, top, step - 1, 1, P.wood0);
      art.rect(left + 1, top + 1, step - 1, 1, P.wood4);
      art.rect(left + 1, top + 2, step - 1, 1, P.wood3);
      // The bottom stays inside the cells, for the line around it.
      for (let x = left; x < left + width; x++) art.erase(x, top + step - 1);
      if (row % 2 === 1) paintNail(art, left + step + 2, top + 3);
    });
    art.outline(P.ink);
  });
  figure.add(picture(scene, key));
};
