import { STEPS_PER_SECOND } from '../simulation/tuning.ts';

/** How far something has gone, from 0 to 1, that goes back and forth and slows down before it turns around. */
export function backAndForth(step: number, secondsOneWay: number): number {
  const phase = (step / (secondsOneWay * STEPS_PER_SECOND)) % 2;
  const progress = phase < 1 ? phase : 2 - phase;
  return progress * progress * (3 - 2 * progress);
}
