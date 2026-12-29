import type { ItemDefinition } from '../Item.ts';

/** They point up. The box is smaller than the drawing, so that nobody dies without touching them. */
export const spikes: ItemDefinition = {
  name: 'Spikes',
  description: 'Deadly to touch.',
  category: 'trap',
  size: { width: 1, height: 1 },
  rotations: 4,
  danger: () => [{ x: 0.15, y: 0.3, width: 0.7, height: 0.7 }],
};
