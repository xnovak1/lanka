import { afterEach, describe, expect, test } from 'vitest';
import type { PlacedItem, Rotation } from '../../src/shared/items/Item.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { linkPortals } from '../../src/shared/items/portals.ts';
import { pathOf } from '../../src/shared/items/projectiles.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { RUN_SPEED } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';
import type { TestServer } from '../support/TestServer.ts';
import { HALL } from '../support/maps.ts';

const FLOOR = 6;
/** A wall with no way around it. */
const WALLED = drawnMap([...Array.from({ length: 5 }, () => '.........#........'), 'S........#.......F', '##################']);

let server: TestServer | undefined;
afterEach(async () => {
  await server?.stop();
  server = undefined;
});

async function start(options: Parameters<typeof TestRun.start>[0]): Promise<TestRun> {
  const run = await TestRun.start(options);
  server = run.server;
  return run;
}

describe('a pair of portals', () => {
  const PAIR = [{ item: 'portal', x: 5, y: 4 }, { item: 'portal', x: 12, y: 4 }] as const;

  test('takes a Player past a wall at full speed, only once', async () => {
    const run = await start({ map: WALLED, players: 2, build: PAIR });
    let warps = 0;
    let before = run.body();
    while (!run.outcome() && run.state.step < 300) {
      const body = await run.play(2, ['right']);
      if (Math.abs(body.x - before.x) > 2) {
        warps++;
        expect(body.vx).toBe(RUN_SPEED);
        expect(body.y).toBeCloseTo(FLOOR);
      }
      before = body;
    }
    expect(warps).toBe(1);
    expect(run.outcome()).toMatchObject({ type: 'finished' });
  });

  test('leaves whoever stands in it where they are, and takes them back once they have stepped out', async () => {
    const run = await start({ map: WALLED, players: 2, build: PAIR });
    while (run.body().x < 10) await run.play(2, ['right']);
    await run.play(60, []);
    expect(run.body().x).toBeGreaterThan(12);
    while (run.body().x < 14) await run.play(2, ['right']);
    while (run.body().x > 9) await run.play(2, ['left']);
    expect(run.body().x).toBeLessThan(6);
  });

  test('keeps the speed of a fall', async () => {
    const run = await start({
      map: HALL,
      players: 2,
      build: [{ item: 'portal', x: 5, y: 4 }, { item: 'portal', x: 10, y: 0 }],
    });
    while (run.body().x < 8) await run.play(2, ['right']);
    expect(run.body().y).toBeLessThan(3);
    await run.play(60, []);
    expect(run.body()).toMatchObject({ y: FLOOR, grounded: true });
  });

  test('is reopened by a new portal after a Bomb has hit one of them', async () => {
    const run = await start({ map: HALL, players: 2, build: PAIR });
    const exits = () => run.phase.items.map(({ x, exit }) => [x, exit?.x]);
    expect(exits()).toEqual([[5, 12], [12, 5]]);
    await run.finish();
    await run.next([{ item: 'bomb', x: 12, y: 3 }]);
    expect(exits()).toEqual([[5, undefined]]);
    await run.finish();
    await run.next([undefined, { item: 'portal', x: 9, y: 2 }]);
    expect(exits()).toEqual([[5, 9], [9, 5]]);
  });
});

test('a portal alone does nothing', async () => {
  const run = await start({ map: HALL, build: [{ item: 'portal', x: 5, y: 4 }] });
  await run.play(150, ['right']);
  expect(run.outcome()).toMatchObject({ type: 'finished' });
});

test('portals are linked in the order they were placed, and stay linked', () => {
  const at = (x: number) => ({ type: 'portal', x, y: 0, rotation: 0 }) as const;
  const exits = (items: ReturnType<typeof linkPortals>) => items.map(({ exit }) => exit?.x);
  const three = linkPortals([at(1), at(2), at(3)]);
  expect(exits(three)).toEqual([2, 1, undefined]);
  expect(exits(linkPortals([...three, at(4)]))).toEqual([2, 1, 4, 3]);
  // Two that have each lost the other one find each other.
  const four = linkPortals([...three, at(4)]);
  expect(exits(linkPortals([four[1]!, four[2]!]))).toEqual([3, 2]);
});

describe('a bolt', () => {
  const item = (type: ItemType, x: number, y: number, rotation: Rotation = 0): PlacedItem => ({
    id: `${type}-${x}-${y}`, type, x, y, rotation, ownerId: 'ana',
  });
  const pair = (x: number, y: number, exit: { x: number; y: number }) =>
    linkPortals([{ type: 'portal', x, y, rotation: 0 }, { type: 'portal', ...exit, rotation: 0 }]);
  /** Where each leg starts and ends. */
  const legs = (...all: Parameters<typeof pathOf>[1]) =>
    pathOf(HALL, all, all[0]!).map(({ x, y, direction, length }) => [x, y, x + direction.x * length, y + direction.y * length]);

  test('goes in at one end and comes out of the other at the same height', () => {
    expect(legs(item('laser', 3, 1, 1), ...pair(6, 0, { x: 10, y: 3 }))).toEqual([
      [4, 1.5, 6.5, 1.5],
      [10.5, 4.5, 15, 4.5],
    ]);
  });

  test('can fall through, and turn at a mirror after that', () => {
    expect(legs(item('laser', 6, 0, 2), ...pair(6, 2, { x: 10, y: 1 }), item('mirror', 10, 5))).toEqual([
      [6.5, 1, 6.5, 3],
      [10.5, 2, 10.5, 5.5],
      [10.5, 5.5, 3, 5.5],
    ]);
  });

  test('that comes out behind its own laser ends there', () => {
    expect(legs(item('laser', 6, 1, 1), ...pair(9, 0, { x: 4, y: 0 }))).toEqual([
      [7, 1.5, 9.5, 1.5],
      [4.5, 1.5, 6, 1.5],
    ]);
  });

  test('kills on the other side of a wall', async () => {
    const run = await start({
      map: WALLED,
      players: 4,
      // The bolts leave to the left, and come out near the start.
      build: [{ item: 'laser', x: 14, y: 4, rotation: 3 }, { item: 'portal', x: 11, y: 3 }, { item: 'portal', x: 7, y: 3 }],
    });
    while (run.body(3).x < 4.5) await run.playOnly(3, 2, ['right']);
    await run.playOnly(3, 2, []);
    await run.waitUntil(1);
    expect(run.outcome(3)).toBeUndefined();
    await run.waitUntil(1.8);
    expect(run.outcome(3)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  });
});
