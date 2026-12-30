import type Phaser from 'phaser';
import { INK } from '../cells.ts';

/** From the edge of a flame to its heart. */
export const FLAME = { orange: 0xf4511e, amber: 0xffa726, pale: 0xfff3a8 } as const;
const SPARK = 0xffd54f;

/** A glowing dot with a dark edge. `outer` and `inner` are radii in pixels. */
export function spark(g: Phaser.GameObjects.Graphics, x: number, y: number, outer: number, inner: number): void {
  g.fillStyle(INK).fillCircle(x, y, outer);
  g.fillStyle(SPARK).fillCircle(x, y, inner);
}
