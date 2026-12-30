import type { PlayerId } from '../../shared/protocol.ts';
import { BUTTONS, NOTHING_HELD, type Button, type Buttons } from '../../shared/simulation/buttons.ts';
import { stepRun, type ItemsMoment, type Runner, type RunState, type World } from '../../shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../shared/simulation/tuning.ts';
import { blendRunners, type Position } from './blendRunners.ts';
import { SendAhead } from './SendAhead.ts';

/** Further ahead than this, something went wrong and the prediction starts again. The server refuses inputs too early. */
const MAX_LEAD = 100;
/** The most steps one frame may catch up. */
const MAX_STEPS_PER_FRAME = 30;
/** How much of a correction is still visible one step later. */
const CORRECTION_LEFT = 0.85;
/** Corrections larger than this, in cells, are shown at once. */
const MAX_SMOOTHED = 3;

/**
 * This browser's own Player, simulated ahead of the server so that keys work at once. Each server state
 * replaces the past, and the inputs since then are replayed on top of it.
 */
export class PredictedRunner {
  readonly #playerId: PlayerId;
  readonly #world: World;
  readonly #send: (step: number, held: Button[]) => void;
  readonly #ahead: SendAhead;
  readonly #inputs = new Map<number, Buttons>();
  #previous: RunState | undefined;
  #current: RunState | undefined;
  /** Time passed that has not been simulated yet, in steps. */
  #pending = 0;
  /** What the Player held when last asked. */
  #held = NOTHING_HELD;
  #correction: Position = { x: 0, y: 0 };

  constructor(
    playerId: PlayerId,
    world: World,
    send: (step: number, held: Button[]) => void,
    ahead = new SendAhead(),
  ) {
    this.#playerId = playerId;
    this.#world = world;
    this.#send = send;
    this.#ahead = ahead;
  }

  /** Takes over a state from the server. */
  receive(state: RunState, newestInput: number): void {
    const runner = state.runners[this.#playerId];
    if (!runner) {
      this.#previous = this.#current = undefined;
      return;
    }
    const before = this.#current && this.#blend();
    const lead = this.#current ? this.#current.step - state.step : 0;
    // The server is ahead at the start, and after the page was hidden.
    const mustRestart = lead <= 0 || lead > MAX_LEAD;
    const target = state.step + (mustRestart ? Math.min(this.#ahead.firstLead, MAX_LEAD) : lead);

    for (const step of this.#inputs.keys()) if (step <= state.step) this.#inputs.delete(step);
    this.#previous = this.#current = { ...state, runners: { [this.#playerId]: runner } };
    while (this.#current.step < target) this.#advance(this.#inputs.get(this.#current.step + 1) ?? NOTHING_HELD);
    if (mustRestart) {
      this.#pending = 0;
      this.#ahead.jumped(target);
    } else {
      // Catching up here rather than in the next frame lets the jump be smoothed below.
      const jump = Math.min(this.#ahead.note(newestInput, state.step, target), MAX_STEPS_PER_FRAME);
      for (let i = 0; i < jump; i++) this.#play(this.#held);
    }

    if (before) this.#smooth(before, this.#blend());
  }

  /** Lets time pass while these buttons are held. */
  update(ms: number, buttons: Buttons): void {
    this.#held = buttons;
    if (!this.#current) return;
    this.#pending += (ms / 1000) * STEPS_PER_SECOND * this.#ahead.rate;
    this.#pending = Math.min(this.#pending, MAX_STEPS_PER_FRAME);
    while (this.#pending >= 1) {
      this.#pending -= 1;
      this.#play(buttons);
      this.#correction = { x: this.#correction.x * CORRECTION_LEFT, y: this.#correction.y * CORRECTION_LEFT };
    }
  }

  /** Lets go of everything, because the page can't see the keys any more. */
  release(): void {
    this.#held = NOTHING_HELD;
    if (this.#current) this.#send(this.#current.step + 1, []);
  }

  /** The Player as it should be drawn now, unless they are not in this Run. */
  get runner(): Runner | undefined {
    if (!this.#current) return undefined;
    const runner = this.#blend();
    const { x, y } = runner.body;
    return { ...runner, body: { ...runner.body, x: x + this.#correction.x, y: y + this.#correction.y } };
  }

  /** The Items as they should be drawn now, in step with the own Player. */
  get moment(): ItemsMoment | undefined {
    if (!this.#current) return undefined;
    const progress = Math.min(1, this.#pending);
    const [from, to] = [this.#previous!.step, this.#current.step];
    return { step: from + (to - from) * progress, items: this.#current.items };
  }

  /** Simulates a new step, and tells the server what was held. */
  #play(buttons: Buttons): void {
    const step = this.#current!.step + 1;
    this.#inputs.set(step, buttons);
    this.#send(step, BUTTONS.filter((button) => buttons[button]));
    this.#advance(buttons);
  }

  #advance(buttons: Buttons): void {
    this.#previous = this.#current!;
    this.#current = stepRun(this.#world, this.#previous, { [this.#playerId]: buttons });
  }

  /** The Player between the last two steps, because frames and steps don't line up. */
  #blend(): Runner {
    const progress = Math.min(1, this.#pending);
    return blendRunners(
      this.#previous!.runners[this.#playerId]!,
      this.#current!.runners[this.#playerId]!,
      progress,
    );
  }

  /** Hides a jump between two positions, to let it fade over the next steps. */
  #smooth(before: Runner, after: Runner): void {
    const x = this.#correction.x + before.body.x - after.body.x;
    const y = this.#correction.y + before.body.y - after.body.y;
    this.#correction = Math.hypot(x, y) > MAX_SMOOTHED ? { x: 0, y: 0 } : { x, y };
  }
}

