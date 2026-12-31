import { expect, test } from 'vitest';
import { MAP_IDS, MAPS, type MapId } from '../../src/shared/maps/catalogue.ts';
import type { Box } from '../../src/shared/simulation/collision.ts';
import type { GameMap } from '../../src/shared/simulation/GameMap.ts';
import { findWay } from '../support/findWay.ts';

const at = (x: number, y: number, width = 2, height = 2): Box => ({ x, y, width, height });

/** The ways to the finish that each Map is meant to have, as places on them. Those of the canyon have to be built first. */
const ROUTES: Record<Exclude<MapId, 'canyon'>, Record<string, readonly Box[]>> = {
  meadow: { low: [at(12, 19), at(31, 18)], high: [at(20, 7)] },
  volcano: {
    left: [at(7, 16), at(14, 13), at(9, 10), at(16, 7)],
    middle: [at(21, 16), at(23, 10)],
    shaft: [at(33, 18), at(33, 12)],
    right: [at(41, 14), at(38, 11)],
  },
  mine: {
    'around the ends': [at(43, 12, 3), at(2, 20, 3)],
    'first crumbling floor': [at(33, 11), at(2, 20, 3)],
    'second crumbling floor': [at(43, 12, 3), at(13, 19)],
    'both crumbling floors': [at(33, 11), at(13, 19)],
  },
  sky: {
    high: [at(16, 6), at(29, 3)],
    middle: [at(14, 13), at(28, 11)],
    low: [at(16, 20), at(28, 19)],
  },
  peak: {
    around: [at(44, 17), at(38, 9), at(20, 9)],
    high: [at(44, 11), at(33, 6), at(26, 5), at(12, 5)],
    tunnel: [at(19, 13, 1, 1)],
  },
  factory: {
    low: [at(15, 18), at(25, 18), at(33, 18)],
    high: [at(14, 10), at(28, 9)],
  },
  temple: {
    'left, by the outer wall': [at(5, 15, 3)],
    'left, by the disc': [at(9, 14, 4)],
    'right, by the outer wall': [at(40, 15, 3)],
    'right, by the disc': [at(35, 14, 4)],
  },
};

const routes = Object.entries(ROUTES).flatMap(([id, ways]) =>
  Object.entries(ways).map(([route, places]) => [id as MapId, route, places] as const),
);

test.each(routes)('the empty %s can be finished along this route: %s', { timeout: 60_000 }, (id, _route, places) => {
  const way = findWay(MAPS[id].map, places);
  expect(way?.seconds).toBeLessThan(14);
});

test('the tunnel through the peak is a shortcut', { timeout: 60_000 }, () => {
  const { tunnel, around } = ROUTES.peak;
  const [short, long] = [tunnel!, around!].map((places) => findWay(MAPS.peak.map, places)!.seconds);
  expect(short!).toBeLessThan(long! - 2);
});

test.each(MAP_IDS)('the start and every finish of %s have ground below them, and nothing deadly in their Safe Zones', (id) => {
  const map: GameMap = MAPS[id].map;
  const isGround = (x: number, y: number) =>
    map.terrain.some((box) => x >= box.x && x < box.x + box.width && y === box.y);
  for (const { x, y, width, height } of [map.start, ...map.finishes]) {
    for (let i = x; i < x + width; i++) expect(isGround(i, y + height)).toBe(true);
  }
  for (const { x, y, width, reach } of map.presses) {
    for (const zone of map.safeZones) {
      expect(x + width <= zone.x || x >= zone.x + zone.width || y + reach <= zone.y || y >= zone.y + zone.height).toBe(true);
    }
  }
  // All of them fill the same window.
  expect([map.width, map.height]).toEqual([48, 27]);
});

test('both ways around the temple are the same', () => {
  const { terrain, start, finishes, fixtures, width } = MAPS.temple.map;
  const mirrored = ({ x, width: size, ...box }: Box) => ({ ...box, width: size, x: width - x - size });
  const cells = (boxes: readonly Box[]) =>
    boxes.flatMap(({ x, y, width: w, height: h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)).sort();
  expect(cells(terrain.map(mirrored))).toEqual(cells(terrain));
  expect([start, ...finishes].map(mirrored)).toEqual([start, ...finishes]);
  expect(fixtures).toEqual([]);
});
