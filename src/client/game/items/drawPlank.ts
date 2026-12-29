import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 3 * CELL_SIZE;

/** A wooden beam with a nail at each end. */
export const drawPlank: Drawing = (scene, figure) => {
  const g = scene.add.graphics();
  g.fillStyle(INK).fillRoundedRect(0, 0, WIDTH, CELL_SIZE, 5);
  g.fillStyle(0xf0b660).fillRoundedRect(3, 3, WIDTH - 6, CELL_SIZE - 6, 3);
  g.lineStyle(2, 0xc98a38);
  g.lineBetween(20, 12, 60, 12).lineBetween(34, 20, 78, 20);
  g.fillStyle(INK).fillCircle(11, CELL_SIZE / 2, 3).fillCircle(WIDTH - 11, CELL_SIZE / 2, 3);
  figure.add(g);
};
