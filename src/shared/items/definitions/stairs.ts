import type { ItemDefinition } from '../Item.ts';
import { staircase } from '../staircase.ts';

export const STAIRS_SIZE = 4;
/** Each step is as high as a Player can walk up, see `STEP_UP`. The space below them is free. */
export const STAIRS = staircase(STAIRS_SIZE, 2 * STAIRS_SIZE, 1);

/** They lead up to the right, or turned, to the left. */
export const stairs: ItemDefinition = {
  name: 'Stairs',
  description: 'Walk up without jumping.',
  category: 'platform',
  size: { width: STAIRS_SIZE, height: STAIRS_SIZE },
  rotations: 2,
  isFirm: true,
  solids: () => STAIRS,
};
