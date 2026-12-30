import Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE, PIXEL } from './cells.ts';
import { snap } from './pixels/Art.ts';

/** Corner brackets and a dashed edge, with a tint inside. */
export function outline(g: Phaser.GameObjects.Graphics, box: Box, color: number, alpha: number, thickness: number): void {
  const [x, y] = [box.x * CELL_SIZE, box.y * CELL_SIZE];
  const [width, height] = [box.width * CELL_SIZE, box.height * CELL_SIZE];
  g.fillStyle(color, alpha).fillRect(x, y, width, height);
  const line = thickness > 2 ? 2 * PIXEL : PIXEL;
  const dash = 4 * PIXEL;
  g.fillStyle(color);
  for (let along = 0; along < width; along += 2 * dash) {
    for (const edge of [y, y + height - line]) g.fillRect(x + along, edge, dash, line).fillRect(x + width - along - dash, edge, dash, line);
  }
  for (let along = 0; along < height; along += 2 * dash) {
    for (const edge of [x, x + width - line]) g.fillRect(edge, y + along, line, dash).fillRect(edge, y + height - along - dash, line, dash);
  }
}

/** A picture of text above a box, or below it at the top of the Map. */
export function labelAbove(scene: Phaser.Scene, map: GameMap, { x, y, width, height }: Box, text: string): Phaser.GameObjects.Image {
  const isAtTop = y < 2;
  const label = scene.add
    .image((x + width / 2) * CELL_SIZE, (isAtTop ? y + height : y) * CELL_SIZE, text)
    .setScale(PIXEL)
    .setOrigin(0.5, isAtTop ? 0 : 1);
  // Keeps it on the Map.
  const margin = label.displayWidth / 2 + 4;
  return label.setX(snap(Phaser.Math.Clamp(label.x, margin, map.width * CELL_SIZE - margin)));
}
