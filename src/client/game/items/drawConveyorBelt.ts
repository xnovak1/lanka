import { BELT_SPEED, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL } from '../cells.ts';
import { frames, picture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL;
/** Pixels from one arrow to the next, and one frame for each of them. */
const GAP = 12;
const PIXELS_PER_STEP = (BELT_SPEED * CELL) / STEPS_PER_SECOND;
const ARROW = ['GG...', '.GG..', '..GG.', '.GG..', 'GG...'];

/** A dark rubber belt with yellow arrows that run as fast as it carries Players, around a steel wheel at each end. */
export const drawConveyorBelt: Drawing = (scene, figure) => {
  const belts = frames(scene, 'belt', GAP, WIDTH, CELL, (art, frame) => {
    const last = CELL - 1;
    art.rect(1, 1, WIDTH - 2, CELL - 2, P.stone0);
    // Behind the glass of the case.
    art.rect(1, 4, WIDTH - 2, CELL - 8, P.night);
    for (let x = frame - GAP; x < WIDTH; x += GAP) art.rows(ARROW, { G: P.gold }, x + 3, 5);
    for (const left of [1, WIDTH - 9]) {
      art.rect(left, 4, 8, 8, P.stone0);
      art.rows(['..3333..', '.322221.', '3221122.', '321KK121', '321KK121', '.221122.', '.122221.', '..1111..'], { 3: P.stone4, 2: P.stone3, 1: P.stone2, K: P.ink }, left, 4);
    }
    // The ribs on the outside, which come back below.
    for (let x = 1; x < WIDTH - 1; x++) {
      const [above, below] = [(x - frame + GAP) % (GAP / 2), (x + frame) % (GAP / 2)];
      art.dot(x, 1, above < 2 ? P.stone3 : P.stone1);
      art.dot(x, last - 1, below < 2 ? P.stone2 : P.stone1);
      art.dot(x, 3, P.ink);
      art.dot(x, last - 3, P.ink);
    }
    for (const [x, y] of [[1, 1], [WIDTH - 2, 1], [1, last - 1], [WIDTH - 2, last - 1]] as const) art.erase(x, y);
    art.outline(P.ink);
  });
  const belt = picture(scene, belts[0]!);
  figure.add(belt);
  return ({ step }) => belt.setTexture(belts[Math.floor(step * PIXELS_PER_STEP) % GAP]!);
};
