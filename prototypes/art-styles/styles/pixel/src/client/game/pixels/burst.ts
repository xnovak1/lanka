import type Phaser from 'phaser';
import { PIXEL } from '../cells.ts';
import { snap, texture } from './Art.ts';
import { P } from './palette.ts';

export interface Piece {
  readonly key: string;
  /** Map pixels per second. */
  readonly vx: number;
  readonly vy: number;
  readonly ms: number;
}

/** A square chip with a dark edge. */
export function chip(scene: Phaser.Scene, color: number, size: number): string {
  return texture(scene, `chip-${color}-${size}`, size + 2, size + 2, (art) => {
    art.rect(1, 1, size, size, color);
    art.outline(P.ink);
  });
}

/** Throws pieces into the air. They blink before they are gone. */
export function burst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  pieces: readonly Piece[],
  gravity: number,
  depth: number,
): void {
  const images = pieces.map(({ key }) => scene.add.image(x, y, key).setScale(PIXEL).setDepth(depth).setOrigin(0));
  const duration = Math.max(...pieces.map(({ ms }) => ms));
  scene.tweens.addCounter({
    from: 0,
    to: duration,
    duration,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? 0;
      const t = ms / 1000;
      images.forEach((image, index) => {
        const piece = pieces[index]!;
        const left = piece.ms - ms;
        image
          .setPosition(snap(x + piece.vx * t), snap(y + piece.vy * t + (gravity * t * t) / 2))
          .setVisible(left > 200 || (left > 0 && Math.floor(left / 40) % 2 === 0));
      });
    },
    onComplete: () => images.forEach((image) => image.destroy()),
  });
}
