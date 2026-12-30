import Phaser from 'phaser';
import { findCombos } from '../../../shared/items/combos/catalogue.ts';
import type { PlacedItem } from '../../../shared/items/Item.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import type { ItemsMoment } from '../../../shared/simulation/run.ts';
import { PIXEL } from '../cells.ts';
import { ComboFigure } from './ComboFigure.ts';
import { ItemFigure } from './ItemFigure.ts';
import { surroundingsOf } from './Surroundings.ts';

const POP_MS = 350;
const POP_HEIGHT = 32;

/** Every Item on the Map with its Fixtures, and the Combos they form. */
export class ItemFigures {
  readonly #scene: Phaser.Scene;
  readonly #map: GameMap;
  readonly #figures = new Map<string, ItemFigure>();
  /** What each figure was drawn for, because another Item can change it. */
  readonly #drawnFor = new Map<string, string>();
  #combos: readonly ComboFigure[] = [];
  #items: readonly PlacedItem[] | undefined;

  constructor(scene: Phaser.Scene, map: GameMap) {
    this.#scene = scene;
    this.#map = map;
  }

  /** Adds and removes figures so that exactly these Items are shown. */
  update(items: readonly PlacedItem[]): void {
    if (items === this.#items) return;
    const isFirst = !this.#items;
    this.#items = items;
    const all = [...this.#map.fixtures, ...items];
    const ids = new Set(all.map(({ id }) => id));
    for (const [id, figure] of this.#figures) {
      if (ids.has(id)) continue;
      figure.destroy();
      this.#figures.delete(id);
    }
    for (const item of all) {
      const surroundings = surroundingsOf(this.#map, items, item);
      const wanted = JSON.stringify(surroundings);
      const before = this.#figures.get(item.id);
      if (before && this.#drawnFor.get(item.id) === wanted) continue;
      before?.destroy();
      const figure = new ItemFigure(this.#scene, item, surroundings);
      this.#drawnFor.set(item.id, wanted);
      this.#figures.set(item.id, figure);
      if (!isFirst && !before) this.#popIn(figure);
    }
    for (const combo of this.#combos) combo.destroy();
    this.#combos = findCombos(items).map((combo) => new ComboFigure(this.#scene, combo, this.#map));
  }

  /** Shows them at one moment of a Run, or at its start. */
  show(moment?: ItemsMoment): void {
    for (const [id, figure] of this.#figures) figure.show(moment?.step, moment?.items[id]);
    for (const combo of this.#combos) combo.show(moment?.step);
  }

  /** Drops into its cell in whole pixels, because growing would make them uneven. */
  #popIn({ containers: [background, front] }: ItemFigure): void {
    for (const container of [background, front]) {
      const { y } = container;
      this.#scene.tweens.add({
        targets: container,
        y: { from: y - POP_HEIGHT, to: y },
        ease: (progress: number) => Math.round(Phaser.Math.Easing.Bounce.Out(progress) * (POP_HEIGHT / PIXEL)) / (POP_HEIGHT / PIXEL),
        duration: POP_MS,
      });
    }
  }
}
