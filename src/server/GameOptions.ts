import type { GameMap } from '../shared/simulation/GameMap.ts';
import type { ItemType } from '../shared/items/catalogue.ts';
import type { PlayerId } from '../shared/protocol.ts';
import type { Clock } from './Clock.ts';

/** What Sessions need from outside. Tests replace these to control a Match. */
export interface GameOptions {
  clock: Clock;
  /** Returns a number from 0 up to 1, like `Math.random`. */
  random: () => number;
  /** Played on in place of whatever the Host chooses. Browsers don't know it, so it is only for tests without one. */
  map?: GameMap;
  /** Chooses Offers in place of chance. */
  offerFor?: (playerId: PlayerId) => readonly ItemType[];
}
