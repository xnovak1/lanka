import type { GameMap } from '../shared/simulation/GameMap.ts';
import type { Clock } from './Clock.ts';

/** What Sessions need from outside. Tests replace these to control a Match. */
export interface GameOptions {
  clock: Clock;
  /** Returns a number from 0 up to 1, like `Math.random`. */
  random: () => number;
  /** Browsers always draw and predict on the first Map, so only tests without a browser can replace it. */
  map: GameMap;
}
