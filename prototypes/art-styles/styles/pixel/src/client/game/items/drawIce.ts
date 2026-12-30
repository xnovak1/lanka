import { CELL } from '../cells.ts';
import { chance, dither, picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL;
/** A star that twinkles. */
const GLINT = ['..W..', '..W..', 'WWWWW', '..W..', '..W..'];

/** A clear slab with a polished top and light running through it. */
export const drawIce: Drawing = (scene, figure) => {
  const key = texture(scene, 'ice', WIDTH, CELL, (art) => {
    for (let y = 1; y < CELL - 1; y++) {
      for (let x = 1; x < WIDTH - 1; x++) {
        const slant = (x + y) % 26;
        const color =
          y === 1
            ? P.white
            : y <= 3 + (chance(x >> 1, 2) < 0.4 ? 1 : 0)
              ? P.ice3
              : slant < 5 || (slant > 7 && slant < 10)
                ? P.ice3
                : dither(x, y, (y - 4) / 12) ? P.ice1 : P.ice2;
        art.dot(x, y, y === CELL - 2 || x === WIDTH - 2 ? P.ice0 : color);
      }
    }
    // Cracks deep inside.
    for (const [x, y] of [[13, 7], [14, 8], [14, 9], [15, 10], [16, 10], [35, 6], [34, 7], [34, 8], [33, 9], [35, 9], [36, 10]] as const) {
      art.dot(x, y, P.ice0);
      art.dot(x + 1, y, P.white);
    }
    art.rows(GLINT, { W: P.white }, 4, 5);
    art.rows(GLINT, { W: P.white }, 40, 8);
    art.outline(0x1d3f7c);
  });
  figure.add(picture(scene, key));
};
