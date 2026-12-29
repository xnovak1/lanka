import type Phaser from 'phaser';
import { ITEM_TYPES, ITEMS, type ItemType } from '../../../shared/items/catalogue.ts';
import { CELL_SIZE } from '../cells.ts';
import { ItemFigure } from './ItemFigure.ts';

/** Drawn larger than on the Map, so that they stay sharp. */
const SCALE = 2;
/** Pixels around the cells, for whatever sticks out. */
const MARGIN = 4;

/** Calls back with a picture of every type of Item, as a URL for the page around the game. */
export function takeItemPictures(scene: Phaser.Scene, taken: (type: ItemType, url: string) => void): void {
  for (const type of ITEM_TYPES) {
    const { width, height } = ITEMS[type].size;
    const [w, h] = [width * CELL_SIZE * SCALE + 2 * MARGIN, height * CELL_SIZE * SCALE + 2 * MARGIN];
    const texture = scene.textures.addDynamicTexture(`picture-${type}`, w, h);
    if (!texture) continue;
    const figure = new ItemFigure(scene, { type, x: 0, y: 0, rotation: 0 });
    figure.container.setScale(SCALE).setPosition(w / 2, h / 2);
    texture.draw(figure.container).render();
    figure.destroy();
    texture.snapshot((image) => {
      if (image instanceof HTMLImageElement) taken(type, image.src);
      texture.destroy();
    });
  }
}
