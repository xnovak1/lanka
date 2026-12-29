import { MOVING_PLATFORM_SECONDS, MOVING_PLATFORM_TRAVEL, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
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
  const oneWay = MOVING_PLATFORM_SECONDS * STEPS_PER_SECOND;
  const phase = (step / oneWay) % 2;
  const progress = phase < 1 ? phase : 2 - phase;
  return MOVING_PLATFORM_TRAVEL * progress * progress * (3 - 2 * progress);
}
