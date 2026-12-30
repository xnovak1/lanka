import type { ItemDefinition } from '../Item.ts';

/** What it does to Players is in `coatings.ts`, because that depends on what it lies on. */
export const ice: ItemDefinition = {
  name: 'Ice',
  description: 'Freezes a floor or a wall. No grip, no wall jumps.',
  category: 'helper',
  size: { width: 3, height: 1 },
  rotations: 4,
  isCoating: true,
};
