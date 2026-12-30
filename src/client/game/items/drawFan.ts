import { STREAM } from '../../../shared/items/definitions/fan.ts';
import { FAN_SPEED, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const REACH = STREAM.height * CELL_SIZE;
const BLADES = 3;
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

/** A propeller in a frame, with a stream of air as far as it blows. */
export const drawFan: Drawing = (scene, figure, background) => {
  const stream = scene.add.graphics();
  const air = [
    { color: 0xffffff, alpha: 0.5 },
    { color: 0xffffff, alpha: 0.12 },
  ];
  stream.fillLinearGradient(0, 0, 0, -REACH, air).fillRect(0, -REACH, CELL_SIZE, REACH);
  const streaks = STREAKS.map(([x]) =>
    scene.add.rectangle(x * CELL_SIZE, 0, 4, 20, 0xffffff).setRounded(2).setStrokeStyle(1.5, 0x4a86b8),
  );

  const frame = scene.add.graphics();
  frame.fillStyle(INK).fillRoundedRect(0, 0, CELL_SIZE, CELL_SIZE, 6);
  frame.fillStyle(0x2fb5a8).fillRoundedRect(3, 3, CELL_SIZE - 6, CELL_SIZE - 6, 4);
  frame.fillStyle(0xd9fff6).fillCircle(MIDDLE, MIDDLE, 11);
  // Bars where the air comes out.
  frame.fillStyle(0xffffff).fillRect(7, 1, 4, 4).fillRect(14, 1, 4, 4).fillRect(21, 1, 4, 4);

  const propeller = scene.add.graphics({ x: MIDDLE, y: MIDDLE });
  for (let blade = 0; blade < BLADES; blade++) {
    const angle = (blade / BLADES) * 2 * Math.PI;
    propeller.fillStyle(INK).slice(0, 0, 10, angle, angle + 1.1).fillPath();
  }
  propeller.fillStyle(0xffffff).fillCircle(0, 0, 3);
  background.add([stream, ...streaks]);
  figure.add([frame, propeller]);

  return ({ step }) => {
    propeller.setRotation(step * TURNS_PER_STEP * 2 * Math.PI);
    streaks.forEach((streak, index) => {
      const progress = (STREAKS[index]![1] + (step * STREAK_SPEED) / REACH) % 1;
      streak.setY(-12 - progress * (REACH - 24)).setAlpha(Math.min(1, progress * 6, (1 - progress) * 4));
    });
  };
};
