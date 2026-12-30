import { afterEach, expect, test } from 'vitest';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { canPlace } from '../../src/shared/items/placing.ts';
import { TestRun } from '../support/TestRun.ts';
import { HALL } from '../support/maps.ts';

const FLOOR = 6;

let run: TestRun;
afterEach(() => run.server.stop());

test.each([
  ['stairs', 4],
  ['mirror', 1],
] as const)('a Player walks up and down %s without jumping or slowing down', async (item, height) => {
  run = await TestRun.start({
    map: HALL,
    players: 2,
    build: [
      { item, x: 6, y: FLOOR - height },
      { item, x: 6 + height, y: FLOOR - height, rotation: 1 },
    ],
  });
  let top = FLOOR;
  while (run.body().x < 5) await run.play(2, ['right']);
  const end = 6 + 2 * height + 1;
  while (run.body().x < end) {
    const { x } = run.body();
    const body = await run.play(2, ['right']);
    expect(body.grounded).toBe(true);
    if (body.x < end) expect(body.x - x).toBeGreaterThan(0.25);
    top = Math.min(top, body.y);
  }
  expect(top).toBe(FLOOR - height);
  expect(run.body().y).toBe(FLOOR);
});

test('a Player can go below stairs, as far as there is room', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'stairs', x: 6, y: FLOOR - 4, rotation: 1 }] });
  await run.play(80, ['right']);
  expect(run.body()).toMatchObject({ y: FLOOR, grounded: true });
  expect(run.body().x).toBeCloseTo(7.6);
});

test.each([
  ['below them', 9, 5, true],
  ['above them', 6, 2, true],
  ['on a step', 7, 4, false],
  ['where a step fills half of the cell', 7, 5, false],
])('a block %s: %i, %i', (_, x, y, expected) => {
  const stairs: PlacedItem = { id: 'stairs', type: 'stairs', x: 6, y: FLOOR - 4, rotation: 0, ownerId: 'ana' };
  expect(canPlace(HALL, [stairs], { type: 'block', x, y, rotation: 0 })).toBe(expected);
});

test('nobody walks up stairs through a low ceiling', async () => {
  run = await TestRun.start({
    map: HALL,
    players: 2,
    build: [
      { item: 'stairs', x: 6, y: FLOOR - 4 },
      { item: 'plank', x: 4, y: FLOOR - 3 },
    ],
  });
  await run.play(80, ['right']);
  expect(run.body().x).toBeLessThan(7.2);
  expect(run.body().y).toBeGreaterThan(FLOOR - 1.5);
});
