import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

/** A stone, unlike the earth and grass of the Map. */
export const drawBlock: Drawing = (scene, figure) => {
  const g = scene.add.graphics();
  g.fillStyle(INK).fillRoundedRect(0, 0, CELL_SIZE, CELL_SIZE, 6);
  g.fillStyle(0x93a0c8).fillRoundedRect(3, 3, CELL_SIZE - 6, CELL_SIZE - 6, 4);
  g.fillStyle(0xc3cdea).fillRoundedRect(6, 6, CELL_SIZE - 12, 6, 3);
  g.fillStyle(0x7682ad).fillCircle(11, 21, 2.5).fillCircle(21, 18, 2.5);
  figure.add(g);
};
