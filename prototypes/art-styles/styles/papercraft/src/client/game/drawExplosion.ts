import type Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import { CELL_SIZE } from './cells.ts';
import { bake, disc, handCut, image, line, paper, star } from './paper.ts';

const DEPTH = 6;
const DURATION_MS = 850;
/** The area stays marked for a little longer, so that everyone sees what was cleared. */
const AREA_MS = 1200;
const PIECES = 12;

/** A Bomb clears this area: stars of paper pop up, with puffs of cotton wool and scraps around them. */
export function drawExplosion(scene: Phaser.Scene, area: Box): void {
  const [width, height] = [area.width * CELL_SIZE, area.height * CELL_SIZE];
  const [x, y] = [area.x * CELL_SIZE + width / 2, area.y * CELL_SIZE + height / 2];
  const radius = Math.min(width, height) / 2;

  const cleared = bake(
    scene,
    `cleared-${width}-${height}`,
    width,
    height,
    (ctx) => {
      ctx.fillStyle = 'rgb(255 176 60 / 38%)';
      ctx.fillRect(0, 0, width, height);
      const border = [[1.5, 1.5], [width - 1.5, 1.5], [width - 1.5, height - 1.5], [1.5, height - 1.5], [1.5, 1.5]] as const;
      line(ctx, border, '#fff8e8', 5, [8, 7]);
      line(ctx, border, '#d9691a', 3, [8, 7]);
    },
    false,
  );
  fade(scene, image(scene, cleared, width / 2, height / 2).setPosition(x, y), { alpha: 0, duration: AREA_MS, ease: 'Quad.easeIn' });

  const puff = bake(scene, 'cotton', 32, 32, (ctx) => {
    for (const [cx, cy, r] of [[10, 18, 9], [20, 12, 11], [22, 21, 9]] as const) paper(ctx, handCut(disc(cx, cy, r), cx, 1, 3), { fill: '#f4ede2', rim: '#ffffff', rimWidth: 1.5, shadow: 1.5 });
  }, false);
  const scrap = bake(scene, 'cinder', 12, 12, (ctx) => paper(ctx, [[2, 0], [12, 3], [9, 12], [0, 8]], { fill: '#ffc93a', rimWidth: 1.6 }), false);
  for (let index = 0; index < PIECES; index++) {
    const direction = (index / PIECES) * Math.PI * 2;
    const isPuff = index % 2 === 1;
    const distance = radius * (isPuff ? 1.15 : 1.6);
    const piece = isPuff ? image(scene, puff, 16, 16) : image(scene, scrap, 6, 6);
    fade(scene, piece.setPosition(x, y), {
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance,
      angle: index * 40,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      duration: DURATION_MS,
      ease: 'Cubic.easeOut',
    });
  }

  const size = Math.ceil(radius * 2.2);
  const middle = size / 2;
  const layers = [
    ['#e8531f', 11, 1],
    ['#ffa42e', 10, 0.74],
    ['#fff0a0', 9, 0.44],
  ] as const;
  layers.forEach(([fill, points, scale], index) => {
    const key = bake(scene, `boom-${index}-${size}`, size, size, (ctx) =>
      paper(ctx, star(middle, middle, points, radius * 0.68 * scale, radius * 1.05 * scale, index), { fill, rimWidth: 2.2, shadow: 3 }),
      false,
    );
    const flash = image(scene, key, middle, middle).setPosition(x, y);
    const full = flash.scale;
    fade(scene, flash, {
      scale: { from: full * 0.2, to: full },
      angle: { from: index % 2 === 0 ? -30 : 30, to: 0 },
      alpha: { from: 1, to: 0, ease: 'Expo.easeIn' },
      duration: DURATION_MS * 0.8 + index * 40,
      ease: 'Back.easeOut',
    });
  });
}

/** Animates something once, and then removes it. */
function fade(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Image,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets' | 'onComplete'>,
): void {
  scene.tweens.add({ ...config, targets: target.setDepth(DEPTH), onComplete: () => target.destroy() });
}
