import { FIRE, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import type { ItemDefinition } from '../Item.ts';

/** How many cells the flames shoot out beyond its own. */
const REACH = 2;
/** Where the flames leave the nozzle, in cells from the top. */
export const NOZZLE = 1.5;
/** How many cells long the flames are. */
export const FLAME_LENGTH = NOZZLE + REACH;

/**
 * Whether every fire on the Map burns at a step, which can lie between two whole ones. There is nothing in
 * between: whenever Players see flames, those kill.
 */
export function isBurning(step: number): boolean {
  return (step / STEPS_PER_SECOND) % (FIRE.offSeconds + FIRE.burningSeconds) >= FIRE.offSeconds;
}

/** The nozzle is at the bottom and points up. Players can walk through it. */
export const flamethrower: ItemDefinition = {
  name: 'Flamethrower',
  description: 'Shoots long flames in bursts.',
  category: 'trap',
  size: { width: 1, height: 2 },
  rotations: 4,
  reach: [{ x: 0, y: -REACH, width: 1, height: REACH }],
  danger: ({ step }) => (isBurning(step) ? [{ x: 0.2, y: -REACH, width: 0.6, height: FLAME_LENGTH }] : []),
};
