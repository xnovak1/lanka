import type Phaser from 'phaser';
import { ITEM_TYPES, ITEMS, type ItemType } from '../../../shared/items/catalogue.ts';
import { AXE_SWING_STEPS } from '../../../shared/items/definitions/axe.ts';
import type { Box } from '../../../shared/simulation/collision.ts';
import { FIRE, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE } from '../cells.ts';
import { ItemFigure } from './ItemFigure.ts';

/** Three screen pixels per pixel of the art, or two or one for whatever would be too large for its card. */
const scaleOf = (width: number, height: number) => (height > 3 ? 0.5 : width > 3 || height > 2 ? 1 : 1.5);
/** Pixels around the cells, for whatever sticks out. */
const MARGIN = 6;
/** A step at which an Item shows better what it does than at the start of a Run. */
const POSES: Partial<Record<ItemType, number>> = {
  axe: AXE_SWING_STEPS / 2,
  flamethrower: (FIRE.offSeconds + FIRE.burningSeconds / 2) * STEPS_PER_SECOND,
};

/** What to show of an Item, in cells, if most of it is outside its own. */
const VIEWS: Partial<Record<ItemType, Box>> = {
  axe: { x: -0.75, y: 0, width: 2.5, height: 5 },
};

/** Calls back with a picture of every type of Item, as a URL for the page around the game. */
export function takeItemPictures(scene: Phaser.Scene, taken: (type: ItemType, url: string) => void): void {
  for (const type of ITEM_TYPES) {
    const { size } = ITEMS[type];
    const { x, y, width, height } = VIEWS[type] ?? { x: 0, y: 0, ...size };
    const scale = scaleOf(width, height);
    const [w, h] = [width * CELL_SIZE * scale + 2 * MARGIN, height * CELL_SIZE * scale + 2 * MARGIN];
    const texture = scene.textures.addDynamicTexture(`picture-${type}`, w, h);
    if (!texture) continue;
    const figure = new ItemFigure(scene, { type, x: 0, y: 0, rotation: 0 });
    figure.show(POSES[type]);
    // Without the background, most of which would be outside.
    const [, item] = figure.containers;
    // Its position is that of the middle of its cells.
    const [right, down] = [size.width / 2 - x, size.height / 2 - y];
    item.setScale(scale).setPosition(MARGIN + right * CELL_SIZE * scale, MARGIN + down * CELL_SIZE * scale);
    texture.draw(item).render();
    figure.destroy();
    texture.snapshot((image) => {
      if (image instanceof HTMLImageElement) taken(type, image.src);
      texture.destroy();
    });
  }
}
