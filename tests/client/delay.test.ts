import { expect, test } from 'vitest';
import { RoundTrips } from '../../src/client/netcode/RoundTrips.ts';
import { SendAhead } from '../../src/client/netcode/SendAhead.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { createWorld } from '../../src/shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { delayedRun, largestError } from '../support/delayedRun.ts';
import { seededRandom } from '../support/seededRandom.ts';

const sky = Array.from({ length: 12 }, () => '.'.repeat(60));
const FIELD = createWorld(drawnMap([...sky, `${'.'.repeat(30)}S${'.'.repeat(28)}F`, '#'.repeat(60)]), []);
const SECOND = STEPS_PER_SECOND;

/** Runs and jumps this way and that, changing six times a second. */
function restless(random: () => number): () => Button[] {
  let held: Button[] = [];
  return () => {
    if (random() < 0.1) {
      const [way, jump] = [random(), random()];
      held = [...(way < 0.4 ? ['left' as const] : way < 0.85 ? ['right' as const] : []), ...(jump < 0.3 ? ['jump' as const] : [])];
    }
    return held;
  };
}

/** Asks the server for this many answers before a Match, over the same connection. */
function measure(delay: () => number, answers: number): RoundTrips {
  const trips = new RoundTrips();
  for (let i = 0; i < answers; i++) {
    trips.asked(i * 1000);
    trips.answered(i * 1000 + ((delay() + delay()) * 1000) / SECOND);
  }
  return trips;
}

test.each([
  { ms: 17, delay: 1, jitter: 0 },
  { ms: 50, delay: 3, jitter: 0 },
  { ms: 50, delay: 3, jitter: 2 },
  { ms: 67, delay: 4, jitter: 0 },
  { ms: 100, delay: 6, jitter: 0 },
  { ms: 100, delay: 6, jitter: 2 },
  { ms: 133, delay: 8, jitter: 0 },
])(
  'the own Player is never corrected in any Run, at $ms ms each way with up to $jitter steps of jitter',
  ({ delay: least, jitter }) => {
    for (let seed = 1; seed <= 10; seed++) {
      const random = seededRandom(seed);
      const delay = () => least + Math.floor(random() * (jitter + 1));
      const trips = measure(delay, 5);
      const ahead = new SendAhead(() => trips.slowest);
      for (let run = 1; run <= 2; run++) {
        const shown = delayedRun({ world: FIELD, frames: 8 * SECOND, delay, ana: restless(random), ahead });
        expect(shown.length).toBeGreaterThan(7 * SECOND);
        expect(largestError(shown), `seed ${seed}, Run ${run}`).toBeLessThan(0.01);
      }
    }
  },
);

test('what one Run taught about the delay still counts in the next', () => {
  const random = seededRandom(1);
  const delay = () => 6;
  // Nothing was measured, so the first Run begins too close to the server.
  const ahead = new SendAhead();
  const play = () => delayedRun({ world: FIELD, frames: 6 * SECOND, delay, ana: restless(random), ahead });
  expect(largestError(play())).toBeGreaterThan(0.1);
  expect(largestError(play())).toBeLessThan(0.01);
});

test('the Player can still be moved after answers took so long that the server would refuse inputs that early', () => {
  const ahead = new SendAhead(() => 5000);
  const shown = delayedRun({ world: FIELD, frames: 5 * SECOND, delay: () => 3, ana: () => ['right'], ahead });
  expect(shown.at(-1)!.truth.x).toBeGreaterThan(shown[0]!.truth.x + 5);
});

test('one slow answer does not count, because the page may just have been busy', () => {
  const trips = new RoundTrips();
  expect(trips.slowest).toBeUndefined();
  for (const [index, time] of [90, 700, 110, 100].entries()) {
    trips.asked(index * 1000);
    trips.answered(index * 1000 + time);
  }
  expect(trips.slowest).toBe(110);
});
