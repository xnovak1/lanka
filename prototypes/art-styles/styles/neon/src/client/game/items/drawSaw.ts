import { SAW_TRACK, sawAt } from '../../../shared/items/definitions/saw.ts';
import { CELL_SIZE, DANGER } from '../cells.ts';
import { baked, bakedAround, css, STEEL, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const TEETH = 10;
const TIP = 15;
const GAP = 10.5;
/** Radians per step. */
const SPIN = 0.2;

/** A toothed wheel of red tube on a steel rail that shows how far it goes. */
export const drawSaw: Drawing = (scene, figure) => {
  const length = (SAW_TRACK - 1) * CELL_SIZE;
  const rail = baked(
    scene,
    'item-saw-rail',
    length,
    12,
    (ctx) => {
      ctx.strokeStyle = css(0x02060a);
      ctx.lineWidth = 7;
      ctx.stroke(new Path2D(`M0 6H${length}`));
      ctx.strokeStyle = css(STEEL);
      ctx.lineWidth = 4;
      ctx.stroke(new Path2D(`M0 6H${length}`));
      ctx.strokeStyle = css(DANGER, 0.85);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 6]);
      ctx.stroke(new Path2D(`M4 6H${length - 4}`));
      ctx.setLineDash([]);
      for (const x of [0, length]) {
        ctx.fillStyle = css(0x02060a);
        ctx.beginPath();
        ctx.arc(x, 6, 6, 0, 7);
        ctx.fill();
        ctx.fillStyle = css(0x9fb4bf);
        ctx.beginPath();
        ctx.arc(x, 6, 4, 0, 7);
        ctx.fill();
      }
    },
    MIDDLE,
    MIDDLE - 6,
  );
  const blade = bakedAround(
    scene,
    'item-saw-blade',
    2 * TIP,
    (ctx) => {
      const teeth = new Path2D();
      for (let i = 0; i < TEETH; i++) {
        const angle = (i / TEETH) * 2 * Math.PI;
        const next = angle + (0.75 / TEETH) * 2 * Math.PI;
        // They lean the way it turns.
        teeth.lineTo(Math.cos(angle) * GAP, Math.sin(angle) * GAP);
        teeth.lineTo(Math.cos(next) * (TIP - 0.8), Math.sin(next) * (TIP - 0.8));
      }
      teeth.closePath();
      ctx.fillStyle = css(0x2b0710);
      ctx.fill(teeth);
      tube(ctx, DANGER, teeth, { width: 2.4, glow: 9 });
      tube(ctx, 0xffe3e6, 'M5.6 0A5.6 5.6 0 1 1 5.5 -0.8', { width: 2, glow: 4 });
      ctx.fillStyle = css(DANGER);
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, 7);
      ctx.fill();
    },
    0,
    MIDDLE,
  );
  figure.add([rail, blade]);
  return ({ step }) => {
    blade.setX(sawAt(step) * CELL_SIZE).setRotation(step * SPIN);
  };
};
