import type Phaser from 'phaser';
import type { Combo } from '../../../shared/items/combos/catalogue.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import { COMBO_DRAWINGS } from './comboDrawings.ts';

/** In front of all Items, and behind the Players. */
const DEPTH = 0.5;

/** What a Combo adds to the figures of its two Items. */
export class ComboFigure {
  readonly container: Phaser.GameObjects.Container;
  readonly #animate: (step: number) => void;

  constructor(scene: Phaser.Scene, { type, parts }: Combo, map: GameMap) {
    this.container = scene.add.container(0, 0).setDepth(DEPTH);
    this.#animate = COMBO_DRAWINGS[type](scene, this.container, parts, map);
    this.show();
  }

  /** Shows a step of the Run, or the start if there is none. */
  show(step = 0): void {
    this.#animate(step);
  }

  destroy(): void {
    this.container.destroy();
  }
}
