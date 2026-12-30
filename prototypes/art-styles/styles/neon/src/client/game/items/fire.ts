import type Phaser from 'phaser';
import { DANGER } from '../cells.ts';
import { bakedAround, tube } from '../neon.ts';

/** From the outside in. The outer tube is red like every Trap. */
export const FLAME_COLORS = [DANGER, 0xff8a1f, 0xffe45c] as const;
/** Steps for which each of the two pictures of a fire is shown. */
export const FLICKER_STEPS = 5;

/** A crackle of light that warns of a fire. */
export function spark(scene: Phaser.Scene): Phaser.GameObjects.Image {
  return bakedAround(scene, 'item-spark', 12, (ctx) =>
    tube(ctx, 0xffd23f, 'M0 -4V4M-4 0H4', { width: 2, glow: 6 }),
  );
}
