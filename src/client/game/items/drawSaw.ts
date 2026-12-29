import Phaser from 'phaser';
import { SAW_TRACK, sawAt } from '../../../shared/items/definitions/saw.ts';
import { CELL_SIZE, DANGER, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const TEETH = 10;
const TIP = 15;
const GAP = 11;
/** Radians per step. */
const SPIN = 0.2;

/** A steel blade on a dark rail that shows how far it goes. */
export const drawSaw: Drawing = (scene, figure) => {
  const end = SAW_TRACK * CELL_SIZE - MIDDLE;
  const rail = scene.add.graphics();
  rail.lineStyle(8, INK).lineBetween(MIDDLE, MIDDLE, end, MIDDLE);
  rail.lineStyle(3, 0xaab4d6).lineBetween(MIDDLE, MIDDLE, end, MIDDLE);
  for (const x of [MIDDLE, end]) {
    rail.fillStyle(INK).fillCircle(x, MIDDLE, 7);
    rail.fillStyle(0xaab4d6).fillCircle(x, MIDDLE, 4);
  }

  const blade = scene.add.graphics({ y: MIDDLE, lineJoin: 'round' });
  const outline = Array.from({ length: 2 * TEETH }, (_, i) => {
    const angle = (i * Math.PI) / TEETH;
    const radius = i % 2 === 0 ? TIP : GAP;
    return new Phaser.Math.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  blade.fillStyle(0xf4f7ff).fillPoints(outline, true);
  blade.lineStyle(2.5, INK).strokePoints(outline, true);
  blade.fillStyle(DANGER).fillCircle(0, 0, 7.5);
  blade.fillStyle(INK).fillCircle(0, 0, 2.5);
  figure.add([rail, blade]);

  return ({ step }) => {
    blade.setX(sawAt(step) * CELL_SIZE).setRotation(step * SPIN);
  };
};
