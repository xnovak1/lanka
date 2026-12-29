import type Phaser from 'phaser';
import { definitionOf } from '../../../shared/items/catalogue.ts';
import { footprint, type Placement } from '../../../shared/items/placing.ts';
import { CELL_SIZE } from '../cells.ts';
import type { Drawing } from './Drawing.ts';
import { DRAWINGS } from './drawings.ts';

/** One Item as drawn on the Map. */
export class ItemFigure {
  readonly container: Phaser.GameObjects.Container;
  readonly #startState: unknown;
  readonly #animate: ReturnType<Drawing>;

  constructor(scene: Phaser.Scene, item: Placement) {
    const { size, startState } = definitionOf(item);
    const cells = footprint(item);
    // It turns around its middle.
    const unturned = scene.add.container((-size.width / 2) * CELL_SIZE, (-size.height / 2) * CELL_SIZE);
    this.container = scene.add
      .container((cells.x + cells.width / 2) * CELL_SIZE, (cells.y + cells.height / 2) * CELL_SIZE, unturned)
      .setAngle(item.rotation * 90);
    this.#startState = startState;
    this.#animate = DRAWINGS[item.type](scene, unturned);
    this.show();
  }

  /** Shows a step of the Run, or the start if there is none. */
  show(step = 0, state: unknown = this.#startState): void {
    this.#animate?.({ step, state });
  }

  destroy(): void {
    this.container.destroy();
  }
}
