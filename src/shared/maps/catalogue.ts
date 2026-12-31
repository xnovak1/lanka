import type { GameMap } from '../simulation/GameMap.ts';
import { canyon } from './canyon.ts';
import { factory } from './factory.ts';
import { meadow } from './meadow.ts';
import { mine } from './mine.ts';
import { peak } from './peak.ts';
import { sky } from './sky.ts';
import { temple } from './temple.ts';
import { volcano } from './volcano.ts';

export interface MapEntry {
  readonly name: string;
  /** A few words for the Lobby. */
  readonly description: string;
  readonly map: GameMap;
}

/** Every Map, in the order in which the Lobby shows them. Each also needs a look in `client/game/looks/looks.ts`. */
export const MAPS = {
  meadow: { name: 'Meadow', description: 'Take the high road or the low road over the pit.', map: meadow },
  volcano: { name: 'Volcano', description: 'Climb to the crater. The lava is right behind you.', map: volcano },
  mine: { name: 'Old Mine', description: 'Drop down floor by floor. Some of them crumble.', map: mine },
  sky: { name: 'Sky Islands', description: 'Ride the wind from island to island.', map: sky },
  peak: { name: 'Frozen Peak', description: 'Slide across the lake, climb up, and come back.', map: peak },
  factory: { name: 'Toy Factory', description: 'Belts, lifts, and presses that never stop.', map: factory },
  temple: { name: 'Sun Temple', description: 'Around the great disc: go left, or go right?', map: temple },
  canyon: { name: 'Canyon', description: 'Two finishes, and nothing in between. Build your own way.', map: canyon },
} satisfies Record<string, MapEntry>;

export type MapId = keyof typeof MAPS;

export const MAP_IDS = Object.keys(MAPS) as MapId[];
