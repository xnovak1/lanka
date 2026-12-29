import type Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from './cells.ts';

const PIECES = 10;
const DURATION_MS = 700;

/** Where a Player died: pieces in their colour fly up and fade away. */
export function drawDeath(scene: Phaser.Scene, player: PlayerView, body: Body): void {
  const x = body.x * CELL_SIZE;
  // Never below the edge of the Map, where nobody would see it.
  const y = Math.min(body.y - BODY_HEIGHT / 2, scene.scale.height / CELL_SIZE - 1) * CELL_SIZE;
  const color = Number.parseInt(player.color.slice(1), 16);
  for (let index = 0; index < PIECES; index++) {
    const piece = scene.add.circle(x, y, 5 + (index % 3) * 2, color).setStrokeStyle(2, INK).setDepth(5);
    // From straight left over the top to straight right.
    const direction = Math.PI * (1 + index / (PIECES - 1));
    const distance = 60 + (index % 3) * 25;
    scene.tweens.add({
      targets: piece,
      x: x + Math.cos(direction) * distance,
      y: y + Math.sin(direction) * distance,
      alpha: 0,
      ease: 'Cubic.easeOut',
      duration: DURATION_MS,
      onComplete: () => piece.destroy(),
    });
  }
}
