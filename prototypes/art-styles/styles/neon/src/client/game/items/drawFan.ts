import Phaser from 'phaser';
import { STREAM } from '../../../shared/items/definitions/fan.ts';
import { FAN_SPEED, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, baked, bakedAround, css, glass, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const REACH = STREAM.height * CELL_SIZE;
const COLOR = 0x35f5b8;
const TURNS_PER_STEP = 1.5 / STEPS_PER_SECOND;
/** Pixels a streak of wind travels per step, as fast as the wind carries Players. */
const STREAK_SPEED = (FAN_SPEED * CELL_SIZE) / STEPS_PER_SECOND;
/** Where streaks are across the stream, and how far along it at the start, from 0 to 1. */
const STREAKS = [
  [0.2, 0],
  [0.5, 0.17],
  [0.8, 0.34],
  [0.3, 0.5],
  [0.65, 0.67],
  [0.15, 0.84],
] as const;

/** A propeller of bent tubes in a round frame, with a stream of air as far as it blows. */
export const drawFan: Drawing = (scene, figure, background) => {
  bake(
    scene,
    'item-fan-stream',
    CELL_SIZE,
    REACH,
    (ctx) => {
      const fill = ctx.createLinearGradient(0, REACH, 0, 0);
      fill.addColorStop(0, css(COLOR, 0.34));
      fill.addColorStop(1, css(COLOR, 0.07));
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, CELL_SIZE, REACH);
    },
    { pad: 0, resolution: 1 },
  );
  const stream = scene.add.image(0, 0, 'item-fan-stream').setOrigin(0, 1);
  const streaks = STREAKS.map(([x]) =>
    bakedAround(
      scene,
      'item-fan-streak',
      26,
      (ctx) => tube(ctx, 0xa8ffe4, 'M0 11C-4 5 4 2 0 -4L0 -11M-3.5 -7L0 -11L3.5 -7', { width: 2, glow: 4 }),
      x * CELL_SIZE,
    ),
  );
  const frame = baked(scene, 'item-fan', CELL_SIZE, CELL_SIZE, (ctx) => {
    glass(ctx, COLOR, 0, 0, CELL_SIZE, CELL_SIZE, 6);
    ctx.strokeStyle = css(COLOR, 0.75);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, CELL_SIZE - 2, CELL_SIZE - 2);
    tube(ctx, COLOR, 'M16 4.5A12 12 0 1 1 15.9 4.5', { width: 2.4, glow: 7 });
    // The side where the air comes out.
    tube(ctx, 0xd6fff1, 'M4 1.8H28', { width: 3, glow: 6 });
  });
  const propeller = bakedAround(
    scene,
    'item-fan-propeller',
    24,
    (ctx) => {
      const blades = new Path2D();
      for (let blade = 0; blade < 3; blade++) {
        const turn = (blade / 3) * 2 * Math.PI;
        const point = (radius: number, angle: number) =>
          [Math.cos(turn + angle) * radius, Math.sin(turn + angle) * radius] as const;
        blades.moveTo(0, 0);
        blades.quadraticCurveTo(...point(8, -0.5), ...point(9, 0.35));
        blades.quadraticCurveTo(...point(5, 0.9), 0, 0);
      }
      ctx.fillStyle = css(COLOR, 0.5);
      ctx.fill(blades);
      tube(ctx, 0xc9ffec, blades, { width: 1.7, glow: 4 });
    },
    MIDDLE,
    MIDDLE,
  );
  for (const streak of streaks) streak.setBlendMode(Phaser.BlendModes.ADD);
  background.add([stream, ...streaks]);
  figure.add([frame, propeller]);

  return ({ step }) => {
    propeller.setRotation(step * TURNS_PER_STEP * 2 * Math.PI);
    streaks.forEach((streak, index) => {
      const progress = (STREAKS[index]![1] + (step * STREAK_SPEED) / REACH) % 1;
      streak.setY(-12 - progress * (REACH - 24)).setAlpha(Math.min(1, progress * 6, (1 - progress) * 4) * 0.8);
    });
  };
};
