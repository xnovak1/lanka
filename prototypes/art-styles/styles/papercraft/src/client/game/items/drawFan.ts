import { STREAM } from '../../../shared/items/definitions/fan.ts';
import { FAN_SPEED, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, CutOut, disc, handCut, image, liftIn, line, paper, pin, rect, still, trace, type Point } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const REACH = STREAM.height * CELL_SIZE;
const BLADES = 4;
const TURNS_PER_STEP = 1.1 / STEPS_PER_SECOND;
/** Pixels a streak of wind travels per step, as fast as the wind carries Players. */
const STREAK_SPEED = (FAN_SPEED * CELL_SIZE) / STEPS_PER_SECOND;
/** Where streaks are across the stream, and how far along it at the start, from 0 to 1. */
const STREAKS = [
  [0.22, 0],
  [0.5, 0.17],
  [0.78, 0.34],
  [0.3, 0.5],
  [0.68, 0.67],
  [0.2, 0.84],
] as const;

/** A paper windmill on teal card, with curled ribbons in the air as far as it blows. */
export const drawFan: Drawing = (scene, figure, background) => {
  const streamKey = bake(
    scene,
    'stream',
    CELL_SIZE,
    REACH,
    (ctx) => {
      const air = ctx.createLinearGradient(0, REACH, 0, 0);
      air.addColorStop(0, 'rgb(255 255 255 / 62%)');
      air.addColorStop(1, 'rgb(255 255 255 / 16%)');
      ctx.fillStyle = air;
      ctx.fillRect(0, 0, CELL_SIZE, REACH);
      for (const x of [0.7, CELL_SIZE - 0.7]) line(ctx, [[x, 2], [x, REACH - 2]], 'rgb(74 134 150 / 45%)', 1.2, [5, 6]);
    },
    false,
  );
  const ribbonKey = bake(
    scene,
    'ribbon',
    8,
    24,
    (ctx) => {
      const curl = Array.from({ length: 13 }, (_, i): Point => [4 + Math.sin(i * 0.8) * 2.4, i * 2]);
      line(ctx, curl, '#3f8f98', 4.2);
      line(ctx, curl, '#ffffff', 2.4);
    },
    false,
  );
  background.add(image(scene, streamKey).setPosition(0, -REACH));
  const ribbons = STREAKS.map(([x]) => image(scene, ribbonKey, 4, 12).setPosition(x * CELL_SIZE, 0));
  background.add(ribbons);

  const cardKey = bake(scene, 'fan-card', CELL_SIZE, CELL_SIZE, (ctx) => {
    paper(ctx, handCut(rect(0, 0, 32, 32), 31, 0.7), { fill: '#1f9c94' });
    paper(ctx, disc(MIDDLE, MIDDLE + 1, 12.5), { fill: '#d8f3ea', rimWidth: 0, light: 0 });
    // Slits where the air comes out.
    for (const x of [8, 16, 24]) line(ctx, [[x - 2, 3.4], [x + 2, 3.4]], '#0c5f5a', 1.8);
  });
  still(scene, figure, cardKey);

  const windmillKey = bake(scene, 'windmill', CELL_SIZE, CELL_SIZE, (ctx) => {
    for (let blade = 0; blade < BLADES; blade++) {
      ctx.save();
      ctx.translate(MIDDLE, MIDDLE);
      ctx.rotate((blade / BLADES) * 2 * Math.PI);
      paper(ctx, [[0, 0], [2, -11.5], [11, -6]], { fill: blade % 2 === 0 ? '#ffd24a' : '#0f7d78', rimWidth: 0.9, shadow: 0.8 });
      trace(ctx, [[0, 0], [2, -11.5], [4.5, -4]]);
      ctx.fillStyle = 'rgb(255 255 255 / 35%)';
      ctx.fill();
      ctx.restore();
    }
    pin(ctx, MIDDLE, MIDDLE, 2.8);
  });
  const windmill = new CutOut(scene, figure, windmillKey, liftIn(figure, 1.5), MIDDLE, MIDDLE).place(MIDDLE, MIDDLE + 1);

  return ({ step }) => {
    windmill.turn(step * TURNS_PER_STEP * 2 * Math.PI);
    ribbons.forEach((ribbon, index) => {
      const progress = (STREAKS[index]![1] + (step * STREAK_SPEED) / REACH) % 1;
      ribbon.setY(-12 - progress * (REACH - 24)).setAlpha(Math.min(1, progress * 6, (1 - progress) * 4));
    });
  };
};
