import Phaser from 'phaser';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';

const TEXTURE = 'confetti';
const PIECES = 45;
/** None of them is the colour of a Player. */
const COLORS = [0xffffff, 0xff9ecb, 0xffe45c, 0x8fe3ff, 0xb8a0ff];

/** Confetti for a Player who has finished. */
export function drawFinish(scene: Phaser.Scene, body: Body): void {
  if (!scene.textures.exists(TEXTURE)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0x232946).fillRect(0, 0, 14, 10);
    g.fillStyle(0xffffff).fillRect(2, 2, 10, 6);
    g.generateTexture(TEXTURE, 14, 10).destroy();
  }
  const confetti = scene.add.particles(0, 0, TEXTURE, {
    emitting: false,
    tint: COLORS,
    speed: { min: 180, max: 460 },
    angle: { min: 225, max: 315 },
    gravityY: 620,
    rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (_particle, _key, t, angle) => angle + 9 * (1 - t) },
    alpha: { start: 1, end: 0, ease: 'Expo.easeIn' },
    lifespan: { min: 900, max: 1500 },
  });
  confetti.setDepth(6).explode(PIECES, body.x * CELL_SIZE, (body.y - BODY_HEIGHT / 2) * CELL_SIZE);
  confetti.once(Phaser.GameObjects.Particles.Events.COMPLETE, () => confetti.destroy());
}
