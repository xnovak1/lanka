import Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import { CELL_SIZE } from './cells.ts';
import { bakedAround, halo, scaled, shard, tube } from './neon.ts';

const DEPTH = 6;
const DURATION_MS = 800;
/** The area stays marked for a little longer, so that everyone sees what was cleared. */
const AREA_MS = 1200;
const SPARKS = 16;
const COLOR = 0xffc53d;
/** Half the size of the painted burst. */
const BURST = 48;

/** A Bomb clears this area: a flash, a burst of bent tubes and flying splinters. */
export function drawExplosion(scene: Phaser.Scene, area: Box): void {
  const [width, height] = [area.width * CELL_SIZE, area.height * CELL_SIZE];
  const [x, y] = [area.x * CELL_SIZE + width / 2, area.y * CELL_SIZE + height / 2];
  const radius = Math.min(width, height) / 2;

  const cleared = scene.add.rectangle(x, y, width, height, COLOR, 0.16).setStrokeStyle(2.5, COLOR);
  fade(scene, cleared.setDepth(DEPTH), { alpha: 0, duration: AREA_MS, ease: 'Quad.easeIn' });

  const flash = scene.add.image(x, y, halo(scene)).setTint(0xffd98a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH);
  fade(scene, flash, {
    scale: { from: radius / 40, to: radius / 20 },
    alpha: { from: 1, to: 0 },
    duration: DURATION_MS * 0.8,
    ease: 'Quad.easeOut',
  });

  const burst = bakedAround(scene, 'burst', 2 * BURST, (ctx) => {
    for (const [size, color, line] of [
      [1, 0xff8a1f, 4],
      [0.66, 0xffd54a, 3.4],
      [0.34, 0xfff3c4, 3],
    ] as const) {
      const star = new Path2D();
      for (let i = 0; i < 18; i++) {
        const [angle, reach] = [(i * Math.PI) / 9, BURST * size * (i % 2 === 0 ? 1 : 0.62)];
        star.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
      }
      star.closePath();
      tube(ctx, color, star, { width: line, glow: 10 });
    }
  });
  const size = scaled(radius / BURST);
  fade(scene, burst.setPosition(x, y).setDepth(DEPTH), {
    scale: { from: 0.3 * size, to: 1.05 * size },
    alpha: { from: 1, to: 0, ease: 'Expo.easeIn' },
    duration: DURATION_MS * 0.75,
    ease: 'Back.easeOut',
  });

  for (let index = 0; index < SPARKS; index++) {
    const direction = (index / SPARKS) * Math.PI * 2;
    const distance = radius * (index % 2 === 0 ? 1.6 : 1.2);
    const piece = scene.add
      .image(x, y, shard(scene))
      .setTint(index % 2 === 0 ? 0xffe08a : 0xff9a3d)
      .setScale(scaled(index % 2 === 0 ? 1.1 : 0.8))
      .setRotation(direction)
      .setDepth(DEPTH);
    fade(scene, piece, {
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      duration: DURATION_MS,
      ease: 'Cubic.easeOut',
    });
  }
}

/** Animates something once, and then removes it. */
function fade(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Shape | Phaser.GameObjects.Image,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets' | 'onComplete'>,
): void {
  scene.tweens.add({ ...config, targets: target, onComplete: () => target.destroy() });
}
