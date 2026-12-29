import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const POINTS = 3;
const BASE = 7;

/** Steel points on a red base. */
export const drawSpikes: Drawing = (scene, figure) => {
  const g = scene.add.graphics({ lineJoin: 'round' });
  const width = (CELL_SIZE - 2) / POINTS;
  const bottom = CELL_SIZE - BASE + 1;
  for (let i = 0; i < POINTS; i++) {
    const left = 1 + i * width;
    g.fillStyle(0xf4f7ff).fillTriangle(left, bottom, left + width / 2, 4, left + width, bottom);
    g.lineStyle(2.5, INK).strokeTriangle(left, bottom, left + width / 2, 4, left + width, bottom);
  }
  g.fillStyle(INK).fillRoundedRect(0, CELL_SIZE - BASE - 1, CELL_SIZE, BASE + 1, 3);
  g.fillStyle(0xd8324a).fillRect(3, CELL_SIZE - BASE + 1, CELL_SIZE - 6, BASE - 4);
  figure.add(g);
};
