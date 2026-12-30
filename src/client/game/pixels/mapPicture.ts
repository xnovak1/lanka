import { MAPS, type MapId } from '../../../shared/maps/catalogue.ts';
import type { GameMap } from '../../../shared/simulation/GameMap.ts';
import type { Box } from '../../../shared/simulation/collision.ts';
import { footprint } from '../../../shared/items/placing.ts';
import { liftSpace } from '../../../shared/simulation/machines.ts';
import { CELL } from '../cells.ts';
import type { Look } from '../looks/Look.ts';
import { LOOKS } from '../looks/looks.ts';
import { Art, dither } from './Art.ts';
import { P } from './palette.ts';

/** Pixels per cell. The Map itself has `CELL`. */
const SCALE = 4;

/** A small picture of a Map for the Lobby. Painted without Phaser, which is only loaded for a Match. */
export function mapPicture(id: MapId): HTMLCanvasElement {
  const { map }: { map: GameMap } = MAPS[id];
  const look = LOOKS[id];
  const art = new Art(map.width * SCALE, map.height * SCALE);
  paintFarAway(art, map, look);
  paintPit(art, look);
  for (const updraft of map.updrafts) each(updraft, (x, y) => ((x + y) % 4 === 0 ? art.dot(x, y, P.white) : undefined));
  paintGround(art, map, look);
  paintParts(art, map);
  for (const [area, color] of [[map.start, P.mint], [map.finish, P.gold]] as const) paintFlag(art, area, color);

  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [art.width, art.height];
  art.drawOn(canvas.getContext('2d')!);
  return canvas;
}

function each({ x, y, width, height }: Box, visit: (x: number, y: number) => void): void {
  for (let j = Math.round(y * SCALE); j < Math.round((y + height) * SCALE); j++) {
    for (let i = Math.round(x * SCALE); i < Math.round((x + width) * SCALE); i++) visit(i, j);
  }
}

function paintFarAway(art: Art, map: GameMap, look: Look): void {
  const full = new Art(map.width * CELL, map.height * CELL);
  look.paintBackdrop(full, 'day');
  const step = CELL / SCALE;
  art.fill((x, y) => full.colorAt(x * step, y * step));
}

function paintPit(art: Art, { pit }: Look): void {
  for (let y = art.height - 6; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      const depth = y - (art.height - 6) + (Math.sin(x / 3) > 0.3 ? 1 : 0);
      art.dot(x, y, pit.colors[Math.min(5, depth)]!);
    }
  }
}

function paintGround(art: Art, { terrain }: GameMap, { terrain: { rock, cover, pattern } }: Look): void {
  const isSolid = (x: number, y: number) =>
    terrain.some((box) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height);
  for (const box of terrain) {
    for (let cell = box.x; cell < box.x + box.width; cell++) {
      const isTop = box.y > 0 && !isSolid(cell, box.y - 1);
      each({ x: cell, y: box.y, width: 1, height: 1 }, (x, y) => {
        const [inX, inY] = [x % SCALE, y % SCALE];
        const isGap = pattern === 'lumps' ? dither(x, y, 0.2) : inY === SCALE - 1 || inX === (pattern === 'bricks' && box.y % 2 === 0 ? 0 : 2);
        art.dot(x, y, isTop && inY < 2 ? cover[inY === 0 ? 3 : 1]! : rock[isGap ? 1 : 2]!);
      });
    }
  }
}

function paintParts(art: Art, map: GameMap): void {
  const colors = { ice: P.ice3, conveyorBelt: P.stone0, crumblingPlatform: 0xd4764f, spring: P.teal2 } as Record<string, number>;
  for (const item of map.fixtures) {
    const box = footprint(item);
    if (item.type === 'ice') each({ ...box, height: 0.5 }, (x, y) => art.dot(x, y, y % SCALE === 0 ? P.white : P.ice2));
    else {
      each(box, (x, y) => {
        const isLight = item.type === 'conveyorBelt' && y % SCALE === 1 && x % 3 === 0;
        art.dot(x, y, isLight ? P.gold : colors[item.type]!);
      });
    }
  }
  for (const lift of map.lifts) {
    each(liftSpace(lift), (x, y) => ((x + y) % 4 === 0 ? art.dot(x, y, P.stone2) : undefined));
    each(lift.from, (x, y) => art.dot(x, y, y % SCALE < 2 ? P.gold : P.stone1));
  }
  for (const { x, y, width } of map.presses) {
    each({ x: x + 0.5, y, width: width - 1, height: 1.5 }, (i, j) => art.dot(i, j, P.stone2));
    each({ x, y: y + 1.5, width, height: 0.75 }, (i, j) => art.dot(i, j, (i + j) % 4 < 2 ? P.danger : P.white));
  }
}

/** Where the way begins and where it ends. */
function paintFlag(art: Art, { x, y, width, height }: Box, color: number): void {
  const [middle, floor] = [Math.round((x + width / 2) * SCALE), (y + height) * SCALE];
  art.rect(middle - 1, floor - 11, 3, 11, P.ink);
  art.rect(middle - 1, floor - 12, 9, 7, P.ink);
  art.rect(middle, floor - 11, 1, 11, P.cream);
  art.rect(middle + 1, floor - 11, 6, 5, color);
}
