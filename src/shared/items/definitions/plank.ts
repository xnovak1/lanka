import type { ItemDefinition } from '../Item.ts';

/** In cells. */
export const PLANK_LENGTH = 4;

export const plank: ItemDefinition = {
  name: 'Plank',
  description: 'A long step, or a wall on its end.',
  category: 'platform',
  size: { width: PLANK_LENGTH, height: 1 },
  rotations: 2,
  isFirm: true,
  solids: () => [{ x: 0, y: 0, width: PLANK_LENGTH, height: 1 }],
};
