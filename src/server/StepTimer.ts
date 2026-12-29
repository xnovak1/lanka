import { STEPS_PER_SECOND } from '../shared/simulation/tuning.ts';
import type { Clock } from './Clock.ts';

/** A small part of a step, so that rounding errors in clock times never delay one. */
const TOLERANCE = 0.001;

/** Calls back once for every simulation step that is due, catching up if the server was busy. Returns a stop function. */
export function everyStep(clock: Clock, callback: () => void): () => void {
  const startedAt = clock.now();
  let done = 0;
  let stopped = false;
  let cancel = () => {};

  const wait = () => {
    const due = startedAt + ((done + 1 - TOLERANCE / 2) * 1000) / STEPS_PER_SECOND;
    cancel = clock.setTimeout(run, due - clock.now());
  };
  const run = () => {
    const due = Math.floor(((clock.now() - startedAt) * STEPS_PER_SECOND) / 1000 + TOLERANCE);
    while (done < due && !stopped) {
      done++;
      callback();
    }
    if (!stopped) wait();
  };

  wait();
  return () => {
    stopped = true;
    cancel();
  };
}
