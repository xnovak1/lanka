/** Game time. Phases and simulation steps use this instead of the real clock, so tests can control it. */
export interface Clock {
  /** Milliseconds since an arbitrary moment. Never goes backwards. */
  now(): number;
  /** Returns a function that cancels the timer. */
  setTimeout(callback: () => void, ms: number): () => void;
}

export const realClock: Clock = {
  now: () => performance.now(),
  setTimeout(callback, ms) {
    const timer = setTimeout(callback, ms);
    return () => clearTimeout(timer);
  },
};
