import type Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { bake, image, paper, type Point } from './paper.ts';

const PIECES = 12;
const DURATION_MS = 850;
const SCRAPS: readonly (readonly Point[])[] = [
  [[1, 2], [7, 0], [14, 3], [12, 9], [14, 14], [6, 12], [0, 14], [3, 8]],
  [[3, 0], [12, 1], [14, 8], [9, 14], [4, 11], [0, 6]],
  [[0, 3], [14, 0], [11, 6], [13, 10], [2, 12], [4, 7]],
];

/** Where a Player died: they are torn to scraps, which fly up and flutter down. */
export function drawDeath(scene: Phaser.Scene, player: PlayerView, body: Body): void {
  const x = body.x * CELL_SIZE;
  // Never below the edge of the Map, where nobody would see it.
  const y = Math.min(body.y - BODY_HEIGHT / 2, FIRST_MAP.height - 1) * CELL_SIZE;
  const keys = SCRAPS.map((shape, i) =>
    bake(scene, `scrap-${i}-${player.color}`, 14, 14, (ctx) => paper(ctx, shape, { fill: player.color, rimWidth: 1.8, grain: 0.6 }), false),
  );
  for (let index = 0; index < PIECES; index++) {
    const piece = image(scene, keys[index % keys.length]!, 7, 7).setPosition(x, y).setDepth(5).setAngle(index * 50);
    // From straight left over the top to straight right.
    const direction = Math.PI * (1 + index / (PIECES - 1));
    const distance = 50 + (index % 3) * 26;
    const toY = y + Math.sin(direction) * distance;
    scene.tweens.add({
      targets: piece,
      x: { value: x + Math.cos(direction) * distance, ease: 'Cubic.easeOut' },
      y: { value: toY, ease: 'Back.easeOut', easeParams: [3] },
      angle: { value: index * 50 + (index % 2 === 0 ? 260 : -260), ease: 'Sine.easeOut' },
      alpha: { value: 0, ease: 'Expo.easeIn' },
      duration: DURATION_MS,
      onComplete: () => piece.destroy(),
    });
  }
}
