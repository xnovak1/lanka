import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE } from './cells.ts';

const SAFE = 0x1f7a4d;
/** Pixels between the stripes of a Safe Zone. */
const STRIPES = 16;

/** The cells and the Safe Zones, which only matter while building. */
export function drawBuildingGuides(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Container {
  const [width, height] = [map.width * CELL_SIZE, map.height * CELL_SIZE];
  const g = scene.add.graphics();
  g.lineStyle(1, 0xffffff, 0.35);
  for (let x = 1; x < map.width; x++) g.lineBetween(x * CELL_SIZE, 0, x * CELL_SIZE, height);
  for (let y = 1; y < map.height; y++) g.lineBetween(0, y * CELL_SIZE, width, y * CELL_SIZE);

  const labels = map.safeZones.map((zone) => {
    const [x, y] = [zone.x * CELL_SIZE, zone.y * CELL_SIZE];
    const [w, h] = [zone.width * CELL_SIZE, zone.height * CELL_SIZE];
    g.fillStyle(SAFE, 0.18).fillRect(x, y, w, h);
    g.lineStyle(3, SAFE, 0.3);
    for (let along = STRIPES; along < w + h; along += STRIPES) {
      // From the top or right edge down to the left or bottom edge.
      g.lineBetween(
        x + Math.min(along, w),
        y + Math.max(0, along - w),
        x + Math.max(0, along - h),
        y + Math.min(along, h),
      );
    }
    g.lineStyle(3, SAFE, 0.9).strokeRect(x, y, w, h);
    return scene.add
      .text(x + w / 2, y - 4, 'Safe Zone', {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: 18,
        fontStyle: 'bold',
        color: '#1f7a4d',
        stroke: '#fffdf6',
        strokeThickness: 5,
        resolution: 2,
      })
      .setOrigin(0.5, 1);
  });
  return scene.add.container(0, 0, [g, ...labels]).setDepth(5);
}
