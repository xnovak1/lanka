import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

/** A round bomb with a burning fuse. */
export const drawBomb: Drawing = (scene, figure) => {
  const g = scene.add.graphics({ lineJoin: 'round' });
  const [x, y] = [CELL_SIZE / 2 - 2, CELL_SIZE - 12.5];
  g.lineStyle(3, 0x9a6a3a).beginPath();
  g.moveTo(x + 6, y - 9).lineTo(x + 9, y - 13).lineTo(x + 13, y - 13).strokePath();
  g.fillStyle(INK).fillCircle(x, y, 12);
  g.fillStyle(0x4b5480).fillCircle(x, y, 9.5);
  g.fillStyle(INK).fillCircle(x + 1.5, y + 1.5, 8.5);
  g.fillStyle(0xffffff).fillCircle(x - 4, y - 4, 2.5);
  g.fillStyle(0xff8a1f).fillCircle(x + 13, y - 13, 4.5);
  g.fillStyle(0xffe45c).fillCircle(x + 13, y - 13, 2.5);
  figure.add(g);
};
