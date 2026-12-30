import Phaser from 'phaser';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { disc, line, paper, rect, RES, star, type Ctx, type Point } from './paper.ts';

const TEXTURE = 'confetti';
const PIECES = 50;
const SIZE = 18;
/** None of them is the colour of a Player. */
const COLORS = ['#ffffff', '#ffa9cd', '#ffe778', '#96dcf5', '#c4b0ff', '#a9e6c0'];

/** What confetti is cut into: snippets, dots, stars and curled ribbons. */
const SHAPES: readonly ((ctx: Ctx, fill: string) => void)[] = [
  (ctx, fill) => paper(ctx, rect(3, 5, 12, 7), { fill, rim: '#8b7766', rimWidth: 0.6 }),
  (ctx, fill) => paper(ctx, disc(9, 9, 4.5), { fill, rim: '#8b7766', rimWidth: 0.6 }),
  (ctx, fill) => paper(ctx, star(9, 9, 5, 3.4, 7.5), { fill, rim: '#8b7766', rimWidth: 0.6 }),
  (ctx, fill) => {
    const curl = Array.from({ length: 12 }, (_, i): Point => [2.5 + i * 1.2, 9 + Math.sin(i) * 3.4]);
    line(ctx, curl, '#8b7766', 4.4);
    line(ctx, curl, fill, 3.2);
  },
];

/** Confetti for a Player who has finished. */
export function drawFinish(scene: Phaser.Scene, body: Body): void {
  if (!scene.textures.exists(TEXTURE)) {
    const cell = SIZE * RES;
    const texture = scene.textures.createCanvas(TEXTURE, COLORS.length * cell, SHAPES.length * cell)!;
    COLORS.forEach((color, x) =>
      SHAPES.forEach((draw, y) => {
        texture.context.setTransform(RES, 0, 0, RES, x * cell, y * cell);
        draw(texture.context, color);
        texture.add(`${x}-${y}`, 0, x * cell, y * cell, cell, cell);
      }),
    );
    texture.refresh();
  }
  const confetti = scene.add.particles(0, 0, TEXTURE, {
    emitting: false,
    frame: COLORS.flatMap((_, x) => SHAPES.map((_, y) => `${x}-${y}`)),
    speed: { min: 180, max: 460 },
    angle: { min: 225, max: 315 },
    gravityY: 560,
    scale: { min: 0.8 / RES, max: 1.25 / RES },
    rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (_particle, _key, t, angle) => angle + 7 * (1 - t) },
    alpha: { start: 1, end: 0, ease: 'Expo.easeIn' },
    lifespan: { min: 1000, max: 1700 },
  });
  confetti.setDepth(6).explode(PIECES, body.x * CELL_SIZE, (body.y - BODY_HEIGHT / 2) * CELL_SIZE);
  confetti.once(Phaser.GameObjects.Particles.Events.COMPLETE, () => confetti.destroy());
}
