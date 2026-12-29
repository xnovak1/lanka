import type Phaser from 'phaser';
import type { PlacedItem } from '../../../shared/items/Item.ts';
import type { RunState } from '../../../shared/simulation/run.ts';
import { ItemFigure } from './ItemFigure.ts';

const POP_MS = 250;

/** Every Item on the Map. */
export class ItemFigures {
  readonly #scene: Phaser.Scene;
  readonly #figures = new Map<string, ItemFigure>();
  #items: readonly PlacedItem[] | undefined;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  /** Adds and removes figures so that exactly these Items are shown. */
  update(items: readonly PlacedItem[]): void {
    if (items === this.#items) return;
    const isFirst = !this.#items;
    this.#items = items;
    const ids = new Set(items.map(({ id }) => id));
    for (const [id, figure] of this.#figures) {
      if (ids.has(id)) continue;
      figure.destroy();
      this.#figures.delete(id);
    }
    for (const item of items) {
      if (this.#figures.has(item.id)) continue;
      const figure = new ItemFigure(this.#scene, item);
      this.#figures.set(item.id, figure);
      if (!isFirst) this.#popIn(figure);
    }
  }

  /** Shows them at one moment of a Run, or at its start. */
  show(moment?: Pick<RunState, 'step' | 'items'>): void {
    for (const [id, figure] of this.#figures) figure.show(moment?.step, moment?.items[id]);
  }

  #popIn(figure: ItemFigure): void {
    this.#scene.tweens.add({
      targets: figure.container,
      scale: { from: 1.5, to: 1 },
      ease: 'Back.easeOut',
      duration: POP_MS,
    });
  }
}
