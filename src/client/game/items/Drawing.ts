import type Phaser from 'phaser';
import type { Moment } from '../../../shared/items/Item.ts';
import type { Surroundings } from './Surroundings.ts';

/** For what depends on where the Item is. Both containers have (0, 0) at the top left corner of the Map. */
export interface Place extends Surroundings {
  /** In front of what is in the figure. */
  readonly onMap: Phaser.GameObjects.Container;
  /** Behind all Items. */
  readonly behindOnMap: Phaser.GameObjects.Container;
}

/**
 * Draws one type of Item by adding Game Objects to `figure`. Its (0, 0) is the top left corner of the
 * unturned Item, one cell is `CELL_SIZE` pixels, and it is turned for you. That way it has the same
 * coordinates as the boxes in the Item's definition.
 *
 * Whatever it does to the space around it, but isn't part of it, goes into `background`, which has the same
 * coordinates and is behind all Items.
 *
 * Use `place` for what depends on the Map or on other Items. Without them, as in the Offer, it says nothing.
 *
 * If the Item moves or changes, return a function that shows a moment. It is called every frame, with a
 * step that can lie between two whole ones. Outside a Run that is the start of the Run.
 */
export type Drawing = (
  scene: Phaser.Scene,
  figure: Phaser.GameObjects.Container,
  background: Phaser.GameObjects.Container,
  place: Place,
) => ((moment: Moment) => void) | void;
