import type Phaser from 'phaser';
import { CELL, PIXEL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

/** Pixels from the top of the cell to the pad, at rest and just after a launch. */
const REST = 3;
const STRETCHED = -7;
/** Steps until it is back at rest. */
const RECOIL = 24;
/** Room above the cell. */
const ABOVE = 8;

/** A steel coil below a violet pad. It shoots out when somebody touches it. */
export const drawSpring: Drawing = (scene, figure) => {
  const image = picture(scene, springPicture(scene, REST), 0, -ABOVE);
  figure.add(image);
  return ({ step, state }) => {
    const touchedAt = state as number | null;
    const age = touchedAt === null ? RECOIL : Math.min(RECOIL, Math.max(0, step - touchedAt));
    const pad = Math.round(REST + (STRETCHED - REST) * (1 - age / RECOIL) ** 2);
    image.setTexture(springPicture(scene, pad)).setY(-ABOVE * PIXEL);
  };
};

function springPicture(scene: Phaser.Scene, pad: number): string {
  return texture(scene, `spring-${pad}`, CELL, CELL + ABOVE, (art) => {
    const [top, bottom] = [ABOVE + pad + 5, ABOVE + CELL - 3];
    // Wire going from side to side, which gets steeper as it stretches.
    const across = (y: number) => {
      const turn = ((y - top) / (bottom - top)) * 3;
      const part = turn % 1;
      return Math.round(2 + (Math.floor(turn) % 2 === 0 ? part : 1 - part) * 10);
    };
    for (let y = top; y < bottom; y++) {
      const [from, to] = [across(y), across(Math.min(bottom - 0.01, y + 0.99))];
      const left = Math.min(from, to);
      const width = Math.max(from, to) - left + 2;
      art.rect(left, y, width, 1, P.stone4);
      art.rect(left + width - 2, y, 2, 1, P.stone2);
    }
    art.rect(1, bottom, CELL - 2, 2, P.violet0);
    art.rect(1, bottom, CELL - 2, 1, P.violet1);
    art.rect(2, ABOVE + pad, CELL - 4, 1, P.violet2);
    art.rect(1, ABOVE + pad + 1, CELL - 2, 2, P.violet1);
    art.rect(1, ABOVE + pad + 3, CELL - 2, 1, P.violet0);
    // An arrow in the direction it launches.
    for (const x of [5, 9]) art.rows(['.W', 'W.W'].map((row) => row.padEnd(3, '.')), { W: P.white }, x - 1, ABOVE + pad + 1);
    art.outline(P.ink);
  });
}
