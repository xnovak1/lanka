import type { ItemDefinition } from '../Item.ts';
import { staircase } from '../staircase.ts';

const SIZE = 2;
/** Each is as high as a Player can walk up, see `STEP_UP`. */
export const STAIRS = staircase(SIZE, 4);

/** They lead up to the right. Upside down, they are a sloping ceiling. */
export const stairs: ItemDefinition = {
  name: 'Stairs',
  description: 'Walk up without jumping.',
  category: 'platform',
  size: { width: SIZE, height: SIZE },
  rotations: 4,
  isFirm: true,
  solids: () => STAIRS,
};
