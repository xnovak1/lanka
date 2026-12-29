import { FIRE, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import type { ItemDefinition } from '../Item.ts';

export type Fire = 'safe' | 'warning' | 'burning';

const LIGHTS_UP = FIRE.safeSeconds;
const BURNS = LIGHTS_UP + FIRE.warningSeconds;
const GOES_OUT = BURNS + FIRE.burningSeconds;

/** What every fire on the Map is doing at a step, which can lie between two whole ones. */
export function fireAt(step: number): Fire {
  const seconds = (step / STEPS_PER_SECOND) % GOES_OUT;
  if (seconds < LIGHTS_UP) return 'safe';
  return seconds < BURNS ? 'warning' : 'burning';
}

/** Wide at the bottom and narrow at the top, like the flames. */
const FLAMES = [
  { x: 0.2, y: 0.9, width: 0.6, height: 0.9 },
  { x: 0.35, y: 0.25, width: 0.3, height: 0.65 },
];

/** The hearth is in the lower cell, with the flames above it. Players can walk through both. */
export const fireplace: ItemDefinition = {
  name: 'Fireplace',
  description: 'Burns in bursts. Sparks warn you.',
  category: 'trap',
  size: { width: 1, height: 2 },
  rotations: 4,
  danger: ({ step }) => (fireAt(step) === 'burning' ? FLAMES : []),
};
