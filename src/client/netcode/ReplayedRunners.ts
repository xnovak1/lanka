import type { PlayerId } from '../../shared/protocol.ts';
import type { ItemsMoment, Runner, RunState } from '../../shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../shared/simulation/tuning.ts';
import { blendRunners } from './blendRunners.ts';

/** How far in the past others are drawn: 100 ms, enough for two late broadcasts. */
const STEPS_BEHIND = 6;
const KEPT_STATES = 30;
/** How much each broadcast changes the estimate of where the server is. */
const TRUST = 0.1;
const LARGE_ERROR = 20;

/** The other Players, drawn slightly in the past so that they always move between two known states. */
export class ReplayedRunners {
  readonly #states: RunState[] = [];
  /** The server's step minus this browser's time in steps, averaged because delays vary. */
  #offset: number | undefined;

  /** `now` is in milliseconds, as for `at`. */
  receive(state: RunState, now: number): void {
    this.#states.push(state);
    if (this.#states.length > KEPT_STATES) this.#states.shift();
    const measured = state.step - toSteps(now);
    if (this.#offset === undefined || Math.abs(measured - this.#offset) > LARGE_ERROR) this.#offset = measured;
    else this.#offset += (measured - this.#offset) * TRUST;
  }

  /** The others and the Items, both as they were at the same moment. Undefined before the first state. */
  at(now: number): { moment: ItemsMoment; runners: Readonly<Record<PlayerId, Runner>> } | undefined {
    const latest = this.#states.at(-1);
    if (!latest || this.#offset === undefined) return undefined;
    const step = Math.max(0, Math.min(latest.step, toSteps(now) + this.#offset - STEPS_BEHIND));
    const { items } = this.#states.find((state) => state.step >= step) ?? latest;
    return { moment: { step, items }, runners: this.#runnersAt(step, latest) };
  }

  #runnersAt(step: number, latest: RunState): Readonly<Record<PlayerId, Runner>> {
    const next = this.#states.findIndex((state) => state.step > step);
    if (next === -1) return latest.runners;
    const to = this.#states[next]!;
    const from = this.#states[next - 1];
    if (!from) return to.runners;

    const progress = (step - from.step) / (to.step - from.step);
    const runners: Record<PlayerId, Runner> = {};
    // Whoever has left since then is gone at once.
    for (const id of Object.keys(latest.runners)) {
      const [before, after] = [from.runners[id], to.runners[id]];
      if (after) runners[id] = before ? blendRunners(before, after, progress) : after;
    }
    return runners;
  }
}

function toSteps(ms: number): number {
  return (ms * STEPS_PER_SECOND) / 1000;
}
