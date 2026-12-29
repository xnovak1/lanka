import { standsOn } from '../../simulation/carrying.ts';
import { CRUMBLING_PLATFORM_SECONDS, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import type { ItemDefinition } from '../Item.ts';
import { onMap } from '../placing.ts';

/** The step in which somebody first stood on it, or null. */
export type SteppedOn = number | null;

export const CRUMBLING_PLATFORM_STEPS = Math.round(CRUMBLING_PLATFORM_SECONDS * STEPS_PER_SECOND);

const PLATFORM = { x: 0, y: 0, width: 2, height: 1 };

export const crumblingPlatform: ItemDefinition<SteppedOn> = {
  name: 'Crumbling Platform',
  description: 'Breaks soon after somebody steps on it.',
  category: 'platform',
  size: { width: PLATFORM.width, height: PLATFORM.height },
  rotations: 1,
  solids: ({ step, state }) => (state !== null && step - state > CRUMBLING_PLATFORM_STEPS ? [] : [PLATFORM]),
  startState: null,
  nextState(bodies, item, { step, state }) {
    if (state !== null) return state;
    const platform = onMap(item, PLATFORM);
    return bodies.some((body) => standsOn(body, platform)) ? step : null;
  },
};
