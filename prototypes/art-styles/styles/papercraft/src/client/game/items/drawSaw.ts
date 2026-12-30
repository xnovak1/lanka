import { SAW_TRACK, sawAt } from '../../../shared/items/definitions/saw.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, CutOut, disc, liftIn, line, paper, pin, RED, still, trace, type Point } from '../paper.ts';
import type { Drawing } from './Drawing.ts';
import { rail } from './rail.ts';

const MIDDLE = CELL_SIZE / 2;
const TEETH = 12;
const TIP = 15.5;
const GAP = 11.5;
/** Radians per step. */
const SPIN = 0.2;

/** A blade of silver card with a red and white middle, on a string that shows how far it goes. */
export const drawSaw: Drawing = (scene, figure) => {
  still(scene, figure, rail(scene, 'saw-rail', MIDDLE, SAW_TRACK * CELL_SIZE - MIDDLE, ['#5b5a70', '#a9a8bb']));

  const key = bake(scene, 'blade', CELL_SIZE, CELL_SIZE, (ctx) => {
    // Every tooth leans the way it turns.
    const teeth = Array.from({ length: TEETH }, (_, i): Point[] => {
      const at = (turn: number, radius: number): Point => {
        const angle = ((i + turn) / TEETH) * 2 * Math.PI;
        return [MIDDLE + Math.cos(angle) * radius, MIDDLE + Math.sin(angle) * radius];
      };
      return [at(0, GAP), at(0.75, TIP)];
    }).flat();
    paper(ctx, teeth, {
      fill: '#dcdbe4',
      rim: '#5b5a70',
      rimWidth: 1.1,
      light: 0.3,
      inside() {
        for (let i = 0; i < 8; i += 2) {
          const angle = (i / 8) * 2 * Math.PI;
          trace(ctx, [[MIDDLE, MIDDLE], [MIDDLE + 16 * Math.cos(angle), MIDDLE + 16 * Math.sin(angle)], [MIDDLE + 16 * Math.cos(angle + 0.6), MIDDLE + 16 * Math.sin(angle + 0.6)]]);
          ctx.fillStyle = 'rgb(255 255 255 / 70%)';
          ctx.fill();
        }
      },
    });
    paper(ctx, disc(MIDDLE, MIDDLE, 8), {
      fill: '#fffaf0',
      rimWidth: 0,
      shadow: 1,
      inside() {
        ctx.fillStyle = RED;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(MIDDLE, MIDDLE);
          ctx.arc(MIDDLE, MIDDLE, 9, (i * Math.PI) / 2, (i * Math.PI) / 2 + 0.95);
          ctx.fill();
        }
      },
    });
    line(ctx, [...disc(MIDDLE, MIDDLE, 7.6), [MIDDLE + 7.6, MIDDLE]], RED, 1.5);
    pin(ctx, MIDDLE, MIDDLE, 3);
  });
  const blade = new CutOut(scene, figure, key, liftIn(figure), MIDDLE, MIDDLE);
  return ({ step }) => {
    blade.place(sawAt(step) * CELL_SIZE, MIDDLE).turn(step * SPIN);
  };
};
