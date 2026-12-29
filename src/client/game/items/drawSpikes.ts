import { CELL_SIZE, DANGER, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const POINTS = 3;
const BASE = 7;
/** How much of the width of a point is left where its red tip begins, on each side of the middle. */
const TIP = 0.34;

/** Steel points with red tips, on a red base. */
export const drawSpikes: Drawing = (scene, figure) => {
  const g = scene.add.graphics({ lineJoin: 'round' });
  const width = (CELL_SIZE - 2) / POINTS;
  const bottom = CELL_SIZE - BASE + 1;
  const tipBottom = 4 + 2 * TIP * (bottom - 4);
  for (let i = 0; i < POINTS; i++) {
    const left = 1 + i * width;
    const middle = left + width / 2;
    g.fillStyle(0xf4f7ff).fillTriangle(left, bottom, middle, 4, left + width, bottom);
    // The upper part of the same triangle.
    g.fillStyle(DANGER).fillTriangle(middle - width * TIP, tipBottom, middle, 4, middle + width * TIP, tipBottom);
    g.lineStyle(2.5, INK).strokeTriangle(left, bottom, middle, 4, left + width, bottom);
  }
  g.fillStyle(INK).fillRoundedRect(0, CELL_SIZE - BASE - 1, CELL_SIZE, BASE + 1, 3);
  g.fillStyle(DANGER).fillRect(3, CELL_SIZE - BASE + 1, CELL_SIZE - 6, BASE - 4);
  figure.add(g);
};
