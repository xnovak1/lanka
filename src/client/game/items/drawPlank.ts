import { PLANK_LENGTH } from '../../../shared/items/definitions/plank.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';
import { paintBoard, paintNail } from './wood.ts';

const WIDTH = PLANK_LENGTH * CELL;

/** Two boards tied together with rope. */
export const drawPlank: Drawing = (scene, figure) => {
  const key = texture(scene, 'plank', WIDTH, CELL, (art) => {
    art.rect(1, 1, WIDTH - 2, CELL - 2, P.wood0);
    paintBoard(art, 1, 1, WIDTH - 2, 7, 1);
    paintBoard(art, 1, 9, WIDTH - 2, 6, 2);
    // A knot in the wood.
    art.rows(['.11.', '1221', '.11.'], { 1: P.wood1, 2: P.wood0 }, 21, 3);
    for (const x of [8, WIDTH - 13]) {
      for (let y = 1; y < CELL - 1; y++) {
        for (let i = 0; i < 5; i++) art.dot(x + i, y, i === 4 ? P.wood1 : (y + i) % 3 === 0 ? 0xc8a077 : P.cream);
      }
    }
    for (const x of [3, WIDTH - 5]) for (const y of [3, 11]) paintNail(art, x, y);
    art.outline(P.ink);
  });
  figure.add(picture(scene, key));
};
