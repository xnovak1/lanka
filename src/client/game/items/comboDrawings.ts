import type Phaser from 'phaser';
import type { Parts } from '../../../shared/items/combos/Combo.ts';
import type { ComboType } from '../../../shared/items/combos/catalogue.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import { drawFlamethrower } from './drawFlamethrower.ts';

/**
 * Draws what a Combo adds to its two Items, by adding Game Objects to `figure`. Unlike in the drawing of
 * an Item, (0, 0) is the top left corner of the Map. Returns a function that shows a step of the Run,
 * which can lie between two whole ones.
 */
export type ComboDrawing = (
  scene: Phaser.Scene,
  figure: Phaser.GameObjects.Container,
  parts: Parts,
  map: GameMap,
) => (step: number) => void;

/** What every type of Combo looks like, in alphabetical order. */
export const COMBO_DRAWINGS: Record<ComboType, ComboDrawing> = {
  flamethrower: drawFlamethrower,
};
