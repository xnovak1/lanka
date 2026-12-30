import type Phaser from 'phaser';
import { AXE_LENGTH, AXE_PIVOT, axeAngle } from '../../../shared/items/definitions/axe.ts';
import { CELL } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';
import { paintBoard } from './wood.ts';

const LENGTH = AXE_LENGTH * CELL;
/** Large enough for the axe at every angle, with the pivot in the middle of the top. */
const WIDTH = 7.5 * CELL;
const HEIGHT = 4.25 * CELL;
/** From the middle of the head to each of its two edges. */
const HALF_HEAD = 16;

/** The colour of the axe at a pixel, given how far that is beside the handle and down along it. */
function axeColor(beside: number, down: number): number | undefined {
  const across = Math.abs(beside);
  const fromMiddle = Math.abs(down - LENGTH);
  // The head is narrow at the handle and flares out towards both edges, which are round.
  const flare = across < 4 ? 5 : 5 + ((across - 4) / (HALF_HEAD - 4)) ** 1.6 * 5.5;
  const edge = HALF_HEAD - (fromMiddle / 10.5) ** 2 * 3;
  if (fromMiddle <= flare && across <= edge) {
    if (across > edge - 1.5) return P.white;
    if (across > edge - 4) return P.stone3;
    if (across > edge - 5) return P.stone1;
    if (across < 3) return fromMiddle < 1.5 && across < 1.5 ? P.stone4 : P.stone1;
    return down < LENGTH - flare + 2 ? P.dangerLight : down > LENGTH + flare - 2 ? P.blood : P.danger;
  }
  if (across > 2 || down < 0 || down > LENGTH + 8) return undefined;
  // Striped above the head, like all Traps.
  const toHead = LENGTH - down;
  if (toHead > 9 && toHead < 21) return Math.floor((toHead - 9) / 3) % 2 === 0 ? P.danger : P.stone4;
  return across < 1 ? P.wood4 : across < 1.7 ? P.wood3 : P.wood2;
}

/**
 * The axe while the middle of its head is this many pixels to the right of the pivot. Each is painted upright
 * on the grid when it is first needed, because turning a picture would turn its pixels too.
 */
function axeTexture(scene: Phaser.Scene, offset: number): string {
  return texture(scene, `axe-${offset}`, WIDTH, HEIGHT, (art) => {
    const sin = offset / LENGTH;
    const cos = Math.sqrt(1 - sin * sin);
    art.fill((x, y) => {
      const [dx, dy] = [x + 0.5 - WIDTH / 2, y + 0.5];
      return axeColor(dx * cos - dy * sin, dx * sin + dy * cos);
    });
    art.outline(P.ink);
  });
}

/** A two-edged axe that hangs from a wooden block with iron corners. */
export const drawAxe: Drawing = (scene, figure) => {
  const block = texture(scene, 'axe-block', CELL, CELL + 3, (art) => {
    for (const [index, height] of [5, 5, 4].entries()) paintBoard(art, 1, 1 + index * 5, CELL - 2, height, index + 3);
    for (const x of [1, CELL - 5]) {
      for (const y of [1, CELL - 5]) {
        art.rect(x, y, 4, 4, P.stone2);
        art.rect(x, y, 4, 1, P.stone3);
        art.rect(x + 1, y + 1, 2, 2, P.stone0);
        art.dot(x + 1, y + 1, P.stone4);
      }
    }
    // The bracket that the handle turns in.
    art.rect(5, CELL - 4, 6, 6, P.stone2);
    art.rect(5, CELL - 4, 6, 1, P.stone4);
    art.rect(7, CELL - 1, 2, 2, P.ink);
    art.outline(P.ink);
  });
  const axe = picture(scene, axeTexture(scene, 0), AXE_PIVOT.x * CELL - WIDTH / 2, AXE_PIVOT.y * CELL);
  figure.add([axe, picture(scene, block)]);

  return ({ step }) => {
    const offset = Math.round(axeAngle(step).sin * LENGTH);
    // Both sides of the axe look the same.
    axe.setTexture(axeTexture(scene, Math.abs(offset))).setFlipX(offset < 0);
  };
};
