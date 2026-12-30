import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import { CELL } from '../cells.ts';
import type { TerrainLook } from '../looks/Look.ts';
import { type Art, chance, dither } from './Art.ts';
import { P } from './palette.ts';

/** Size of the lumps of earth, before they are moved around. */
const LUMP = 7;
/** Size of a hewn block. Every other row is shifted by half of its width. */
const BRICK = { width: 16, height: 8 };

/** Solid ground under its cover. Only plants, roots and icicles stick out of the cells. */
export function paintTerrain(art: Art, { terrain, width, height }: GameMap, look: TerrainLook): void {
  const { cover, coverHeight, isCoverUneven } = look;
  const cells = new Set(terrain.flatMap((box) => Array.from({ length: box.width }, (_, i) => `${box.x + i},${box.y}`)));
  // Beyond the edges it goes on.
  const solids = Array.from({ length: height + 2 }, (_, y) =>
    Array.from({ length: width + 2 }, (_, x) =>
      cells.has(`${Math.min(width - 1, Math.max(0, x - 1))},${Math.min(height - 1, Math.max(0, y - 1))}`),
    ),
  );
  const isSolid = (x: number, y: number) => solids[Math.floor(y / CELL) + 1]![Math.floor(x / CELL) + 1]!;
  const distance = (x: number, y: number, dx: number, dy: number, limit: number) => {
    for (let i = 1; i <= limit; i++) {
      const [toX, toY] = [x + dx * i, y + dy * i];
      if (toX < -1 || toY < -1 || toX > art.width || toY > art.height || !isSolid(toX, toY)) return i - 1;
    }
    return limit;
  };

  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      if (!isSolid(x, y)) continue;
      const up = distance(x, y, 0, -1, 90);
      const [left, right] = [distance(x, y, -1, 0, 3), distance(x, y, 1, 0, 3)];
      const down = distance(x, y, 0, 1, 3);
      const turf = coverHeight + (isCoverUneven ? Math.floor(chance(x >> 1, 9) * 3) + (chance(x >> 2, 8) < 0.3 ? 3 : 0) : 0);
      if (up < turf && up < 90) {
        const isEdge = left === 0 || right === 0;
        const light = 1 - up / turf;
        art.dot(
          x,
          y,
          up === 0
            ? isEdge
              ? cover[2]!
              : chance(x >> 1, y, 3) < 0.65 ? cover[4]! : cover[3]!
            : isEdge
              ? cover[0]!
              : up === turf - 1 ? cover[0]! : light > 0.62 ? cover[3]! : dither(x, y, light * 1.6 - 0.1) ? cover[2]! : cover[1]!,
        );
        continue;
      }
      if (left === 0 || right === 0 || down === 0) {
        art.dot(x, y, P.ink);
        continue;
      }
      art.dot(x, y, groundAt(x, y, up - turf, left === 1 || right === 1, down === 1, look));
    }
  }
  if (look.edges === 'plants') paintPlants(art, isSolid, look);
  if (look.edges === 'icicles') paintIcicles(art, isSolid);
}

/** `depth` is how many pixels below the cover this is. */
function groundAt(x: number, y: number, depth: number, isSide: boolean, isBottom: boolean, { pattern, rock, vein }: TerrainLook): number {
  const { seed, relief } = { lumps: lumpAt, bricks: brickAt, plates: plateAt }[pattern](x, y);
  const isVein = seed > (depth > 50 ? 0.965 : 0.92);
  let level = relief;
  // Darker further down, and right below the cover.
  if (level > 0 && dither(x, y, depth / 95)) level--;
  if (level > 0 && dither(x, y, (depth - 60) / 60)) level--;
  if (depth < 2) level = 0;
  if (isBottom || isSide) level = Math.max(0, level - 1);
  if (isVein) return vein[level]!;
  return level === 0 && depth > 40 && dither(x, y, depth / 120) ? rock[0]! : rock[level + 1]!;
}

/** What a pixel is part of, as a random number, and how much light it gets, from 0 for a gap to 3. */
interface Relief {
  readonly seed: number;
  readonly relief: number;
}

