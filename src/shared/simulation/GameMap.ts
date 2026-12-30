import type { ItemType } from '../items/catalogue.ts';
import type { PlacedItem } from '../items/Item.ts';
import type { Box } from './collision.ts';
import type { Lift, Press, RisingLava } from './machines.ts';
import { SAFE_ZONE_MARGIN } from './tuning.ts';

/** The original level, without any Items. Sizes are in cells. */
export interface GameMap extends Machinery {
  readonly width: number;
  readonly height: number;
  readonly terrain: readonly Box[];
  /** Players begin along the bottom of this area. */
  readonly start: Box;
  readonly finish: Box;
  /** Around the start and the finish. */
  readonly safeZones: readonly Box[];
  /** Work like Items, but belong to the Map: nobody owns them, and Bombs don't remove them. */
  readonly fixtures: readonly PlacedItem[];
}

/** The parts of a Map that move, or move Players. */
export interface Machinery {
  readonly lifts: readonly Lift[];
  readonly presses: readonly Press[];
  /** Wind that carries Players up, wherever they are in it. */
  readonly updrafts: readonly Box[];
  /** Without it, the pit stays at the bottom. */
  readonly risingLava?: RisingLava;
}

const NO_MACHINERY: Machinery = { lifts: [], presses: [], updrafts: [] };

/** The letters for Fixtures, and how many cells long each of them is. */
const FIXTURES: readonly { letter: string; type: ItemType; length: number; rotation?: PlacedItem['rotation'] }[] = [
  { letter: 'C', type: 'crumblingPlatform', length: 2 },
  { letter: '>', type: 'conveyorBelt', length: 3 },
  { letter: '<', type: 'conveyorBelt', length: 3, rotation: 2 },
  { letter: '^', type: 'spring', length: 1 },
];
const ICE_LENGTH = 3;

/**
 * Reads a Map drawn with one character per cell: `#` is terrain, `I` terrain with ice on top, `S` the start,
 * `F` the finish and `.` is empty. `CC` is a crumbling Platform, `>>>` and `<<<` are conveyor belts, and `^` is
 * a spring.
 */
export function drawnMap(rows: readonly string[], machinery: Partial<Machinery> = {}): GameMap {
  const width = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== width)) throw new Error('Every row of a Map must be equally long');
  const [start, finish] = [areaOf('S', rows), areaOf('F', rows)];
  return {
    ...NO_MACHINERY,
    ...machinery,
    width,
    height: rows.length,
    terrain: rows.flatMap((row, y) => runsOf('#I', row).map(({ x, length }) => ({ x, y, width: length, height: 1 }))),
    start,
    finish,
    safeZones: [start, finish].map((area) => around(area, width, rows.length)),
    fixtures: rows.flatMap(fixturesIn),
  };
}

function fixturesIn(row: string, y: number): PlacedItem[] {
  const fixture = (type: ItemType, x: number, rotation: PlacedItem['rotation'] = 0): PlacedItem => ({
    id: `map-${x}-${y}`,
    type,
    x,
    y,
    rotation,
    ownerId: '',
  });
  const items = FIXTURES.flatMap(({ letter, type, length: size, rotation }) =>
    runsOf(letter, row).flatMap(({ x, length }) => {
      if (length % size !== 0) throw new Error(`A ${type} is ${size} cells long`);
      return Array.from({ length: length / size }, (_, index) => fixture(type, x + index * size, rotation));
    }),
  );
  const ice = runsOf('I', row).flatMap(({ x, length }) => {
    if (length < ICE_LENGTH) throw new Error(`Ice is at least ${ICE_LENGTH} cells long`);
    // The last piece overlaps the one before if the ice isn't a multiple of its length.
    return Array.from({ length: Math.ceil(length / ICE_LENGTH) }, (_, index) =>
      fixture('ice', x + Math.min(index * ICE_LENGTH, length - ICE_LENGTH)),
    );
  });
  return [...items, ...ice];
}

/** Where these letters are next to each other in a row. */
function runsOf(letters: string, row: string): { x: number; length: number }[] {
  return [...row.matchAll(new RegExp(`[${letters.replace('^', '\\^')}]+`, 'g'))].map((run) => ({ x: run.index, length: run[0].length }));
}

/** The Safe Zone of an area, as far as it is on the Map. */
function around(area: Box, mapWidth: number, mapHeight: number): Box {
  const x = Math.max(0, area.x - SAFE_ZONE_MARGIN);
  const y = Math.max(0, area.y - SAFE_ZONE_MARGIN);
  return {
    x,
    y,
    width: Math.min(mapWidth, area.x + area.width + SAFE_ZONE_MARGIN) - x,
    height: Math.min(mapHeight, area.y + area.height + SAFE_ZONE_MARGIN) - y,
  };
}

/** The smallest box around every cell with this letter. */
function areaOf(letter: string, rows: readonly string[]): Box {
  const cells = rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === letter ? [{ x, y }] : [])));
  if (cells.length === 0) throw new Error(`The Map has no ${letter}`);
  const x = Math.min(...cells.map((cell) => cell.x));
  const y = Math.min(...cells.map((cell) => cell.y));
  return {
    x,
    y,
    width: Math.max(...cells.map((cell) => cell.x)) + 1 - x,
    height: Math.max(...cells.map((cell) => cell.y)) + 1 - y,
  };
}
