import { SAW_SECONDS, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import { backAndForth } from '../backAndForth.ts';
import type { ItemDefinition } from '../Item.ts';

/** How many cells long the track is, with the one the saw is placed on. The blade stays within them. */
export const SAW_TRACK = 4;
/** Half the side of the deadly square, which lies inside the round blade. */
const BLADE = 0.35;

/** How long the blade takes from one end of the track to the other. */
export const SAW_TURN_STEPS = SAW_SECONDS * STEPS_PER_SECOND;

/** Where the middle of the blade is along the track, in cells. It slows down at both ends. */
export function sawAt(step: number): number {
  return 0.5 + (SAW_TRACK - 1) * backAndForth(step, SAW_SECONDS);
}

/** The track leads to the right. Only the cell where it starts has to be free. */
export const saw: ItemDefinition = {
  name: 'Saw',
  description: 'Runs back and forth on its track.',
  category: 'trap',
  size: { width: 1, height: 1 },
  rotations: 4,
  reach: [{ x: 1, y: 0, width: SAW_TRACK - 1, height: 1 }],
  danger: ({ step }) => [{ x: sawAt(step) - BLADE, y: 0.5 - BLADE, width: 2 * BLADE, height: 2 * BLADE }],
};
