import type Phaser from 'phaser';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { CAMPFIRE, flameFrame, flameFrames, sparkPicture } from '../pixels/fire.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const BOTTOM = 2 * CELL;
/** Where the flames begin. */
const COALS = BOTTOM - 7;
const HEIGHT = COALS - 2;
const SPARKS = 5;

const BRAZIER = [
  '1211111111111211',
  '3333333333333332',
  'RRRSSSRRRSSSRRRS',
  'RRSSSRRRSSSRRRSS',
  '.12222222222221.',
  '..1111111111110.',
  '..12...11...12..',
  '.112..1111..112.',
];

/** An iron brazier with red stripes. It is cold while safe, glows and throws sparks as a warning, and then burns. */
export const drawFireplace: Drawing = (scene, figure) => {
  const shape = { ...CAMPFIRE, width: 15, height: HEIGHT };
  const { burning, trace } = flameFrames(scene, 'campfire', CELL + 4, HEIGHT + 2, shape);
  const pilot = flameFrames(scene, 'pilot', CELL, 10, { ...CAMPFIRE, width: 11, height: 9, sway: 1 }).burning;
  const coals = ([false, true] as const).map((isHot) => texture(scene, `brazier-${isHot}`, CELL, 10, (art) => {
    art.rows(BRAZIER, { 0: P.stone0, 1: P.stone0, 2: P.stone1, 3: P.stone2, R: P.danger, S: P.stone4 }, 0, 2);
    for (let x = 2; x < CELL - 2; x++) {
      if (x % 4 !== 0) art.dot(x, 1, isHot ? P.ember3 : P.earth0);
      art.dot(x, 2, isHot ? (x % 3 === 0 ? P.ember4 : P.ember2) : x % 3 === 0 ? P.stone0 : P.earth1);
    }
    for (let y = 2; y < 8; y++) for (const x of [0, CELL - 1]) if (art.has(x, y)) art.dot(x, y, P.ink);
    art.outline(P.ink);
  }));
  const flames = picture(scene, trace, -2, COALS - HEIGHT);
  const small = picture(scene, pilot[0]!, 0, COALS - 9);
  const brazier = picture(scene, coals[0]!, 0, BOTTOM - 10);
  const sparks = Array.from({ length: SPARKS }, () => picture(scene, sparkPicture(scene)));
  figure.add([flames, small, ...sparks, brazier]);

  return ({ step }) => {
    const fire = fireAt(step);
    flames.setTexture(fire === 'burning' ? burning[flameFrame(step)]! : trace);
    small.setVisible(fire === 'warning').setTexture(pilot[flameFrame(step)]!);
    brazier.setTexture(coals[fire === 'safe' ? 0 : 1]!);
    showSparks(sparks, fire === 'warning', step);
  };
};

function showSparks(sparks: readonly Phaser.GameObjects.Image[], isWarning: boolean, step: number): void {
  sparks.forEach((spark, index) => {
    spark.setVisible(isWarning);
    if (!isWarning) return;
    const risen = (step / 26 + index / SPARKS) % 1;
    const x = Math.round(6 + Math.sin(index * 2.4 + risen * 4) * 5);
    spark.setPosition(x * 2, Math.round(COALS - 6 - risen * (HEIGHT - 8)) * 2);
  });
}
