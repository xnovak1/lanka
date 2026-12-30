import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const SPIKE = ['..R..', '..R..', '.rR..', '.rRR.', '.rRR.', '.42R.', '.432.', '.432.', '44321', '44321', '44321'];

/** Three steel points with bloody tips, on a base with warning stripes. */
export const drawSpikes: Drawing = (scene, figure) => {
  const key = texture(scene, 'spikes', CELL, CELL, (art) => {
    for (const x of [0, 5, 10]) {
      art.rows(SPIKE, { R: P.danger, r: P.dangerLight, 4: P.stone4, 3: P.stone3, 2: P.stone2, 1: P.stone1 }, x + (x === 10 ? 1 : 0), x === 5 ? 1 : 2);
    }
    art.outline(P.ink);
    for (let x = 0; x < CELL; x++) {
      for (let y = 12; y < CELL; y++) {
        const isEdge = y === 12 || y === CELL - 1 || x === 0 || x === CELL - 1;
        art.dot(x, y, isEdge ? P.ink : (x + y) % 6 < 3 ? P.danger : y === 13 ? P.stone4 : P.stone3);
      }
    }
  });
  figure.add(picture(scene, key));
};
