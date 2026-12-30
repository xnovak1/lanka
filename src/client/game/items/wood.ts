import { type Art, chance } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';

/** One board with grain, lit from above. */
export function paintBoard(art: Art, left: number, top: number, width: number, height: number, seed: number): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isEnd = x === 0 || x === width - 1;
      const grain = chance((x + seed * 5) >> 3, y, seed) < 0.38;
      const color =
        y === 0 ? P.wood4 : y === height - 1 ? P.wood1 : isEnd ? P.wood2 : grain ? P.wood2 : P.wood3;
      art.dot(left + x, top + y, color);
    }
  }
}

export function paintNail(art: Art, x: number, y: number): void {
  art.rect(x, y, 2, 2, P.stone1);
  art.dot(x, y, P.stone4);
  art.dot(x + 1, y + 2, P.wood1);
}
