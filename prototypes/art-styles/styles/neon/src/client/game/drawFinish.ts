import Phaser from 'phaser';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { halo, scaled, shard } from './neon.ts';

const PIECES = 45;
/** None of them is the colour of a Player. */
const COLORS = [0xffffff, 0xff9ecb, 0xffe45c, 0x8fe3ff, 0x9dffcf];

/** A fountain of light for a Player who has finished. */
export function drawFinish(scene: Phaser.Scene, body: Body): void {
  const [x, y] = [body.x * CELL_SIZE, (body.y - BODY_HEIGHT / 2) * CELL_SIZE];
  const confetti = scene.add.particles(0, 0, shard(scene), {
    emitting: false,
    tint: COLORS,
    speed: { min: 180, max: 480 },
    angle: { min: 225, max: 315 },
    gravityY: 620,
    scale: { onEmit: () => scaled(Phaser.Math.FloatBetween(0.6, 1.1)) },
    rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (_particle, _key, t, angle) => angle + 9 * (1 - t) },
    alpha: { start: 1, end: 0, ease: 'Expo.easeIn' },
    lifespan: { min: 900, max: 1500 },
  });
  confetti.setDepth(6).explode(PIECES, x, y);
  confetti.once(Phaser.GameObjects.Particles.Events.COMPLETE, () => confetti.destroy());

  const flash = scene.add.image(x, y, halo(scene)).setTint(0xffe9a8).setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
  scene.tweens.add({
    targets: flash,
    scale: { from: 0.8, to: 2.6 },
    alpha: { from: 0.9, to: 0 },
    ease: 'Cubic.easeOut',
    duration: 700,
    onComplete: () => flash.destroy(),
  });
}
