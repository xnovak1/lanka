import type { ItemDefinition } from '../Item.ts';
import { staircase } from '../staircase.ts';

/** Steps this small feel like a slope. */
const SLOPE = staircase(1, 4);

/** A triangle that fills the lower right half of its cell. The other half is in front of the glass. */
export const mirror: ItemDefinition = {
  name: 'Mirror',
  description: 'Sends laser bolts around the corner.',
  category: 'platform',
  size: { width: 1, height: 1 },
  rotations: 4,
  isFirm: true,
  isMirror: true,
  solids: () => SLOPE,
};
