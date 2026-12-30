import { CELL_SIZE } from '../cells.ts';
import { bake, handCut, line, paper, rect, still, trace, type Ctx, type Point } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;

/** Shiny blue foil under a strip of torn white paper, with paper snowflakes. */
export const drawIce: Drawing = (scene, figure) => {
  const key = bake(scene, 'ice', WIDTH, CELL_SIZE, (ctx) => {
    paper(ctx, handCut(rect(0, 0, WIDTH, CELL_SIZE), 12, 0.7), {
      fill: '#74cdf0',
      rim: '#e9fbff',
      inside() {
        // How foil reflects.
        for (const [x, width, alpha] of [[6, 12, 0.5], [24, 4, 0.4], [58, 16, 0.45], [80, 5, 0.35]] as const) {
          trace(ctx, [[x, 32], [x + 18, 0], [x + 18 + width, 0], [x + width, 32]]);
          ctx.fillStyle = `rgb(255 255 255 / ${alpha})`;
          ctx.fill();
        }
      },
    });
    const torn = Array.from({ length: 17 }, (_, i): Point => [WIDTH - i * 6, 9 + Math.sin(i * 2.1) * 1.8 + (i % 2) * 1.6]);
    paper(ctx, [[0, 0], [WIDTH, 0], ...torn], { fill: '#ffffff', shadow: 1.2, rim: '#ffffff', rimWidth: 1, grain: 0.5 });
    snowflake(ctx, 22, 21, 6.5);
    snowflake(ctx, 72, 21.5, 6);
    snowflake(ctx, 48, 23, 4);
  });
  still(scene, figure, key);
};

function snowflake(ctx: Ctx, x: number, y: number, radius: number): void {
  for (const [color, width] of [['#2f8fc0', 2.6], ['#ffffff', 1.5]] as const) {
    for (let arm = 0; arm < 3; arm++) {
      const angle = (arm * Math.PI) / 3 + 0.3;
      const [dx, dy] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      line(ctx, [[x - dx, y - dy], [x + dx, y + dy]], color, width);
    }
  }
}
