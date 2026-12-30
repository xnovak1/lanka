import { CRUMBLING_PLATFORM_STEPS, type SteppedOn } from '../../../shared/items/definitions/crumblingPlatform.ts';
import { CELL, PIXEL } from '../cells.ts';
import { chance, picture, snap, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

/** Where the pieces are, in pixels of the art. */
const PIECES = [
  { x: 0, width: 11 },
  { x: 11, width: 10 },
  { x: 21, width: 11 },
] as const;
/** How long the pieces fall before they are gone. */
const FALLING_STEPS = 35;
const CLAY = { dark: 0x6e2f45, shade: 0xa64b4a, base: 0xd4764f, light: 0xf5a870 };
const CRACKS = [
  ['...K....', '..K.....', '..KK....', '....K...', '...KK...', '..K.....', '..K.....', '...K....', '....K...', '....K...'],
  ['....K..', '....K..', '...K...', '..KKK..', '.K...K.', '......K', '.......', '..K....', '.K.....', '.K.....'],
  ['..K....', '...K...', '...K...', '..K....', '..KK...', '....K..', '.....K.', '....K..', '....K..', '...K...'],
];

/** Cracked bricks. They shake once somebody has stepped on them, and then fall. */
export const drawCrumblingPlatform: Drawing = (scene, figure) => {
  const pieces = PIECES.map(({ x: left, width }, index) => {
    const key = texture(scene, `crumbling-${index}`, width, CELL, (art) => {
      for (let y = 1; y < CELL - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const color =
            y === 1 || (x === 1 && y < 12)
              ? CLAY.light
              : y === CELL - 2 || x === width - 2
                ? CLAY.shade
                : chance(x, y, index) < 0.14 ? CLAY.shade : CLAY.base;
          art.dot(x, y, color);
        }
      }
      art.rows(CRACKS[index]!, { K: CLAY.dark }, 1, 3);
      art.rows(CRACKS[index]!.map((row) => row.replaceAll('K', 'L')), { L: CLAY.light }, 2, 3);
      art.rows(CRACKS[index]!, { K: CLAY.dark }, 1, 3);
      // Corners that have already come off.
      if (index === 0) for (const [x, y] of [[1, 1], [2, 1], [1, 2]] as const) art.erase(x, y);
      if (index === 2) for (const [x, y] of [[width - 2, 14], [width - 3, 14], [width - 2, 13]] as const) art.erase(x, y);
      art.outline(P.ink);
    });
    return picture(scene, key, left);
  });
  figure.add(pieces);

  return ({ step, state }) => {
    const steppedOn = state as SteppedOn;
    // Between two states, the step can be a little earlier than the one it remembers.
    const age = steppedOn === null ? 0 : Math.max(0, step - steppedOn);
    const fallen = Math.max(0, age - CRUMBLING_PLATFORM_STEPS);
    const shake = fallen > 0 || age === 0 ? 0 : 2 + (2 * age) / CRUMBLING_PLATFORM_STEPS;
    pieces.forEach((piece, index) => {
      const side = index - 1;
      const delay = Math.max(0, fallen - (index * 2) % 3 * 3);
      piece
        .setPosition(
          PIECES[index]!.x * PIXEL + snap(Math.sin(age * 1.1 + index * 2) * shake * 0.6 + side * delay * 0.5),
          snap(Math.cos(age * 1.3 + index) * shake * 0.5 + delay * delay * 0.12),
        )
        .setVisible(fallen < FALLING_STEPS && (fallen < 20 || Math.floor(fallen / 3) % 2 === 0));
    });
  };
};
