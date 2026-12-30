import { CELL } from '../cells.ts';
import { chance, dither, picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const RUNE = ['.222.', '2...2', '2.2.2', '2...2', '.222.'];

/** A carved stone, unlike the earth and grass of the Map. */
export const drawBlock: Drawing = (scene, figure) => {
  const key = texture(scene, 'block', CELL, CELL, (art) => {
    const last = CELL - 1;
    art.fill((x, y) => {
      const edge = Math.min(x, y, last - x, last - y);
      if (edge === 0) return P.ink;
      if (edge <= 2) {
        // A frame that catches the light at the top left.
        const isLight = x + y < last;
        return edge === 1 ? (isLight ? P.stone4 : P.stone1) : isLight ? P.stone3 : P.stone1;
      }
      if (edge === 3) return x + y < last ? P.stone1 : P.stone3;
      return chance(x >> 1, y) < 0.15 ? P.stone1 : dither(x, y, (x + y) / 40) ? P.stone1 : P.stone2;
    });
    art.rows(RUNE, { 2: P.stone0 }, 5, 5);
    art.rows(RUNE, { 2: P.stone3 }, 6, 6);
    art.rows(RUNE, { 2: P.stone0 }, 5, 5);
    for (const [x, y] of [[0, 0], [last, 0], [0, last], [last, last]] as const) art.erase(x, y);
  });
  figure.add(picture(scene, key));
};
