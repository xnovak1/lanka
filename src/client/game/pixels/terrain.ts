import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import { CELL } from '../cells.ts';
import { type Art, chance, dither } from './Art.ts';
import { P } from './palette.ts';

/** Size of the lumps of earth, before they are moved around. */
const LUMP = 7;
const DIRT = [P.earth1, P.earth2, P.earth3, P.earth4];
const STONE = [P.stone0, P.stone1, P.stone2, P.stone3];

/** Rocky earth under a thick turf. Only blades of grass and roots stick out of the cells. */
export function paintTerrain(art: Art, { terrain, width, height }: GameMap): void {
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
      const turf = 4 + Math.floor(chance(x >> 1, 9) * 3) + (chance(x >> 2, 8) < 0.3 ? 3 : 0);
      if (up < turf && up < 90) {
        const isEdge = left === 0 || right === 0;
        const light = 1 - up / turf;
        art.dot(
          x,
          y,
          up === 0
            ? isEdge
              ? P.leaf2
              : chance(x >> 1, y, 3) < 0.65 ? P.leaf4 : P.leaf3
            : isEdge
              ? P.leaf0
              : up === turf - 1 ? P.leaf0 : light > 0.62 ? P.leaf3 : dither(x, y, light * 1.6 - 0.1) ? P.leaf2 : P.leaf1,
        );
        continue;
      }
      if (left === 0 || right === 0 || down === 0) {
        art.dot(x, y, P.ink);
        continue;
      }
      art.dot(x, y, earthAt(x, y, up, turf, left === 1 || right === 1, down === 1));
    }
  }
  paintEdges(art, isSolid);
}

function earthAt(x: number, y: number, up: number, turf: number, isSide: boolean, isBottom: boolean): number {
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
  const depth = up - turf;
  const isStone = seed > (depth > 50 ? 0.965 : 0.92);
  const colors = isStone ? STONE : DIRT;
  const slope = offsetX * 0.6 + offsetY;
  let level = slope < -2.2 ? 3 : slope > 2.4 ? 1 : 2;
  if (second - first < 0.9) level = 0;
  // Darker further down, and right below the turf.
  if (level > 0 && dither(x, y, depth / 95)) level--;
  if (level > 0 && dither(x, y, (depth - 60) / 60)) level--;
  if (depth < 2) level = 0;
  if (isBottom || isSide) level = Math.max(0, level - 1);
  if (level === 0) return isStone ? P.stone0 : depth > 40 && dither(x, y, depth / 120) ? P.earth0 : P.earth1;
  return colors[level]!;
}

/** Grass above, and roots below. */
function paintEdges(art: Art, isSolid: (x: number, y: number) => boolean): void {
  for (let y = 1; y < art.height - 1; y++) {
    if (y % CELL !== 0) continue;
    for (let x = 1; x < art.width - 1; x++) {
      const [above, below] = [isSolid(x, y - 1), isSolid(x, y)];
      if (!above && below) {
        const luck = chance(x, y, 5);
        if (luck < 0.24) {
          art.dot(x, y - 1, P.leaf3);
          if (luck < 0.1) art.dot(x, y - 2, luck < 0.05 ? P.leaf4 : P.leaf2);
        } else if (luck > 0.986 && isSolid(x + 1, y) && isSolid(x - 1, y)) {
          // A flower.
          art.dot(x, y - 1, P.leaf1);
          art.dot(x, y - 2, P.leaf2);
          const petals = chance(x, y, 6) < 0.5 ? P.cream : P.violet2;
          for (const [dx, dy] of [[-1, -4], [1, -4], [0, -5], [0, -3]] as const) art.dot(x + dx, y + dy, petals);
          art.dot(x, y - 4, P.gold);
        }
      } else if (above && !below && chance(x, y, 7) < 0.13) {
        const length = 2 + Math.floor(chance(x, y, 8) * 5);
        for (let i = 0; i < length; i++) art.dot(x + (i > 2 && chance(x, i) < 0.5 ? 1 : 0), y + i, i === length - 1 ? P.earth2 : P.earth1);
      }
    }
  }
}