function lumpAt(x: number, y: number): Relief {
  // Which lump this belongs to, and how close the next one is.
  const [column, row] = [Math.floor(x / LUMP), Math.floor(y / LUMP)];
  let [first, second, offsetX, offsetY, seed] = [99, 99, 0, 0, 0];
  for (let j = row - 1; j <= row + 1; j++) {
    for (let i = column - 1; i <= column + 1; i++) {
      const [dx, dy] = [x - (i + chance(i, j, 1)) * LUMP, (y - (j + chance(i, j, 2)) * LUMP) * 1.25];
      const away = Math.hypot(dx, dy);
      if (away < first) [second, first, offsetX, offsetY, seed] = [first, away, dx, dy, chance(i, j, 3)];
      else if (away < second) second = away;
    }
  }
  const slope = offsetX * 0.6 + offsetY;
  return { seed, relief: second - first < 0.9 ? 0 : slope < -2.2 ? 3 : slope > 2.4 ? 1 : 2 };
}

function brickAt(x: number, y: number): Relief {
  const row = Math.floor(y / BRICK.height);
  const shifted = x + (row % 2) * (BRICK.width / 2);
  const [column, inX, inY] = [Math.floor(shifted / BRICK.width), shifted % BRICK.width, y % BRICK.height];
  const seed = chance(column, row, 3);
  if (inX === 0 || inY === 0) return { seed: 0, relief: 0 };
  if (inX === 1 || inY === 1) return { seed, relief: 3 };
  const isWorn = chance(x, y, 4) < 0.07;
  return { seed, relief: isWorn || inX === BRICK.width - 1 || inY === BRICK.height - 1 ? 1 : 2 };
}

/** Steel plates of one cell each, with a rivet in every corner. */
function plateAt(x: number, y: number): Relief {
  const [inX, inY] = [x % CELL, y % CELL];
  const seed = chance(Math.floor(x / CELL), Math.floor(y / CELL), 3);
  const last = CELL - 1;
  if (inX === last || inY === last) return { seed: 0, relief: 0 };
  if (inX === 0 || inY === 0) return { seed, relief: 3 };
  const isRivet = (at: number) => at === 3 || at === last - 4;
  if (isRivet(inX) && isRivet(inY)) return { seed, relief: 3 };
  if (isRivet(inX - 1) && isRivet(inY - 1)) return { seed, relief: 0 };
  return { seed, relief: inX === last - 1 || inY === last - 1 ? 1 : 2 };
}

/** They hang from the underside of the ground, like the ones of an Item with ice. */
function paintIcicles(art: Art, isSolid: (x: number, y: number) => boolean): void {
  for (let y = CELL; y < art.height - 1; y += CELL) {
    for (let x = 1; x < art.width - 1; x++) {
      if (!isSolid(x, y - 1) || isSolid(x, y)) continue;
      const part = x % 4;
      const length = part === 3 ? 0 : Math.round(chance(x >> 2, y, 5) * 6) - (part === 1 ? 0 : 2);
      for (let i = 0; i < length; i++) art.dot(x, y + i, i === length - 1 ? P.ice1 : part === 0 ? P.white : P.ice2);
    }
  }
}

/** Grass and flowers above, and roots below. */
function paintPlants(art: Art, isSolid: (x: number, y: number) => boolean, { cover, rock }: TerrainLook): void {
  for (let y = 1; y < art.height - 1; y++) {
    if (y % CELL !== 0) continue;
    for (let x = 1; x < art.width - 1; x++) {
      const [above, below] = [isSolid(x, y - 1), isSolid(x, y)];
      if (!above && below) {
        const luck = chance(x, y, 5);
        if (luck < 0.24) {
          art.dot(x, y - 1, cover[3]!);
          if (luck < 0.1) art.dot(x, y - 2, luck < 0.05 ? cover[4]! : cover[2]!);
        } else if (luck > 0.986 && isSolid(x + 1, y) && isSolid(x - 1, y)) {
          // A flower.
          art.dot(x, y - 1, cover[1]!);
          art.dot(x, y - 2, cover[2]!);
          const petals = chance(x, y, 6) < 0.5 ? P.cream : P.violet2;
          for (const [dx, dy] of [[-1, -4], [1, -4], [0, -5], [0, -3]] as const) art.dot(x + dx, y + dy, petals);
          art.dot(x, y - 4, P.gold);
        }
      } else if (above && !below && chance(x, y, 7) < 0.13) {
        const length = 2 + Math.floor(chance(x, y, 8) * 5);
        for (let i = 0; i < length; i++) art.dot(x + (i > 2 && chance(x, i) < 0.5 ? 1 : 0), y + i, i === length - 1 ? rock[2]! : rock[1]!);
      }
    }
  }
}
