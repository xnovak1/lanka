import type { ItemDefinition } from '../Item.ts';

/** What goes into one comes out of the one it is linked with, see `portals.ts`. */
export const portal: ItemDefinition = {
  name: 'Portal',
  description: 'Two of them link up. Anyone can place the other.',
  category: 'helper',
  size: { width: 1, height: 2 },
  rotations: 1,
  maxOnMap: 2,
};
