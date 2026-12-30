import type Phaser from 'phaser';
import { ICE_PIECE, type IcePiece } from '../../../shared/items/ice.ts';
import { CELL } from '../cells.ts';
import { type Art, chance, dither, picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const LENGTH = 3 * CELL;
const PIECE = ICE_PIECE * CELL;
/** How far icicles can hang down from the surface. */
const DEPTH = 10;
/** Different pieces, so that long ice doesn't repeat itself. */
const VARIANTS = 12;

/** A frozen crust with icicles, which follows the surface it lies on. In the hand, it is a flat piece. */
export const drawIce: Drawing = (scene, figure, _, { ice, onMap }) => {
  if (ice && ice.length > 0) {
    onMap.add(ice.map((piece) => icePicture(scene, piece)));
    return;
  }
  const key = texture(scene, 'ice', LENGTH, CELL, (art) => {
    // Something that could be frozen.
    art.fill((x, y) => (y < 3 || x === 0 || x === LENGTH - 1 || y === CELL - 1 ? undefined : dither(x, y, 0.4) ? P.stone1 : P.stone0), 0.55);
    for (let x = 0; x < LENGTH; x++) paintColumn(art, x, x, 0);
  });
  figure.add(picture(scene, key));
};

function icePicture(scene: Phaser.Scene, { side, surface }: IcePiece): Phaser.GameObjects.Image {
  const [x, y] = [Math.round(surface.x * CELL), Math.round(surface.y * CELL)];
  const variant = Math.floor((side === 0 ? x : y) / PIECE) % VARIANTS;
  if (side === 0) {
    const key = texture(scene, `ice-floor-${variant}`, PIECE, DEPTH, (art) => {
      for (let i = 0; i < PIECE; i++) paintColumn(art, i, variant * PIECE + i, 0);
    });
    return picture(scene, key, x, y);
  }
  const key = texture(scene, `ice-wall-${side}-${variant}`, DEPTH, PIECE, (art) => {
    for (let i = 0; i < PIECE; i++) paintRow(art, i, variant * PIECE + i, side);
  });
  return picture(scene, key, side > 0 ? x - DEPTH : x, y);
}

/** One pixel along a floor: a polished top, clear ice, and what hangs down. */
function paintColumn(art: Art, x: number, along: number, top: number): void {
  // Icicles are three pixels wide and get narrower.
  const [icicle, part] = [Math.floor(along / 4), along % 4];
  const hangs = part === 3 ? 0 : Math.round(chance(icicle, 5) * 5) - (part === 1 ? 0 : 2);
  const depth = 4 + Math.max(0, hangs);
  for (let y = 0; y < depth; y++) art.dot(x, top + y, colorAt(y, depth, along));
}

/** One pixel along a wall. It is smooth, so nothing hangs down. */
function paintRow(art: Art, y: number, along: number, side: -1 | 1): void {
  const depth = 4 + (chance(along >> 1, 9) < 0.4 ? 1 : 0);
  for (let i = 0; i < depth; i++) art.dot(side > 0 ? DEPTH - 1 - i : i, y, colorAt(i, depth, along));
}

function colorAt(depth: number, end: number, along: number): number {
  if (depth === 0) return P.white;
  if (depth === end - 1) return P.ice0;
  return (along + depth) % 12 < 3 ? P.white : depth === 1 ? P.ice3 : depth < 3 ? P.ice2 : P.ice1;
}
