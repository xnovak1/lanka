import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;

/** A shining slab with a wet top. */
export const drawIce: Drawing = (scene, figure) => {
  const g = scene.add.graphics();
  g.fillStyle(INK).fillRoundedRect(0, 0, WIDTH, CELL_SIZE, 5);
  g.fillStyle(0x8fdcff).fillRoundedRect(3, 3, WIDTH - 6, CELL_SIZE - 6, 3);
  g.fillStyle(0xf2fcff).fillRoundedRect(3, 3, WIDTH - 6, 7, 3);
  g.lineStyle(4, 0xd8f5ff);
  for (const x of [18, 28, 66]) g.lineBetween(x, 25, x + 9, 14);
  g.lineStyle(2, 0x58b4e6).lineBetween(48, 14, 55, 20).lineBetween(55, 20, 51, 27);
  figure.add(g);
};
