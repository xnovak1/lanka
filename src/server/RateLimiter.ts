import type { Clock } from './Clock.ts';

/** Room for 60 inputs a second, and for catching up after a network hiccup. */
const MESSAGES_PER_SECOND = 120;
const BURST = 360;

/** Limits how fast one connection may send. */
export class RateLimiter {
  readonly #clock: Clock;
  #allowance = BURST;
  #checkedAt: number;

  constructor(clock: Clock) {
    this.#clock = clock;
    this.#checkedAt = clock.now();
  }

  allow(): boolean {
    const now = this.#clock.now();
    const earned = ((now - this.#checkedAt) / 1000) * MESSAGES_PER_SECOND;
    this.#allowance = Math.min(BURST, this.#allowance + earned);
    this.#checkedAt = now;
    if (this.#allowance < 1) return false;
    this.#allowance -= 1;
    return true;
  }
}
