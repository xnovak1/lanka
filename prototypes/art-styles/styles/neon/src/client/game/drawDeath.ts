import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { halo, mix, scaled, shard } from './neon.ts';

const PIECES = 14;
const DURATION_MS = 750;

/** Where a Player died: their bulb bursts, with a flash and splinters in their colour. */
export function drawDeath(scene: Phaser.Scene, player: PlayerView, body: Body): void {
  const x = body.x * CELL_SIZE;
  // Never below the edge of the Map, where nobody would see it.
  const y = Math.min(body.y - BODY_HEIGHT / 2, scene.scale.height / scene.cameras.main.zoom / CELL_SIZE - 1) * CELL_SIZE;
  const color = Number.parseInt(player.color.slice(1), 16);
  const flash = scene.add
    .image(x, y, halo(scene))
    .setTint(mix(color, 0xffffff, 0.4))
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(5);
  scene.tweens.add({
    targets: flash,
    scale: { from: 0.8, to: 2 },
    alpha: { from: 1, to: 0 },
    ease: 'Cubic.easeOut',
    duration: DURATION_MS * 0.8,
    onComplete: () => flash.destroy(),
  });
  for (let index = 0; index < PIECES; index++) {
    // From straight left over the top to straight right.
    const direction = Math.PI * (1 + index / (PIECES - 1));
    const distance = 50 + (index % 3) * 28;
    const piece = scene.add
      .image(x, y, shard(scene))
      .setTint(mix(color, 0xffffff, index % 3 === 0 ? 0.7 : 0.15))
      .setScale(scaled(0.8 + (index % 3) * 0.35))
      .setRotation(direction)
      .setDepth(5);
    scene.tweens.add({
      targets: piece,
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance,
      angle: `+=${index % 2 === 0 ? 200 : -200}`,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      ease: 'Cubic.easeOut',
      duration: DURATION_MS,
      onComplete: () => piece.destroy(),
    });
  }
}
