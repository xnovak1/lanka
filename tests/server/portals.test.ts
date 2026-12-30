import { afterEach, describe, expect, test } from 'vitest';
import type { PlacedItem, Rotation } from '../../src/shared/items/Item.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { bothEnds } from '../../src/shared/items/placing.ts';
import { pathOf } from '../../src/shared/items/projectiles.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { RUN_SPEED } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';
import { TestServer } from '../support/TestServer.ts';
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
  const PAIR = { item: 'portal', x: 5, y: 4, exit: { x: 12, y: 4 } } as const;

  test('takes a Player past a wall at full speed, only once', async () => {
    const run = await start({ map: WALLED, build: [PAIR] });
    let warps = 0;
    let before = run.body();
    while (!run.outcome()) {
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
    const run = await start({ map: WALLED, build: [PAIR] });
    while (run.body().x < 10) await run.play(2, ['right']);
    await run.play(60, []);
    expect(run.body().x).toBeGreaterThan(12);
    while (run.body().x < 14) await run.play(2, ['right']);
    while (run.body().x > 9) await run.play(2, ['left']);
    expect(run.body().x).toBeLessThan(6);
  });

  test('keeps the speed of a fall', async () => {
    const run = await start({ map: HALL, build: [{ item: 'portal', x: 5, y: 4, exit: { x: 10, y: 0 } }] });
    while (run.body().x < 8) await run.play(2, ['right']);
    expect(run.body().y).toBeLessThan(3);
    await run.play(60, []);
    expect(run.body()).toMatchObject({ y: FLOOR, grounded: true });
  });

  test('is gone completely once a Bomb has hit one end', async () => {
    const run = await start({ map: HALL, players: 2, build: [PAIR, { item: 'block', x: 8, y: 0 }] });
    expect(run.phase.items).toHaveLength(3);
    await run.finish();
    await run.next([{ item: 'bomb', x: 12, y: 3 }]);
    expect(run.phase.items.map(({ type }) => type)).toEqual(['block']);
  });
});

test('both ends of a portal need free cells, and nothing is placed if one has none', async () => {
  server = await TestServer.start({ map: HALL, offerFor: () => ['portal', 'block'] });
  const { players } = await server.gather(1);
  const ana = players[0]!;
  ana.send({ type: 'start' });
  const place = { type: 'place', item: 'portal', x: 5, y: 3, rotation: 0 } as const;
  for (const [message, code] of [
    [place, 'invalid-message'],
    [{ ...place, item: 'block', exit: { x: 8, y: 3 } }, 'invalid-message'],
    [{ ...place, exit: { x: 5, y: 2 } }, 'cells-not-free'],
    [{ ...place, exit: { x: 8, y: 5 } }, 'cells-not-free'],
    [{ ...place, exit: { x: 0, y: 3 } }, 'cells-not-free'],
  ] as const) {
    ana.send(message);
    expect((await ana.next('error')).code).toBe(code);
  }
  ana.sendRaw(JSON.stringify({ ...place, exit: { x: 8.5, y: 3 } }));
  expect((await ana.next('error')).code).toBe('invalid-message');

  ana.send({ ...place, exit: { x: 8, y: 3 } });
  const { phase } = await ana.session(({ phase }) => phase.name === 'run');
  expect(phase).toMatchObject({
    items: [{ x: 5, y: 3, exit: { x: 8, y: 3 } }, { x: 8, y: 3, exit: { x: 5, y: 3 } }],
  });
});

describe('a bolt', () => {
  const item = (type: ItemType, x: number, y: number, rotation: Rotation = 0): PlacedItem => ({
    id: `${type}-${x}-${y}`, type, x, y, rotation, ownerId: 'ana',
  });
  const pair = (x: number, y: number, exit: { x: number; y: number }) => bothEnds({ type: 'portal', x, y, rotation: 0, exit });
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
      players: 3,
      // The bolts leave to the left, and come out near the start.
      build: [{ item: 'laser', x: 14, y: 4, rotation: 3 }, { item: 'portal', x: 11, y: 3, exit: { x: 7, y: 3 } }],
    });
    while (run.body(2).x < 4.5) await run.playOnly(2, 2, ['right']);
    await run.playOnly(2, 2, []);
    await run.waitUntil(1);
    expect(run.outcome(2)).toBeUndefined();
    await run.waitUntil(1.8);
    expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  });
});
