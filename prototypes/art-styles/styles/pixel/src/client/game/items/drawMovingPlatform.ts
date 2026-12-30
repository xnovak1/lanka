import { movingPlatformOffset } from '../../../shared/items/definitions/movingPlatform.ts';
import { MOVING_PLATFORM_TRAVEL } from '../../../shared/simulation/tuning.ts';
import { CELL, CELL_SIZE } from '../cells.ts';
import { picture, snap, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';
import { paintBoard } from './wood.ts';

const WIDTH = 2 * CELL;
const LENGTH = MOVING_PLATFORM_TRAVEL * CELL;
const ARROW = ['...G', '..GG', '.GGG', 'GGGG', '.GGG', '..GG', '...G'];

/** A wooden lift in a brass frame with an arrow each way, on a chain that shows how far it goes. */
export const drawMovingPlatform: Drawing = (scene, figure) => {
  const chain = texture(scene, 'chain', LENGTH + 10, 9, (art) => {
    for (let x = 4; x < LENGTH + 6; x++) {
      const link = x % 6;
      if (link < 4) for (const y of link === 0 || link === 3 ? [4] : [3, 5]) art.dot(x, y, P.stone2);
      else art.dot(x, 4, P.stone1);
    }
    for (const x of [1, LENGTH + 2]) art.rows(['.333.', '32223', '32.23', '32221', '.311.'], { 3: P.wood4, 2: P.wood3, 1: P.wood2 }, x + 1, 2);
    art.outline(P.ink);
  });
  const cart = texture(scene, 'lift', WIDTH, CELL, (art) => {
    paintBoard(art, 1, 3, WIDTH - 2, 5, 5);
    paintBoard(art, 1, 8, WIDTH - 2, 5, 6);
    // Brass along the top and the bottom, and around the ends.
    for (let x = 1; x < WIDTH - 1; x++) {
      art.dot(x, 1, P.ember5);
      art.dot(x, 2, P.gold);
      art.dot(x, 3, 0xb06a2c);
      art.dot(x, CELL - 3, P.gold);
      art.dot(x, CELL - 2, 0xb06a2c);
    }
    for (const x of [1, WIDTH - 4]) {
      art.rect(x, 2, 3, CELL - 4, P.gold);
      art.rect(x + 2, 3, 1, CELL - 5, 0xb06a2c);
      art.dot(x + 1, 7, P.ink);
      art.dot(x + 1, 8, P.ink);
    }
    art.rows(ARROW, { G: P.ink }, 7, 5);
    art.rows(ARROW.map((row) => [...row].reverse().join('')), { G: P.ink }, WIDTH - 11, 5);
    // A blue gem in the middle.
    art.rows(['.KKKK.', 'KWIIIK', 'KIIIOK', 'KIIIOK', 'KIOOOK', '.KKKK.'], { K: P.ink, W: P.white, I: P.ice1, O: P.ice0 }, 13, 5);
    art.outline(P.ink);
  });
  const lift = picture(scene, cart);
  figure.add([picture(scene, chain, CELL - 5, 4), lift]);
  return ({ step }) => lift.setX(snap(movingPlatformOffset(step) * CELL_SIZE));
};
