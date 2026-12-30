import { MOVING_PLATFORM_SECONDS, MOVING_PLATFORM_TRAVEL } from '../../simulation/tuning.ts';
import { backAndForth } from '../backAndForth.ts';
import type { ItemDefinition } from '../Item.ts';

const SIZE = { width: 2, height: 1 };

export const movingPlatform: ItemDefinition = {
  name: 'Moving Platform',
  description: 'Slides back and forth, and takes you along.',
  category: 'platform',
  size: SIZE,
  rotations: 4,
  reach: [{ x: 0, y: 0, width: SIZE.width + MOVING_PLATFORM_TRAVEL, height: SIZE.height }],
  solids: ({ step }) => [{ x: movingPlatformOffset(step), y: 0, ...SIZE }],
};

/** How many cells it is away from where it was placed. It slows down before it turns around. */
export function movingPlatformOffset(step: number): number {
  return MOVING_PLATFORM_TRAVEL * backAndForth(step, MOVING_PLATFORM_SECONDS);
}
