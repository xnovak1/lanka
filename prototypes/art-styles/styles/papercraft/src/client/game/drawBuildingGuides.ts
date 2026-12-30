import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE } from './cells.ts';
import { bake, DISPLAY_FONT, image, line, whenFontLoads } from './paper.ts';

/** Pixels between the stripes of a Safe Zone. */
const STRIPES = 16;
/** The grid is drawn on tiles of this many cells. */
const TILE = 4;

/** The cells and the Safe Zones, which only matter while building: a pencil grid, and green tracing paper. */
export function drawBuildingGuides(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Container {
  const grid = scene.textures.exists('grid')
    ? undefined
    : scene.textures.createCanvas('grid', TILE * CELL_SIZE * 2, TILE * CELL_SIZE * 2);
  if (grid) {
    grid.context.scale(2, 2);
    for (let i = 0; i <= TILE; i++) {
      const at = i * CELL_SIZE;
      line(grid.context, [[at, 0], [at, TILE * CELL_SIZE]], 'rgb(70 95 110 / 26%)', 1.1, [4, 4]);
      line(grid.context, [[0, at], [TILE * CELL_SIZE, at]], 'rgb(70 95 110 / 26%)', 1.1, [4, 4]);
    }
    grid.refresh();
  }
  const cells = scene.add
    .tileSprite(0, 0, map.width * CELL_SIZE, map.height * CELL_SIZE, 'grid')
    .setOrigin(0)
    .setTileScale(0.5);

  const zones = map.safeZones.flatMap((zone, index) => {
    const [w, h] = [zone.width * CELL_SIZE, zone.height * CELL_SIZE];
    const key = bake(
      scene,
      `safe-zone-${index}`,
      w,
      h,
      (ctx) => {
        ctx.fillStyle = 'rgb(120 205 140 / 34%)';
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
        for (let along = STRIPES; along < w + h; along += STRIPES) line(ctx, [[along, 0], [along - h, h]], 'rgb(35 120 75 / 26%)', 3);
        ctx.restore();
        const border = [[2, 2], [w - 2, 2], [w - 2, h - 2], [2, h - 2], [2, 2]] as const;
        line(ctx, border, '#fff8e8', 5, [9, 7]);
        line(ctx, border, '#1f7a4d', 2.8, [9, 7]);
      },
      false,
    );
    const [x, y] = [zone.x * CELL_SIZE, zone.y * CELL_SIZE];
    const label = scene.add
      .text(x + w / 2, y - 4, 'Safe Zone', {
        fontFamily: DISPLAY_FONT,
        fontSize: 19,
        color: '#17633c',
        stroke: '#fff8e8',
        strokeThickness: 6,
        resolution: 2,
      })
      .setOrigin(0.5, 1);
    return [image(scene, key).setPosition(x, y), whenFontLoads(label)];
  });
  return scene.add.container(0, 0, [cells, ...zones]).setDepth(5);
}
