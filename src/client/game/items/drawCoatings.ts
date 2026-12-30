import type Phaser from 'phaser';
import { COATING_PIECE, type CoatingPiece } from '../../../shared/items/coatings.ts';
import { CELL } from '../cells.ts';
import { type Art, chance, dither, picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const LENGTH = 3 * CELL;
const PIECE = COATING_PIECE * CELL;
/** How far it can hang down from the surface. */
const DEPTH = 10;
/** Different pieces, so that a long coating doesn't repeat itself. */
const VARIANTS = 12;

interface Look {
  readonly name: string;
  /** How many pixels thick it is at this pixel along a floor, with what hangs down. */
  readonly thickness: (along: number) => number;
  /** From 0 at the surface to `end`, which is where it stops. */
  readonly color: (depth: number, end: number, along: number) => number;
}

/** A frozen crust with icicles, which are three pixels wide and get narrower. */
export const drawIce = drawCoating({
  name: 'ice',
  thickness: (along) => {
    const [icicle, part] = [Math.floor(along / 4), along % 4];
    const hangs = part === 3 ? 0 : Math.round(chance(icicle, 5) * 5) - (part === 1 ? 0 : 2);
    return 4 + Math.max(0, hangs);
  },
  color: (depth, end, along) => {
    if (depth === 0) return P.white;
    if (depth === end - 1) return P.ice0;
    return (along + depth) % 12 < 3 ? P.white : depth === 1 ? P.ice3 : depth < 3 ? P.ice2 : P.ice1;
  },
});

const HONEY = { dark: 0x9c4a12, shade: 0xd9791a, base: 0xf5a623, light: 0xffd257 };

/** A thick golden layer with round drops. */
export const drawHoney = drawCoating({
  name: 'honey',
  thickness: (along) => {
    const [drop, part] = [Math.floor(along / 6), along % 6];
    const hangs = Math.round(chance(drop, 3) * 5);
    return 4 + Math.max(0, hangs - [2, 0, 0, 0, 2, 9][part]!);
  },
  color: (depth, end, along) => {
    if (depth === 0) return HONEY.light;
    if (depth === end - 1) return HONEY.dark;
    if (depth === end - 2) return HONEY.shade;
    return depth === 1 && along % 12 < 4 ? P.ember5 : HONEY.base;
  },
});

/** Follows the surface it lies on. In the hand, it is a flat piece. */
function drawCoating(look: Look): Drawing {
  return (scene, figure, _, { covered, onMap }) => {
    if (covered && covered.length > 0) {
      onMap.add(covered.map((piece) => piecePicture(scene, piece, look)));
      return;
    }
    const key = texture(scene, look.name, LENGTH, CELL, (art) => {
      // Something that could be covered.
      art.fill((x, y) => (y < 3 || x === 0 || x === LENGTH - 1 || y === CELL - 1 ? undefined : dither(x, y, 0.4) ? P.stone1 : P.stone0), 0.55);
      for (let x = 0; x < LENGTH; x++) paintColumn(art, x, x, look);
    });
    figure.add(picture(scene, key));
  };
}

function piecePicture(scene: Phaser.Scene, { side, surface }: CoatingPiece, look: Look): Phaser.GameObjects.Image {
  const [x, y] = [Math.round(surface.x * CELL), Math.round(surface.y * CELL)];
  const variant = Math.floor((side === 0 ? x : y) / PIECE) % VARIANTS;
  if (side === 0) {
    const key = texture(scene, `${look.name}-floor-${variant}`, PIECE, DEPTH, (art) => {
      for (let i = 0; i < PIECE; i++) paintColumn(art, i, variant * PIECE + i, look);
    });
    return picture(scene, key, x, y);
  }
  const key = texture(scene, `${look.name}-wall-${side}-${variant}`, DEPTH, PIECE, (art) => {
    for (let i = 0; i < PIECE; i++) paintRow(art, i, variant * PIECE + i, side, look);
  });
  return picture(scene, key, side > 0 ? x - DEPTH : x, y);
}

/** One pixel along a floor. */
function paintColumn(art: Art, x: number, along: number, { thickness, color }: Look): void {
  const end = thickness(along);
  for (let y = 0; y < end; y++) art.dot(x, y, color(y, end, along));
}

/** One pixel along a wall. Nothing hangs down there. */
function paintRow(art: Art, y: number, along: number, side: -1 | 1, { color }: Look): void {
  const end = 4 + (chance(along >> 1, 9) < 0.4 ? 1 : 0);
  for (let i = 0; i < end; i++) art.dot(side > 0 ? DEPTH - 1 - i : i, y, color(i, end, along));
}
