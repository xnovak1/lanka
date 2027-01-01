import { BUTTONS, NOTHING_HELD, type Buttons } from '../shared/simulation/buttons.ts';
import { STEPS_PER_SECOND } from '../shared/simulation/tuning.ts';

/** Browsers send ahead by about their network delay. Anything beyond this makes no sense. */
const MAX_STEPS_AHEAD = 2 * STEPS_PER_SECOND;

/** What one Player holds at each step of a Run, from inputs that may arrive early or late. */
export class PlayerInputs {
  readonly #upcoming = new Map<number, Buttons>();
  #held = NOTHING_HELD;
  #heldSince = 0;
  #newest = 0;
  #changedAt: number;

  /** `step` is how many steps have been simulated. */
  constructor(step = 0) {
    this.#changedAt = step;
  }

  /** The highest step for which an input has arrived. */
  get newest(): number {
    return this.#newest;
  }

  /** The last step at which the Player pressed or released something. */
  get changedAt(): number {
    return this.#changedAt;
  }

  /** Takes an input for a step, given how many steps have been simulated. */
  receive(step: number, buttons: Buttons, simulated: number): void {
    if (step > simulated + MAX_STEPS_AHEAD) return;
    this.#newest = Math.max(this.#newest, step);
    if (step > simulated) this.#upcoming.set(step, buttons);
    else if (step > this.#heldSince) this.#hold(step, buttons);
  }

  /** What the Player holds at this step. Ask once for each step, in order. */
  take(step: number): Buttons {
    const buttons = this.#upcoming.get(step);
    if (buttons) this.#hold(step, buttons);
    this.#upcoming.delete(step);
    return this.#held;
  }

  #hold(step: number, buttons: Buttons): void {
    if (BUTTONS.some((button) => buttons[button] !== this.#held[button])) this.#changedAt = step;
    this.#held = buttons;
    this.#heldSince = step;
  }
}
