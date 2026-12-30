import { STEPS_PER_SECOND } from '../../shared/simulation/tuning.ts';

/** How many steps before the server needs it an input should arrive. Covers uneven delays. */
const SPARE_STEPS = 3;
/** How far ahead to start as long as nothing is known about the delay. */
const FIRST_LEAD = 6;
/** How many broadcasts to judge by: about a second. */
const WINDOW = 30;
/** Being later than this is fixed at once, and anything else by running slightly faster or slower. */
const VERY_LATE = 8;
const MAX_RATE_CHANGE = 0.05;

/**
 * Decides how far the browser runs ahead of the server, so that inputs arrive just in time. Keep one for all
 * Runs, because it remembers how far ahead was right.
 */
export class SendAhead {
  readonly #roundTrip: () => number | undefined;
  /** What recent broadcasts said: how many steps early inputs arrived, and how far ahead the browser was. */
  #recent: { margin: number; lead: number }[] = [];
  /** Inputs before this step were sent before the last jump, so they say nothing about it. */
  #judgeFrom = 0;
  #learned: number | undefined;

  /** `roundTrip` tells how many milliseconds a message takes to the server and back, once that is known. */
  constructor(roundTrip: () => number | undefined = () => undefined) {
    this.#roundTrip = roundTrip;
  }

  /** How many steps ahead of the server's latest state to start. */
  get firstLead(): number {
    const roundTrip = this.#roundTrip();
    const measured = roundTrip && Math.ceil((roundTrip * STEPS_PER_SECOND) / 1000) + SPARE_STEPS;
    const known = this.#learned ?? measured;
    // Being too far ahead can't be seen, and slowly goes away. Being too close is seen at once.
    return known === undefined ? FIRST_LEAD : known + SPARE_STEPS;
  }

  /** The prediction jumped to this step, so earlier measurements no longer count. */
  jumped(step: number): void {
    this.#recent = [];
    this.#judgeFrom = step + 1;
  }

  /** Notes how early an input arrived. Returns how many steps to jump forwards now, usually 0. */
  note(newestInput: number, serverStep: number, predictedStep: number): number {
    if (newestInput === 0 || newestInput < this.#judgeFrom) return 0;
    this.#recent.push({ margin: newestInput - serverStep, lead: predictedStep - serverStep });
    if (this.#recent.length > WINDOW) this.#recent.shift();
    const error = this.#error();
    // The largest lead is the one after the slowest broadcast, and the next Run may begin with such a one.
    if (this.#recent.length === WINDOW) this.#learned = Math.max(...this.#recent.map(({ lead }) => lead)) + error;
    if (error <= VERY_LATE) return 0;
    this.jumped(predictedStep + error);
    return error;
  }

  /** How fast to run compared with real time. */
  get rate(): number {
    if (this.#recent.length < WINDOW) return 1;
    const change = this.#error() * 0.01;
    return 1 + Math.max(-MAX_RATE_CHANGE, Math.min(MAX_RATE_CHANGE, change));
  }

  #error(): number {
    return SPARE_STEPS - Math.min(...this.#recent.map(({ margin }) => margin));
  }
}
