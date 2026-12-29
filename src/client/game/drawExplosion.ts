import type Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import { CELL_SIZE, INK } from './cells.ts';

const DEPTH = 6;
const DURATION_MS = 800;
/** The area stays marked for a little longer, so that everyone sees what was cleared. */
const AREA_MS = 1200;
const SPARKS = 12;

/** A Bomb clears this area: a flash with a ragged edge, sparks and smoke. */
export function drawExplosion(scene: Phaser.Scene, area: Box): void {
  const [width, height] = [area.width * CELL_SIZE, area.height * CELL_SIZE];
  const [x, y] = [area.x * CELL_SIZE + width / 2, area.y * CELL_SIZE + height / 2];
  const radius = Math.min(width, height) / 2;

  const cleared = scene.add.rectangle(x, y, width, height, 0xff8a1f, 0.35).setStrokeStyle(3, 0xff8a1f);
  fade(scene, cleared.setDepth(DEPTH), { alpha: 0, duration: AREA_MS, ease: 'Quad.easeIn' });

  for (let index = 0; index < SPARKS; index++) {
    const direction = (index / SPARKS) * Math.PI * 2;
    const distance = radius * (index % 2 === 0 ? 1.5 : 1.15);
    const isSmoke = index % 2 === 1;
    const piece = scene.add
      .circle(x, y, isSmoke ? 11 : 5, isSmoke ? 0x7d84a3 : 0xffe45c)
      .setStrokeStyle(2, INK)
      .setDepth(DEPTH);
    fade(scene, piece, {
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      duration: DURATION_MS,
      ease: 'Cubic.easeOut',
    });
  }

  for (const [size, color] of [
    [1, 0xff5a1f],
    [0.6, 0xffe45c],
  ] as const) {
    const flash = scene.add
      .star(x, y, 9, radius * 0.7 * size, radius * 1.05 * size, color)
      .setStrokeStyle(size === 1 ? 4 : 0, INK)
      .setDepth(DEPTH);
    fade(scene, flash, {
      scale: { from: 0.3, to: 1 },
      alpha: { from: 1, to: 0, ease: 'Expo.easeIn' },
      duration: DURATION_MS * 0.75,
      ease: 'Back.easeOut',
    });
  }
}

/** Animates something once, and then removes it. */
function fade(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Shape,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets' | 'onComplete'>,
): void {
  scene.tweens.add({ ...config, targets: target, onComplete: () => target.destroy() });
}
