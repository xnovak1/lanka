import type Phaser from 'phaser';
import { CELL_SIZE } from '../cells.ts';
import { bake, line, pin, type Point } from '../paper.ts';

/** A twisted string between two split pins, which shows how far something slides. */
export function rail(scene: Phaser.Scene, name: string, from: number, to: number, colors: readonly [string, string]): string {
  const y = CELL_SIZE / 2;
  return bake(scene, name, to + 8, CELL_SIZE, (ctx) => {
    line(ctx, [[from, y], [to, y]], colors[0], 4.4);
    ctx.save();
    ctx.lineCap = 'butt';
    for (let x = from + 2; x < to - 1; x += 4.5) {
      const twist: Point[] = [[x, y + 1.5], [x + 3, y - 1.5]];
      line(ctx, twist, colors[1], 1.5);
    }
    ctx.restore();
    pin(ctx, from, y, 5.5);
    pin(ctx, to, y, 5.5);
  });
}
