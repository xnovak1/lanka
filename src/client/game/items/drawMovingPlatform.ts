import { movingPlatformOffset } from '../../../shared/items/definitions/movingPlatform.ts';
import { MOVING_PLATFORM_TRAVEL } from '../../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const WIDTH = 2 * CELL_SIZE;
const MIDDLE = CELL_SIZE / 2;

/** A wooden cart with an arrow each way, on a rail that shows how far it goes. */
export const drawMovingPlatform: Drawing = (scene, figure) => {
  const end = WIDTH / 2 + MOVING_PLATFORM_TRAVEL * CELL_SIZE;
  const rail = scene.add.graphics();
  rail.lineStyle(4, INK, 0.45).lineBetween(WIDTH / 2, MIDDLE, end, MIDDLE);
  rail.fillStyle(INK, 0.6).fillCircle(WIDTH / 2, MIDDLE, 6).fillCircle(end, MIDDLE, 6);

  const cart = scene.add.graphics();
  cart.fillStyle(INK).fillRoundedRect(0, 0, WIDTH, CELL_SIZE, 8);
  cart.fillStyle(0xe0a04a).fillRoundedRect(3, 3, WIDTH - 6, CELL_SIZE - 6, 6);
  cart.fillStyle(0xffd592).fillRoundedRect(7, 6, WIDTH - 14, 5, 2);
  cart.fillStyle(0xfffdf6).fillTriangle(12, 19, 22, 13, 22, 25).fillTriangle(WIDTH - 12, 19, WIDTH - 22, 13, WIDTH - 22, 25);
  figure.add([rail, cart]);
  return ({ step }) => cart.setX(movingPlatformOffset(step) * CELL_SIZE);
};
