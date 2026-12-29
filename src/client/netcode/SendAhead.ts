/** How many steps before the server needs it an input should arrive. Covers uneven delays. */
const SPARE_STEPS = 3;
/** How many broadcasts to judge by: about a second. */
const WINDOW = 30;
/** Being later than this is fixed at once, and anything else by running slightly faster or slower. */
const VERY_LATE = 8;
const MAX_RATE_CHANGE = 0.05;

/** Decides how far the browser runs ahead of the server, so that inputs arrive just in time. */
export class SendAhead {
  /** How many steps early recent inputs arrived. Negative means too late. */
  #margins: number[] = [];
  /** Inputs before this step were sent before the last jump, so they say nothing about it. */
  #judgeFrom = 0;

  /** The prediction jumped to this step, so earlier measurements no longer count. */
  jumped(step: number): void {
    this.#margins = [];
    this.#judgeFrom = step + 1;
  }

  /** Notes how early an input arrived. Returns how many steps to jump forwards now, usually 0. */
  note(newestInput: number, serverStep: number, predictedStep: number): number {
    if (newestInput === 0 || newestInput < this.#judgeFrom) return 0;
    this.#margins.push(newestInput - serverStep);
    if (this.#margins.length > WINDOW) this.#margins.shift();
    const error = this.#error();
    if (error <= VERY_LATE) return 0;
    this.jumped(predictedStep + error);
    return error;
  }

  /** How fast to run compared with real time. */
  get rate(): number {
    if (this.#margins.length < WINDOW) return 1;
    const change = this.#error() * 0.01;
    return 1 + Math.max(-MAX_RATE_CHANGE, Math.min(MAX_RATE_CHANGE, change));
  }

  #error(): number {
    return SPARE_STEPS - Math.min(...this.#margins);
  }
}
