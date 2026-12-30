import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL } from './cells.ts';
import { picture, texture } from './pixels/Art.ts';
import { P } from './pixels/palette.ts';
import { textPicture } from './pixels/text.ts';

/** Pixels between the stripes of a Safe Zone. */
const STRIPES = 10;

/** The cells and the Safe Zones, which only matter while building. */
export function drawBuildingGuides(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Container {
  const [width, height] = [map.width * CELL, map.height * CELL];
  const guides = texture(scene, 'guides', width, height, (art) => {
    // Dotted lines, with a small cross in every corner.
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [column, row] = [x % CELL, y % CELL];
        if (column !== 0 && row !== 0) continue;
        const along = column === 0 ? row : column;
        if (along <= 1 || along === CELL - 1) art.dot(x, y, P.cream, 0.42);
        else if (along % 2 === 0) art.dot(x, y, P.cream, 0.16);
      }
    }
    for (const zone of map.safeZones) {
      const [left, top, w, h] = [zone.x * CELL, zone.y * CELL, zone.width * CELL, zone.height * CELL];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const isEdge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
          const isStripe = (x + y) % STRIPES < 3;
          if (isEdge) art.dot(left + x, top + y, (x + y) % 8 < 5 ? P.mint : P.leaf0);
          else art.dot(left + x, top + y, isStripe ? P.mint : P.leaf0, isStripe ? 0.36 : 0.3);
        }
      }
    }
  });
  const labels = map.safeZones.map((zone) => {
    const key = textPicture(scene, 'Safe Zone', P.mint, 'large');
    const { width: textWidth, height: textHeight } = scene.textures.get(key).getSourceImage();
    return picture(scene, key, Math.round((zone.x + zone.width / 2) * CELL - textWidth / 2), zone.y * CELL - textHeight + 2);
  });
  return scene.add.container(0, 0, [picture(scene, guides), ...labels]).setDepth(5);
}
