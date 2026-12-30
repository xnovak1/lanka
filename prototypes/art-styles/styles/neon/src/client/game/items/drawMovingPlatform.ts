import { movingPlatformOffset } from '../../../shared/items/definitions/movingPlatform.ts';
import { MOVING_PLATFORM_TRAVEL } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE } from '../cells.ts';
import { baked, clip, css, glass, STEEL, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 2 * CELL_SIZE;
const MIDDLE = CELL_SIZE / 2;
const COLOR = 0xffe94a;

/** A lit cabin with an arrow each way, on a steel cable that shows how far it goes. */
export const drawMovingPlatform: Drawing = (scene, figure) => {
  const travel = MOVING_PLATFORM_TRAVEL * CELL_SIZE;
  const cable = baked(
    scene,
    'item-moving-cable',
    travel,
    12,
    (ctx) => {
      ctx.strokeStyle = css(STEEL, 0.75);
      ctx.lineWidth = 2;
      ctx.stroke(new Path2D(`M0 6H${travel}`));
      ctx.fillStyle = css(COLOR, 0.7);
      for (let x = 16; x < travel - 8; x += 16) ctx.fillRect(x - 1, 5, 2, 2);
      for (const x of [0, travel]) {
        ctx.fillStyle = css(0x0b1a24);
        ctx.strokeStyle = css(STEEL);
        ctx.beginPath();
        ctx.arc(x, 6, 5, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    },
    WIDTH / 2,
    MIDDLE - 6,
  );
  const cabin = baked(scene, 'item-moving', WIDTH, CELL_SIZE, (ctx) => {
    glass(ctx, COLOR, 0, 0, WIDTH, CELL_SIZE, 7);
    tube(ctx, COLOR, `M10 2.5H${WIDTH - 10}Q${WIDTH - 2.5} 2.5 ${WIDTH - 2.5} 10V22Q${WIDTH - 2.5} 29.5 ${WIDTH - 10} 29.5H10Q2.5 29.5 2.5 22V10Q2.5 2.5 10 2.5`);
    tube(ctx, 0xfff6b0, 'M18 9.5L10.5 16L18 22.5M46 9.5L53.5 16L46 22.5', { width: 3.2, glow: 6 });
    tube(ctx, COLOR, 'M25 16h14', { width: 2, glow: 4, power: 0.8 });
    clip(ctx, WIDTH / 2, 2.7, 6, 4);
    clip(ctx, WIDTH / 2, 29.3, 6, 4);
  });
  figure.add([cable, cabin]);
  return ({ step }) => cabin.setX(movingPlatformOffset(step) * CELL_SIZE);
};
