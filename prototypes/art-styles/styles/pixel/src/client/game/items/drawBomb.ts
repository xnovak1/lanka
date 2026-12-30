import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const BOMB = [
  '...........Y.Y..',
  '............Y...',
  '........33.YWY..',
  '.......3..3.Y...',
  '......1111.Y.Y..',
  '......1211......',
  '....21111111....',
  '...2321111111...',
  '..233211111110..',
  '..231111111110..',
  '..21WWW1WWW100..',
  '..11WKW1WKW100..',
  '..11WWWKWWW100..',
  '...1.WWWWW.00...',
  '....1WKWKW00....',
  '......0000......',
];

/** A round bomb with a skull on it and a burning fuse. */
export const drawBomb: Drawing = (scene, figure) => {
  const key = texture(scene, 'bomb', CELL + 2, CELL + 2, (art) => {
    const colors = { 0: 0x2a2350, 1: 0x40386f, 2: 0x6a66a0, 3: 0xb9bde0, W: P.stone4, K: P.ink, Y: P.ember4 };
    art.rows(BOMB, colors, 1, 1);
    art.rows(BOMB.map((row) => row.replaceAll('.', ' ')), { '.': P.ink }, 1, 1);
    for (const [x, y] of [[5, 14], [11, 14]] as const) art.dot(x, y, 0x40386f);
    art.outline(P.ink);
    art.dot(13, 3, P.ember5);
  });
  figure.add(picture(scene, key, -1, -1));
};
