import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

/** A glass prism in a brass frame. Its long side is the mirror. */
export const drawMirror: Drawing = (scene, figure) => {
  const last = CELL - 1;
  const key = texture(scene, 'mirror', CELL, CELL, (art) => {
    art.fill((x, y) => {
      /** How many pixels it is behind the glass. */
      const depth = x + y - last;
      if (depth < 0) return undefined;
      if (depth === 0) return P.ink;
      if (x === last || y === last) return P.ink;
      if (depth <= 2) return P.white;
      if (depth === 3) return P.ice2;
      if (x === last - 1 || y === last - 1) return x === last - 1 ? P.gold : 0xb06a2c;
      // Two bands of light across the glass.
      const band = x - y + 20;
      return band % 11 < 2 || band % 11 === 4 ? P.ice3 : depth < 8 ? P.ice1 : P.ice0;
    });
  });
  figure.add(picture(scene, key));
};
