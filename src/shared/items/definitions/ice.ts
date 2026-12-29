import { boxesOverlap } from '../../simulation/collision.ts';
import { bodyBox } from '../../simulation/movement.ts';
import type { ItemDefinition } from '../Item.ts';
import { footprint } from '../placing.ts';

/** How far below the feet the ground still counts as stood on. */
const SOLE = 0.01;

export const ice: ItemDefinition = {
  name: 'Ice',
  description: 'Hard to stop or turn on.',
  category: 'helper',
  size: { width: 3, height: 1 },
  rotations: 1,
  solids: () => [{ x: 0, y: 0, width: 3, height: 1 }],
  affect(body, item) {
    if (!body.grounded) return body;
    const soles = { ...bodyBox(body), y: body.y, height: SOLE };
    return boxesOverlap(soles, footprint(item)) ? { ...body, slippery: true } : body;
  },
};
