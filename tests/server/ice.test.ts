import { afterEach, describe, expect, test } from 'vitest';
import { canPlace } from '../../src/shared/items/placing.ts';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun, type Builds } from '../support/TestRun.ts';

const FLOOR = 10;
/** A wall across the way, seven cells high. */
const WALL = drawnMap([
  ...Array.from({ length: 3 }, () => '..................'),
  ...Array.from({ length: 6 }, () => '........#.........'),
  'S.......#........F',
  '##################',
]);

let run: TestRun | undefined;
afterEach(async () => {
  await run?.server.stop();
  run = undefined;
});

/** Jumps at the wall and then presses jump again and again. Returns how high the Player got. */
async function climb(build: Builds): Promise<number> {
  run = await TestRun.start({ map: WALL, players: 3, build });
  while (run.body().x < 7.5) await run.play(2, ['right']);
  let top = 0;
  for (let i = 0; i < 40; i++) {
    await run.play(4, i % 4 === 3 ? ['right'] : ['right', 'jump']);
    top = Math.max(top, FLOOR - run.body().y);
  }
  return top;
}

test('nobody can jump off a frozen wall', async () => {
  expect(await climb([])).toBeGreaterThan(5);
  await run!.server.stop();
  const left = [1, 4, 7].map((y) => ({ item: 'ice', x: 8, y: y, rotation: 3 }) as const);
  const top = await climb(left);
  expect(top).toBeGreaterThan(3);
  expect(top).toBeLessThan(4);
});

test('ice on the other side of a wall changes nothing', async () => {
  const right = [1, 4, 7].map((y) => ({ item: 'ice', x: 8, y: y, rotation: 1 }) as const);
  expect(await climb(right)).toBeGreaterThan(5);
});

test('nobody slides slowly down a frozen wall', async () => {
  await climb([1, 4, 7].map((y) => ({ item: 'ice', x: 8, y: y, rotation: 3 }) as const));
  await run!.play(60);
  await run!.play(20, ['right', 'jump']);
  let fastest = 0;
  for (let i = 0; i < 20; i++) {
    const { vy, slidingOn } = await run!.play(2, ['right']);
    expect(slidingOn).toBe(0);
    fastest = Math.max(fastest, vy);
  }
  expect(fastest).toBeGreaterThan(10);
});

describe('ice can be placed', () => {
  const item = (type: PlacedItem['type'], x: number, y: number, rotation: PlacedItem['rotation'] = 0): PlacedItem => ({
    id: `${type}-${x}-${y}`, type, x, y, rotation, ownerId: 'ana',
  });
  const items = [item('block', 5, 5), item('movingPlatform', 11, 5), item('stairs', 11, 1)];

  test.each([
    ['on the ground', 4, FLOOR, 0, true],
    ['in mid-air', 4, 2, 0, false],
    ['on a block, over its edges', 4, 5, 0, true],
    ['on the side of a wall', 8, 5, 3, true],
    ['on the top of a wall', 7, 3, 0, true],
    ['inside a wall', 7, 6, 0, false],
    ['on the underside of a block', 4, 5, 2, false],
    ['on stairs', 11, 2, 0, true],
    ['on something that moves', 11, 5, 0, false],
    ['in a Safe Zone', 0, FLOOR, 0, false],
  ] as const)('%s: x = %i, y = %i, rotation %i: %s', (_, x, y, rotation, expected) => {
    expect(canPlace(WALL, items, { type: 'ice', x, y, rotation })).toBe(expected);
  });

  test('only once on the same surface, and leaves its cells to others', () => {
    const frozen = [...items, item('ice', 4, FLOOR), item('ice', 4, 5)];
    expect(canPlace(WALL, frozen, { type: 'ice', x: 5, y: FLOOR, rotation: 0 })).toBe(false);
    expect(canPlace(WALL, frozen, { type: 'spikes', x: 4, y: FLOOR - 1, rotation: 0 })).toBe(true);
    expect(canPlace(WALL, frozen, { type: 'block', x: 4, y: 5, rotation: 0 })).toBe(true);
  });
});

test('a Bomb that removes a block takes the ice on it too, but not the ice on the ground', async () => {
  run = await TestRun.start({
    map: WALL,
    players: 3,
    build: [
      { item: 'block', x: 5, y: 5 },
      { item: 'ice', x: 5, y: 5 },
      { item: 'ice', x: 4, y: FLOOR },
    ],
  });
  await run.finish();
  // Only the block itself is in the area, not all of the ice.
  await run.next([{ item: 'bomb', x: 4, y: 5 }]);
  expect(run.phase.items.map(({ type, y }) => `${type} ${y}`)).toEqual([`ice ${FLOOR}`]);
});
