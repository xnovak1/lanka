import type { Box } from './collision.ts';

/** The original level, without any Items. Sizes are in cells. */
export interface GameMap {
  readonly width: number;
  readonly height: number;
  readonly terrain: readonly Box[];
  /** Players begin along the bottom of this area. */
  readonly start: Box;
  readonly finish: Box;
}

/**
 * Reads a Map drawn with one character per cell: `#` is terrain, `S` the start, `F` the finish and
 * `.` is empty.
 */
export function drawnMap(rows: readonly string[]): GameMap {
  const width = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== width)) throw new Error('Every row of a Map must be equally long');
  return {
    width,
    height: rows.length,
    terrain: rows.flatMap((row, y) =>
      [...row.matchAll(/#+/g)].map((run) => ({ x: run.index, y, width: run[0].length, height: 1 })),
    ),
    start: areaOf('S', rows),
    finish: areaOf('F', rows),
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
