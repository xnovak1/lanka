import { FLAME_LENGTH, isBurning, NOZZLE } from '../../../shared/items/definitions/flamethrower.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { FLAME_WIDTH, flameFrame, flameFrames } from '../pixels/fire.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const BOTTOM = 2 * CELL;
const LENGTH = FLAME_LENGTH * CELL;

/** With its outline, as high as the solid part. */
const BODY = [
  '...33333332...',
  '...1RRRRRR0...',
  '3RRSSRRSSRRSS1',
  '3RSSRRSSRRSSR1',
  '12222222222220',
  '11111111111110',
];

/** A steel nozzle on a striped base. It is either off, or shoots flames as far as they kill. */
export const drawFlamethrower: Drawing = (scene, figure) => {
  const flames = flameFrames(scene, LENGTH);
  const body = texture(scene, 'flamethrower', CELL, BODY.length + 2, (art) => {
    art.rows(BODY, { 0: P.stone0, 1: P.stone1, 2: P.stone2, 3: P.stone3, R: P.danger, S: P.stone4 }, 1, 1);
    art.outline(P.ink);
  });
  const jet = picture(scene, flames[0]!, (CELL - FLAME_WIDTH) / 2, NOZZLE * CELL - LENGTH);
  figure.add([jet, picture(scene, body, 0, BOTTOM - BODY.length - 2)]);

  return ({ step }) => {
    jet.setVisible(isBurning(step)).setTexture(flames[flameFrame(step)]!);
  };
};
