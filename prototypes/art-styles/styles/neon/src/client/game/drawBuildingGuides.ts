import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE, RENDER_SCALE } from './cells.ts';
import { bake, css, FONT, tube } from './neon.ts';

const SAFE = 0x49f58c;
/** Pixels between the stripes of a Safe Zone. */
const STRIPES = 16;

/** The cells and the Safe Zones, which only matter while building. */
export function drawBuildingGuides(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Container {
  const [width, height] = [map.width * CELL_SIZE, map.height * CELL_SIZE];
  const paint = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = css(0x9fe8ee, 0.11);
    for (let x = 1; x < map.width; x++) ctx.fillRect(x * CELL_SIZE - 0.5, 0, 1, height);
    for (let y = 1; y < map.height; y++) ctx.fillRect(0, y * CELL_SIZE - 0.5, width, 1);
    // A pin at every corner of a cell.
    ctx.fillStyle = css(0xbdf3f5, 0.42);
    for (let x = 1; x < map.width; x++) {
      for (let y = 1; y < map.height; y++) ctx.fillRect(x * CELL_SIZE - 1, y * CELL_SIZE - 1, 2, 2);
    }
    for (const zone of map.safeZones) {
      const [x, y] = [zone.x * CELL_SIZE, zone.y * CELL_SIZE];
      const [w, h] = [zone.width * CELL_SIZE, zone.height * CELL_SIZE];
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = css(SAFE, 0.1);
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = css(SAFE, 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let along = STRIPES; along < w + h; along += STRIPES) {
        ctx.moveTo(x + along, y);
        ctx.lineTo(x + along - h, y + h);
      }
      ctx.stroke();
      ctx.restore();
      ctx.setLineDash([22, 9]);
      tube(ctx, SAFE, `M${x + 2} ${y + 2}h${w - 4}v${h - 4}h${4 - w}z`, { width: 2, glow: 6, power: 0.85 });
      ctx.setLineDash([]);
    }
  };
  const guides = scene.add
    .image(0, 0, bake(scene, 'guides', width, height, paint, { pad: 0, resolution: RENDER_SCALE }))
    .setOrigin(0)
    .setScale(1 / RENDER_SCALE);
  const labels = map.safeZones.map((zone) =>
    scene.add
      .text((zone.x + zone.width / 2) * CELL_SIZE, zone.y * CELL_SIZE - 5, 'Safe Zone', {
        fontFamily: FONT,
        fontSize: 21,
        color: '#b9ffd3',
        stroke: '#04140c',
        strokeThickness: 5,
        resolution: 2,
      })
      .setOrigin(0.5, 1),
  );
  return scene.add.container(0, 0, [guides, ...labels]).setDepth(5);
}
