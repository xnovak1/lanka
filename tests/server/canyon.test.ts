import { expect, test } from 'vitest';
import { STEPPING_STONES } from '../../src/server/drawOffer.ts';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { canPlace } from '../../src/shared/items/placing.ts';
import { canyon } from '../../src/shared/maps/canyon.ts';
import { contains, type Box } from '../../src/shared/simulation/collision.ts';
import { findWay } from '../support/findWay.ts';

const built = (type: PlacedItem['type'], x: number, y: number): PlacedItem => ({ id: `${x}-${y}`, type, x, y, rotation: 0, ownerId: 'ana' });
const [upper, lower] = canyon.finishes;

test('the canyon is empty but for three ledges, and its lower half mirrors the upper one', () => {
  const { terrain, height, fixtures } = canyon;
  expect(terrain).toHaveLength(3);
  expect(fixtures).toEqual([]);
  // None of them reaches out of its Safe Zone.
  for (const ledge of terrain) expect(canyon.safeZones.some((zone) => contains(zone, ledge))).toBe(true);
  expect(terrain.map((box) => ({ ...box, y: height - box.y - box.height })).reverse()).toEqual(terrain);
});

test('nobody gets across the canyon without building', { timeout: 60_000 }, () => {
  // Without a limit on the tries, so that not finding a way means that there is none.
  expect(findWay(canyon, [], { tries: Infinity })).toBeUndefined();
});

const canFinish = (finish: Box, items: readonly PlacedItem[]) => {
  items.forEach((item, index) => expect(canPlace(canyon, items.slice(0, index), item)).toBe(true));
  return findWay(canyon, [finish], { items }) !== undefined;
};

test.each(STEPPING_STONES)('four of these open the way to the lower finish of the canyon: %s', { timeout: 60_000 }, (type) => {
  const y = type === 'stairs' ? 10 : 13;
  expect(canFinish(lower!, [14, 20, 26, 32].map((x) => built(type, x, y)))).toBe(true);
});

test('three planks are enough for either finish of the canyon', { timeout: 60_000 }, () => {
  expect(canFinish(lower!, [built('plank', 14, 13), built('plank', 23, 13), built('plank', 31, 13)])).toBe(true);
  expect(canFinish(upper!, [built('plank', 14, 11), built('plank', 23, 9), built('plank', 32, 7)])).toBe(true);
});
