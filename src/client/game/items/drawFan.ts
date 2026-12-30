import { STREAM } from '../../../shared/items/definitions/fan.ts';
import { FAN_SPEED, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL, CELL_SIZE } from '../cells.ts';
import { dither, frames, picture, snap, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const REACH = STREAM.height * CELL_SIZE;
const BLADES = 3;
const FRAMES = 6;
const FRAMES_PER_STEP = ((1.5 / STEPS_PER_SECOND) * BLADES * FRAMES);
/** Map pixels a streak of wind travels per step, as fast as the wind carries Players. */
const STREAK_SPEED = (FAN_SPEED * CELL_SIZE) / STEPS_PER_SECOND;
/** Where streaks are across the stream, and how far along it at the start, from 0 to 1. */
const STREAKS = [
  [2, 0],
  [7, 0.17],
  [12, 0.34],
  [4, 0.5],
  [10, 0.67],
  [1, 0.84],
] as const;

/** A propeller in a copper case, with a stream of air as far as it blows. */
export const drawFan: Drawing = (scene, figure, background) => {
  const height = REACH / 2;
  const stream = texture(scene, 'stream', CELL, height, (art) => {
    art.fill((x, y) => (dither(x, y, 0.12 + (y / height) * 0.5) ? P.teal3 : undefined), 0.4);
  });
  const gust = texture(scene, 'gust', 5, 13, (art) => {
    art.rows(['.WW', 'W..', 'W..', 'W..', 'W..', 'W..', 'W..', 'W..', '...', 'W..'], { W: P.white }, 1, 1);
    // Otherwise it would be lost in a bright sky.
    art.outline(P.teal1);
  });
  const streaks = STREAKS.map(([x]) => picture(scene, gust, x - 1));

  const bodies = frames(scene, 'fan', FRAMES, CELL, CELL, (art, frame) => {
    const last = CELL - 1;
    art.fill((x, y) => {
      const edge = Math.min(x, last - x, y, last - y);
      if ((x === 0 || x === last) && (y === 0 || y === last)) return undefined;
      if (edge === 0) return P.ink;
      const [dx, dy] = [x - 7.5, y - 8];
      const distance = Math.hypot(dx, dy);
      if (distance < 1.6) return P.gold;
      if (distance < 5.4) {
        const turn = (((Math.atan2(dy, dx) / (2 * Math.PI)) * BLADES - frame / FRAMES + BLADES) % 1) + distance * 0.03;
        return turn < 0.52 ? (turn < 0.34 ? P.white : P.stone3) : P.teal0;
      }
      if (distance < 6.4) return P.ink;
      return edge === 1 ? (x + y < last ? P.teal3 : P.teal1) : P.teal2;
    });
    // Slits where the air comes out, and screws.
    for (const x of [3, 6, 9, 12]) art.rect(x - 1, 0, 2, 2, P.white);
    for (const [x, y] of [[2, 13], [13, 13]] as const) art.dot(x, y, P.teal0);
  });
  const body = picture(scene, bodies[0]!);
  background.add([picture(scene, stream, 0, -height), ...streaks]);
  figure.add(body);

  return ({ step }) => {
    body.setTexture(bodies[Math.floor(step * FRAMES_PER_STEP) % FRAMES]!);
    streaks.forEach((streak, index) => {
      const progress = (STREAKS[index]![1] + (step * STREAK_SPEED) / REACH) % 1;
      streak.setY(snap(-26 - progress * (REACH - 26))).setAlpha(progress > 0.8 ? 0.4 : 0.85);
    });
  };
};
