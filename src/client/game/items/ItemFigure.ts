import Phaser from 'phaser';
import type { ItemDefinition } from '../../../shared/items/Item.ts';
import { definitionOf } from '../../../shared/items/catalogue.ts';
import { footprint, type Placement } from '../../../shared/items/placing.ts';
import { CELL_SIZE } from '../cells.ts';
import type { Drawing } from './Drawing.ts';
import { DRAWINGS } from './drawings.ts';
import type { Surroundings } from './Surroundings.ts';

/** Where Items cross, Traps are in front, so that nothing deadly is hidden. All are behind Combos and Players. */
const DEPTHS: Record<ItemDefinition['category'], number> = { platform: 0.1, helper: 0.2, trap: 0.3, bomb: 0.4 };
const BACKGROUND_DEPTH = 0.05;
/** Items that leave their cells pass in front of others in their category that don't. */
const MOVING_DEPTH = 0.05;
/** In front of everything that it can lie on. */
const COATING_DEPTH = 0.36;

/** One Item as drawn on the Map. */
export class ItemFigure {
  /** What is drawn in the background, and in front of that the Item itself. */
  readonly containers: readonly [Phaser.GameObjects.Container, Phaser.GameObjects.Container];
  readonly #startState: unknown;
  readonly #animate: ReturnType<Drawing>;

  constructor(scene: Phaser.Scene, item: Placement, surroundings: Surroundings = {}) {
    const { size, startState, category, reach, isCoating } = definitionOf(item);
    const cells = footprint(item);
    // They turn around the middle of the Item.
    const layer = (depth: number) => {
      const unturned = scene.add.container((-size.width / 2) * CELL_SIZE, (-size.height / 2) * CELL_SIZE);
      const turned = scene.add
        .container((cells.x + cells.width / 2) * CELL_SIZE, (cells.y + cells.height / 2) * CELL_SIZE, unturned)
        .setAngle(item.rotation * 90)
        .setDepth(depth);
      // Undoes all of that again.
      const onMap = scene.add.container(0, 0).setAngle(-item.rotation * 90);
      const { x, y } = new Phaser.Math.Vector2(-turned.x, -turned.y).rotate(-item.rotation * (Math.PI / 2));
      onMap.setPosition(x + (size.width / 2) * CELL_SIZE, y + (size.height / 2) * CELL_SIZE);
      return { unturned, turned, onMap };
    };
    const [background, front] = [layer(BACKGROUND_DEPTH), layer(isCoating ? COATING_DEPTH : DEPTHS[category] + (reach ? MOVING_DEPTH : 0))];
    this.containers = [background.turned, front.turned];
    this.#startState = startState;
    this.#animate = DRAWINGS[item.type](scene, front.unturned, background.unturned, {
      ...surroundings,
      onMap: front.onMap,
      behindOnMap: background.onMap,
    });
    for (const { unturned, onMap } of [background, front]) unturned.add(onMap);
    this.show();
  }

  /** Shows a step of the Run, or the start if there is none. */
  show(step = 0, state: unknown = this.#startState): void {
    this.#animate?.({ step, state });
  }

  destroy(): void {
    for (const container of this.containers) container.destroy();
  }
}
