import { afterEach, expect, test } from 'vitest';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { isRunOver } from '../../src/shared/simulation/run.ts';
import { TestRun } from '../support/TestRun.ts';

let run: TestRun;
afterEach(() => run.server.stop());

/** Something to stand on along a route, from its left edge to its right. */
interface Ledge {
  left: number;
  right: number;
}

const ledges = (...edges: [left: number, right: number][]): Ledge[] =>
  edges.map(([left, right]) => ({ left, right }));

const ROUTES = {
  low: ledges([0, 9], [11, 15], [18, 22], [24, 27], [30, 34], [36, 39], [40, 48]),
  // The first ledge hangs over the ground, so the way up begins before it.
  high: ledges([0, 5], [6, 10], [12, 16], [18, 25], [27, 30], [30, 31], [36, 40], [40, 48]),
};

/** What to hold to get from ledge to ledge: run to the edge, jump, and steer to the middle of the next. */
function steer(route: Ledge[]): () => Button[] {
  let at = 0;
  let airborne = false;
  return () => {
    const { x, vx, grounded } = run.body();
    if (grounded && airborne) at++;
    airborne = !grounded;
    const next = route[at + 1];
    if (!next) return ['right'];
    const goal = grounded ? next.right : (next.left + next.right) / 2;
    // Where the Player will come to rest, more or less.
    const ahead = x + vx * 0.1;
    const held: Button[] = Math.abs(goal - ahead) < 0.3 ? [] : [ahead < goal ? 'right' : 'left'];
    const atEdge = x > route[at]!.right - 0.5;
    if (!grounded || atEdge) held.push('jump');
    return held;
  };
}

test.each(['low', 'high'] as const)('the empty first Map can be finished along the %s route', async (name) => {
  run = await TestRun.start();
  const buttons = steer(ROUTES[name]);
  while (!isRunOver(run.state)) await run.play(2, buttons());
  expect(run.outcome()).toMatchObject({ type: 'finished' });
});
