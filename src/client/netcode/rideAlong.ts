import type { PlayerId } from '../../shared/protocol.ts';
import { ride } from '../../shared/simulation/carrying.ts';
import { followSolids, type Runner, type RunState, type World } from '../../shared/simulation/run.ts';

/**
 * Keeps the other Players on the moving Items they stand on. They are drawn as they were at `past`, but
 * Items as they are at a later step, in time with the own Player.
 */
export function rideAlong(
  runners: Readonly<Record<PlayerId, Runner>>,
  world: World,
  past: Pick<RunState, 'step' | 'items'>,
  itemStep: number,
): Record<PlayerId, Runner> {
  const solids = followSolids(world, past.items, past.step, itemStep);
  return Object.fromEntries(
    Object.entries(runners).map(([id, runner]) => [id, { ...runner, body: ride(runner.body, solids) }]),
  );
}
