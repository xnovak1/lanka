import type { ItemDefinition } from '../Item.ts';

/** One of two ends. What goes into one comes out of the other, see `portals.ts`. */
export const portal: ItemDefinition = {
  name: 'Portal',
  description: 'Two ends. Players and bolts go in one and out the other.',
  category: 'helper',
  size: { width: 1, height: 2 },
  rotations: 1,
  isPair: true,
};
