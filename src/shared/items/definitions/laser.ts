import { LASER } from '../../simulation/tuning.ts';
import type { ItemDefinition } from '../Item.ts';

/** It is only solid itself. What it fires is what kills. */
export const laser: ItemDefinition = {
  name: 'Laser',
  description: 'Fires a bolt every second.',
  category: 'trap',
  size: { width: 1, height: 1 },
  rotations: 4,
  isFirm: true,
  solids: () => [{ x: 0, y: 0, width: 1, height: 1 }],
  fires: LASER,
};
