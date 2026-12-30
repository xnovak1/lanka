import type { ItemDefinition } from '../Item.ts';

/** Lies on things like ice. What it does to Players is in `coatings.ts` too. */
export const honey: ItemDefinition = {
  name: 'Honey',
  description: 'Sticky floor or wall. Slow steps, small jumps.',
  category: 'helper',
  size: { width: 3, height: 1 },
  rotations: 4,
  isCoating: true,
};
