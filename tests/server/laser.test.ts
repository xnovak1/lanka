import { afterEach, describe, expect, test } from 'vitest';
import type { PlacedItem, Rotation } from '../../src/shared/items/Item.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { distanceAt, pathOf, pointOn, type Flight } from '../../src/shared/items/projectiles.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { createWorld, startRun, stepRun } from '../../src/shared/simulation/run.ts';
import { AIR_ACCELERATION, LASER, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun, type Builds } from '../support/TestRun.ts';
import { HALL } from '../support/maps.ts';

const PERIOD = LASER.everySeconds * STEPS_PER_SECOND;

let run: TestRun | undefined;
afterEach(async () => {
  await run?.server.stop();
  run = undefined;
});

const item = (type: ItemType, x: number, y: number, rotation: Rotation = 0): PlacedItem => ({
  id: `${type}-${x}-${y}`, type, x, y, rotation, ownerId: 'ana',
});
/** The corners of the way of a laser, with its start and its end. */
function corners(laser: PlacedItem, ...others: PlacedItem[]): [number, number][] {
  const path = pathOf(HALL, [laser, ...others], laser);
  const { x, y, direction, length } = path.at(-1)!;
  return [...path.map(({ x, y }): [number, number] => [x, y]), [x + direction.x * length, y + direction.y * length]];
}

describe('a laser on the floor', () => {
  /** Fires to the left, along the floor. The last Player stands in the way. */
  const start = async (...others: Builds) => {
    run = await TestRun.start({ map: HALL, players: 3, build: [{ item: 'laser', x: 13, y: 5, rotation: 3 }, ...others] });
    while (run.body(2).x < 6) await run.playOnly(2, 2, ['right']);
    await run.playOnly(2, 2, []);
  };

  test('kills with its first bolt, after a second, for its owner', async () => {
    await start();
    await run!.waitUntil(1);
    expect(run!.outcome(2)).toBeUndefined();
    await run!.waitUntil(1.6);
    expect(run!.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run!.ids[0]] });
    // It has to fly there.
    expect(run!.outcome(2)!.step).toBeGreaterThan(PERIOD + 20);
  });

  test.each(['block', 'crumblingPlatform', 'fan'] as const)('kills nobody behind a %s', async (type) => {
    await start({ item: type, x: 9, y: 5, rotation: 0 });
    await run!.waitUntil(5);
    expect(run!.outcome(2)).toBeUndefined();
  });

  test('can be jumped over', async () => {
    await start();
    await run!.waitUntil(1.25);
    await run!.playOnly(2, 30, ['jump']);
    expect(run!.outcome(2)).toBeUndefined();
  });

  test('never fires into a Safe Zone', async () => {
    run = await TestRun.start({ map: HALL, players: 2, build: [{ item: 'laser', x: 13, y: 5, rotation: 3 }] });
    await run.waitUntil(5);
    expect(run.outcome(1)).toBeUndefined();
  });
});

describe('the block of a laser', () => {
  /** The only Player jumps from the floor onto a laser over x = 6 to 7, and lets go of all buttons there. */
  const jumpOnto = async (y: number, rotation: Rotation) => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'laser', x: 6, y, rotation }] });
    // Early enough to land before the first bolt.
    while (run.body().x < 2.5) await run.play(2, ['right']);
    while (!(run.body().grounded && run.body().y === y)) {
      if (run.outcome() || run.state.step > 2 * PERIOD) throw new Error('Never got onto it');
      // Brakes early enough to land in the middle.
      const { x, vx } = run.body();
      const rest = x + (vx * Math.abs(vx)) / (2 * AIR_ACCELERATION);
      await run.play(2, ['jump', rest < 6.5 ? 'right' : 'left']);
    }
    await run.play(2, []);
    expect(run.outcome()).toBeUndefined();
  };

  test.each([
    ['right', 5, 1],
    ['down', 4, 2],
    ['left', 5, 3],
  ] as const)('can be jumped onto and is safe while it fires to the %s', async (_, y, rotation) => {
    await jumpOnto(y, rotation);
    await run!.waitUntil(5);
    expect(run!.outcome()).toBeUndefined();
    expect(run!.body()).toMatchObject({ y, grounded: true });
  });

  test('can be jumped onto while it fires up, until the next bolt', async () => {
    await jumpOnto(5, 0);
    await run!.waitUntil(3);
    expect(run!.outcome()).toMatchObject({ type: 'died' });
  });
});

describe('the way of a bolt', () => {
  test.each([
    ['right', 'up', 0, [9.5, 0]],
    ['right', 'down', 3, [9.5, 6]],
  ] as const)('to the %s turns %s at a mirror', (_, __, rotation, end) => {
    expect(corners(item('laser', 5, 3, 1), item('mirror', 9, 3, rotation))).toEqual([[6, 3.5], [9.5, 3.5], end]);
  });

  test.each([1, 2] as const)('ends at the back of a mirror turned %i times', (rotation) => {
    expect(corners(item('laser', 5, 3, 1), item('mirror', 9, 3, rotation))).toEqual([[6, 3.5], [9, 3.5]]);
  });

  test('goes around several mirrors and back to the laser', () => {
    const mirrors = [item('mirror', 9, 3, 0), item('mirror', 9, 1, 3), item('mirror', 5, 1, 0)];
    const all = corners(item('laser', 5, 3, 1), ...mirrors);
    // Up at the first, and the second lets nothing through from below on its back.
    expect(all).toEqual([[6, 3.5], [9.5, 3.5], [9.5, 1.5], [5.5 + 0.5, 1.5]]);
  });

  test('ends at stairs, where the bolt meets the first step that is high enough', () => {
    expect(corners(item('laser', 5, 4, 1), item('stairs', 9, 2))).toEqual([[6, 4.5], [10, 4.5]]);
  });
});

test('a bolt that a moving Platform has stopped does not come back once the Platform has moved on', () => {
  const map = drawnMap([...Array.from({ length: 5 }, () => '.'.repeat(40)), `S${'.'.repeat(38)}F`, '#'.repeat(40)]);
  // It moves down and up through the way of the bolts.
  const laser = item('laser', 5, 3, 1);
  const world = createWorld(map, [laser, item('movingPlatform', 20, 0, 1)]);
  const path = world.paths.get(laser.id)!;
  let state = startRun(world, ['ana']);
  const furthest = new Map<number, number>();
  const stopped = new Set<number>();
  while (state.step < 12 * PERIOD) {
    state = stepRun(world, state, {});
    for (const flight of state.items[laser.id] as Flight[]) {
      if (flight.stoppedAt === undefined) expect(stopped).not.toContain(flight.firedAt);
      else stopped.add(flight.firedAt);
      furthest.set(flight.firedAt, pointOn(path, distanceAt(LASER, flight, state.step)).x);
    }
  }
  const ends = [...furthest.values()].slice(0, 8);
  expect(ends.some((x) => x > 19.9 && x < 22)).toBe(true);
  expect(ends.some((x) => x > 36)).toBe(true);
});
