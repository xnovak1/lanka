/** How many answers to judge by: the last ten seconds or so. */
const KEPT = 10;

/** How long messages take to the server and back. */
export class RoundTrips {
  readonly #times: number[] = [];
  #askedAt = 0;

  /** The server was asked for an answer. `now` is in milliseconds, as for `answered`. Ask again only after the answer. */
  asked(now: number): void {
    this.#askedAt = now;
  }

  answered(now: number): void {
    this.#times.push(now - this.#askedAt);
    if (this.#times.length > KEPT) this.#times.shift();
  }

  /**
   * What to be prepared for, in milliseconds, or undefined before the first answer. The slowest answer is left
   * out if there are others, because it may only have waited for this page to be busy with something else.
   */
  get slowest(): number | undefined {
    const [slowest, next] = this.#times.toSorted((a, b) => b - a);
    return next ?? slowest;
  }
}
