import { SAW_SECONDS, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import type { ItemDefinition } from '../Item.ts';

/** How many cells long the track is, with the one the saw is placed on. The blade stays within them. */
export const SAW_TRACK = 4;
/** Half the side of the deadly square, which lies inside the round blade. */
const BLADE = 0.35;

/** How long the blade takes from one end of the track to the other. */
export const SAW_TURN_STEPS = (SAW_SECONDS * STEPS_PER_SECOND) / 2;

/** Where the middle of the blade is along the track, in cells. It slows down at both ends. */
export function sawAt(step: number): number {
  const turns = step / (2 * SAW_TURN_STEPS);
  const there = 1 - Math.abs(1 - 2 * (turns % 1));
  return 0.5 + (SAW_TRACK - 1) * there * there * (3 - 2 * there);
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
