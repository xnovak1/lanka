import type { Box } from './collision.ts';
import { SAFE_ZONE_MARGIN } from './tuning.ts';

/** The original level, without any Items. Sizes are in cells. */
export interface GameMap {
  readonly width: number;
  readonly height: number;
  readonly terrain: readonly Box[];
  /** Players begin along the bottom of this area. */
  readonly start: Box;
  readonly finish: Box;
  /** Around the start and the finish. */
  readonly safeZones: readonly Box[];
}

/**
 * Reads a Map drawn with one character per cell: `#` is terrain, `S` the start, `F` the finish and
 * `.` is empty.
 */
export function drawnMap(rows: readonly string[]): GameMap {
  const width = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== width)) throw new Error('Every row of a Map must be equally long');
  const [start, finish] = [areaOf('S', rows), areaOf('F', rows)];
  return {
    width,
    height: rows.length,
    terrain: rows.flatMap((row, y) =>
      [...row.matchAll(/#+/g)].map((run) => ({ x: run.index, y, width: run[0].length, height: 1 })),
    ),
    start,
    finish,
    safeZones: [start, finish].map((area) => around(area, width, rows.length)),
  };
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
