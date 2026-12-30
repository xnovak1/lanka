import type { ItemDefinition } from '../Item.ts';

export const block: ItemDefinition = {
  name: 'Block',
  description: 'Stand on it, or get in the way.',
  category: 'platform',
  size: { width: 1, height: 1 },
  rotations: 1,
  isFirm: true,
  solids: () => [{ x: 0, y: 0, width: 1, height: 1 }],
};
