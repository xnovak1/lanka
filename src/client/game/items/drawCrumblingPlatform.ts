import Phaser from 'phaser';
import { CRUMBLING_PLATFORM_STEPS, type SteppedOn } from '../../../shared/items/definitions/crumblingPlatform.ts';
import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const PIECES = 3;
const PIECE_WIDTH = (2 * CELL_SIZE) / PIECES;
/** How long the pieces fall before they are gone. */
const FALLING_STEPS = 35;

/** Cracked clay. It shakes once somebody has stepped on it, and then its pieces fall. */
export const drawCrumblingPlatform: Drawing = (scene, figure) => {
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    const g = scene.add.graphics({ lineJoin: 'round' });
    const [left, top] = [-PIECE_WIDTH / 2, -CELL_SIZE / 2];
    g.fillStyle(INK).fillRoundedRect(left, top, PIECE_WIDTH, CELL_SIZE, 5);
    g.fillStyle(0xd98a62).fillRoundedRect(left + 2, top + 3, PIECE_WIDTH - 4, CELL_SIZE - 6, 3);
    g.fillStyle(0xf2b48c).fillRoundedRect(left + 4, top + 5, PIECE_WIDTH - 8, 4, 2);
    const crack = [
      [index * 3 - 4, top + 3],
      [3 - index * 3, -4],
      [index * 2 - 4, 4],
      [2, 12],
    ].map(([x, y]) => new Phaser.Math.Vector2(x, y));
    g.lineStyle(2, INK).strokePoints(crack);
    return g;
  });
  figure.add(pieces);

  return ({ step, state }) => {
    const steppedOn = state as SteppedOn;
    // Between two states, the step can be a little earlier than the one it remembers.
    const age = steppedOn === null ? 0 : Math.max(0, step - steppedOn);
    const fallen = Math.max(0, age - CRUMBLING_PLATFORM_STEPS);
    const shake = fallen > 0 ? 0 : (2.5 * age) / CRUMBLING_PLATFORM_STEPS + (age > 0 ? 1.5 : 0);
    pieces.forEach((piece, index) => {
      const side = index - (PIECES - 1) / 2;
      piece
        .setPosition(
          (index + 0.5) * PIECE_WIDTH + Math.sin(age * 1.9 + index * 2) * shake + side * fallen * 0.5,
          CELL_SIZE / 2 + Math.cos(age * 2.3 + index) * shake * 0.6 + fallen * fallen * 0.12,
        )
        .setAngle(side * fallen * 3)
        .setAlpha(Math.max(0, 1 - fallen / FALLING_STEPS));
    });
  };
};
