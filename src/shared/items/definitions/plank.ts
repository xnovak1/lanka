import type { ItemDefinition } from '../Item.ts';

export const plank: ItemDefinition = {
  name: 'Plank',
  description: 'A long step, or a wall on its end.',
  category: 'platform',
  size: { width: 3, height: 1 },
  rotations: 2,
  solids: () => [{ x: 0, y: 0, width: 3, height: 1 }],
};
