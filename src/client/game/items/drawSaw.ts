import { SAW_TRACK, sawAt } from '../../../shared/items/definitions/saw.ts';
import { CELL, CELL_SIZE, PIXEL } from '../cells.ts';
import { frames, picture, snap, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const TEETH = 8;
/** Frames until the next tooth is where the one before was. */
const FRAMES = 4;
const STEPS_PER_FRAME = 2;
const SIZE = 19;
const LENGTH = (SAW_TRACK - 1) * CELL;

/** A steel blade with a red hub, on an iron rail that shows how far it goes. */
export const drawSaw: Drawing = (scene, figure) => {
  const rail = texture(scene, 'saw-rail', LENGTH + 9, 9, (art) => {
    for (let x = 4; x < LENGTH + 5; x++) {
      art.dot(x, 3, P.stone2);
      art.dot(x, 4, x % 8 < 4 ? P.blood : P.stone0);
      art.dot(x, 5, P.stone1);
    }
    for (const x of [1, LENGTH + 3]) art.rows(['.333.', '32221', '32K21', '32221', '.111.'], { 3: P.stone3, 2: P.stone2, 1: P.stone1, K: P.ink }, x, 2);
    art.outline(P.ink);
  });
  const blades = frames(scene, 'saw', FRAMES, SIZE, SIZE, (art, frame) => {
    const middle = (SIZE - 1) / 2;
    art.fill((x, y) => {
      const [dx, dy] = [x - middle, y - middle];
      const distance = Math.hypot(dx, dy);
      const turn = (Math.atan2(dy, dx) / (2 * Math.PI)) * TEETH - frame / FRAMES + TEETH;
      // Every tooth rises slowly and drops at once.
      const tip = 5.4 + (turn % 1) * 3;
      if (distance > tip) return undefined;
      if (distance < 1.2) return P.ink;
      if (distance < 2.3) return P.dangerLight;
      if (distance < 4) return P.danger;
      if (distance > 5.6) return P.stone4;
      const light = -(dx + dy) / distance;
      return light > 0.7 ? P.stone4 : light < -0.7 ? P.stone2 : P.stone3;
    });
    art.outline(P.ink);
  });
  const blade = picture(scene, blades[0]!, 0, (CELL - SIZE) / 2 - 0.5);
  figure.add([picture(scene, rail, CELL / 2 - 4, CELL / 2 - 5), blade]);

  return ({ step }) => {
    blade
      .setTexture(blades[Math.floor(step / STEPS_PER_FRAME) % FRAMES]!)
      .setX(snap(sawAt(step) * CELL_SIZE) - ((SIZE + 1) / 2) * PIXEL);
  };
};
