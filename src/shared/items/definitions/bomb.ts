import type { ItemDefinition } from '../Item.ts';

/** Its reach is the area it clears. It explodes before the Run, so it does nothing in one. */
export const bomb: ItemDefinition = {
  name: 'Bomb',
  description: 'Clears away the Items around it.',
  category: 'bomb',
  size: { width: 1, height: 1 },
  rotations: 1,
  reach: [{ x: -1, y: -1, width: 3, height: 3 }],
};
