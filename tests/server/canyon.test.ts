import { expect, test } from 'vitest';
import { STEPPING_STONES } from '../../src/server/drawOffer.ts';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { canPlace } from '../../src/shared/items/placing.ts';
import { canyon } from '../../src/shared/maps/canyon.ts';
import { findWay } from '../support/findWay.ts';

const built = (type: PlacedItem['type'], x: number, y: number): PlacedItem => ({ id: `${x}-${y}`, type, x, y, rotation: 0, ownerId: 'ana' });
const [upper, lower] = canyon.finishes;

test('the canyon is empty but for three ledges, and its lower half mirrors the upper one', () => {
  const { terrain, height, fixtures } = canyon;
  expect(terrain).toHaveLength(3);
  expect(fixtures).toEqual([]);
  expect(terrain.map((box) => ({ ...box, y: height - box.y - box.height })).reverse()).toEqual(terrain);
});

test('nobody gets across the canyon without building', { timeout: 60_000 }, () => {
  // Without a limit on the tries, so that not finding a way means that there is none.
  expect(findWay(canyon, [], { tries: Infinity })).toBeUndefined();
});

test.each(STEPPING_STONES)('a single %s opens the way to the lower finish of the canyon', { timeout: 60_000 }, (type) => {
  const item = built(type, type === 'block' ? 22 : 20, type === 'stairs' ? 10 : 13);
  expect(canPlace(canyon, [], item)).toBe(true);
  expect(findWay(canyon, [lower!], { items: [item] })?.seconds).toBeLessThan(10);
});

test('two blocks open the way to the upper finish of the canyon', { timeout: 60_000 }, () => {
  const items = [built('block', 21, 11), built('block', 26, 9)];
  for (const item of items) expect(canPlace(canyon, [], item)).toBe(true);
  expect(findWay(canyon, [upper!], { items })?.seconds).toBeLessThan(10);
});
