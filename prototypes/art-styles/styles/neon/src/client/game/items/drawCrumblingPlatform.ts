import { CRUMBLING_PLATFORM_STEPS, type SteppedOn } from '../../../shared/items/definitions/crumblingPlatform.ts';
import { CELL_SIZE } from '../cells.ts';
import { baked, css, glass, tube, unlit } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const PIECES = 3;
const PIECE_WIDTH = (2 * CELL_SIZE) / PIECES;
/** How long the pieces fall before they are gone. */
const FALLING_STEPS = 35;
const COLOR = 0xe9d3b0;
/** The jagged edges between the pieces, as x at five heights. */
const BREAKS = [
  [0.6, 0.6, 0.6, 0.6, 0.6],
  [22, 18, 25, 19, 23],
  [42, 46, 40, 45, 41],
  [63.4, 63.4, 63.4, 63.4, 63.4],
] as const;

/** A cracked pane with a broken tube. It shakes once somebody has stepped on it, and then it falls. */
export const drawCrumblingPlatform: Drawing = (scene, figure) => {
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    const origin = index * PIECE_WIDTH;
    const piece = baked(scene, `item-crumbling-${index}`, PIECE_WIDTH, CELL_SIZE, (ctx) => {
      ctx.translate(-origin, 0);
      const edge = (side: number) => BREAKS[side]!.map((x, i) => [x, i * (CELL_SIZE / 4)] as const);
      const outline = new Path2D();
      for (const [x, y] of [...edge(index), ...edge(index + 1).reverse()]) outline.lineTo(x, y);
      outline.closePath();
      ctx.save();
      ctx.clip(outline);
      glass(ctx, COLOR, 0, 0, 2 * CELL_SIZE, CELL_SIZE, 0);
      ctx.restore();
      ctx.strokeStyle = css(COLOR, 0.95);
      ctx.lineWidth = 1.3;
      ctx.stroke(outline);
      ctx.strokeStyle = css(COLOR, 0.5);
      ctx.lineWidth = 1;
      ctx.stroke(new Path2D(['M10 9L6 18L12 24L8 30', 'M32 9L36 16L29 22L33 30', 'M52 9L56 17L50 23L55 30'][index]!));
      // Each piece has kept a part of the tube, and one part is dead.
      const [from, to] = [BREAKS[index]![0] + 4, BREAKS[index + 1]![0] - 4];
      if (index === 1) unlit(ctx, COLOR, `M${from} 3.2H${to}`, 3.4);
      else tube(ctx, COLOR, `M${from} 3.2H${to}`, { width: 3.4, glow: 7 });
    });
    return piece.setOrigin(0.5);
  });
  figure.add(pieces);

  return ({ step, state }) => {
    const steppedOn = state as SteppedOn;
    // Between two states, the step can be a little earlier than the one it remembers.
    const age = steppedOn === null ? 0 : Math.max(0, step - steppedOn);
    const fallen = Math.max(0, age - CRUMBLING_PLATFORM_STEPS);
    const shake = fallen > 0 ? 0 : (2.5 * age) / CRUMBLING_PLATFORM_STEPS + (age > 0 ? 1.5 : 0);
    pieces.forEach((piece, index) => {
      const side = index - (PIECES - 1) / 2;
      // The light stutters while it breaks.
      const flicker = age > 0 && Math.floor(age / 3 + index) % 3 === 0 ? 0.6 : 1;
      piece
        .setPosition(
          (index + 0.5) * PIECE_WIDTH + Math.sin(age * 1.9 + index * 2) * shake + side * fallen * 0.5,
          CELL_SIZE / 2 + Math.cos(age * 2.3 + index) * shake * 0.6 + fallen * fallen * 0.12,
        )
        .setAngle(side * fallen * 3)
        .setAlpha(Math.max(0, 1 - fallen / FALLING_STEPS) * flicker);
    });
  };
};
