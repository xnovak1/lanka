import { afterEach, describe, expect, test } from 'vitest';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { BELT_SPEED, RUN_SPEED } from '../../src/shared/simulation/tuning.ts';
import { TestRun, type Builds } from '../support/TestRun.ts';

const SKY = Array.from({ length: 11 }, () => '..........................');
const FLOOR = 12;
const HALL = drawnMap([...SKY, 'S........................F', '##########################']);
/** A wall at x = 8, nine cells high. */
const WALL = drawnMap([
  ...Array.from({ length: 3 }, () => '..................'),
  ...Array.from({ length: 8 }, () => '........#.........'),
  'S.......#........F',
  '##################',
]);

let run: TestRun | undefined;
afterEach(async () => {
  await run?.server.stop();
  run = undefined;
});

async function start(map: typeof HALL, build: Builds, players = build.length || 1): Promise<TestRun> {
  await run?.server.stop();
  return (run = await TestRun.start({ map, players, build }));
}

/** How high the first Player gets from here with this held, in cells. */
async function height(steps: number, held: ('jump' | 'right')[]): Promise<number> {
  const from = run!.body().y;
  let top = from;
  for (let i = 0; i < steps; i += 2) top = Math.min(top, (await run!.play(2, held)).y);
  return from - top;
}

describe('honey on the floor', () => {
  const HONEY = [4, 7, 10].map((x) => ({ item: 'honey', x, y: FLOOR }) as const);

  test('makes walking slow and jumps small', async () => {
    await start(HALL, HONEY);
    const usual = await height(60, ['jump']);
    while (run!.body().x < 6) await run!.play(2, ['right']);
    expect(run!.body().vx).toBeLessThan(RUN_SPEED / 2);
    expect(run!.body().vx).toBeGreaterThan(2);
    await run!.play(10, []);
    const small = await height(60, ['jump']);
    expect(small).toBeLessThan(usual / 2);
    // Still enough for one block.
    expect(small).toBeGreaterThan(1);
  });

  test('has no effect beside it', async () => {
    await start(HALL, HONEY);
    while (run!.body().x < 15) await run!.play(2, ['right']);
    expect(run!.body().vx).toBeCloseTo(RUN_SPEED);
  });
});

/** Jumps at the wall and holds on to it. */
async function clingToWall(): Promise<void> {
  while (run!.body().x < 7.5) await run!.play(2, ['right']);
  await run!.play(16, ['right', 'jump']);
  while (run!.body().vy < 0 && run!.body().y > 5) await run!.play(2, ['right']);
}

test('honey on a wall makes Players slide down slowly, and jump off it only a little', async () => {
  const heights: number[] = [];
  for (const build of [[], [2, 5, 8].map((y) => ({ item: 'honey', x: 8, y, rotation: 3 }) as const)]) {
    await start(WALL, build, 3);
    await clingToWall();
    await run!.play(4, ['right']);
    expect(run!.body().slidingOn).toBe(1);
    expect(run!.body().vy).toBeCloseTo(build.length > 0 ? 1 : 3);
    heights.push(await height(40, ['jump']));
  }
  expect(heights[1]).toBeGreaterThan(0.5);
  expect(heights[1]).toBeLessThan(heights[0]! / 2);
});

describe('a conveyor belt', () => {
  const belts = (rotation: 0 | 2) => [6, 9, 12].map((x) => ({ item: 'conveyorBelt', x, y: FLOOR - 1, rotation }) as const);
  const climbOn = async () => {
    while (run!.body().x < 5) await run!.play(2, ['right']);
    while (run!.body().x < 7 || !run!.body().grounded) await run!.play(2, ['right', 'jump']);
  };

  test.each([
    ['right', 0, 1],
    ['left', 2, -1],
  ] as const)('carries whoever stands on it to the %s', async (_, rotation, sign) => {
    await start(HALL, belts(rotation));
    await climbOn();
    await run!.play(20, []);
    expect(run!.body().vx).toBeCloseTo(sign * BELT_SPEED);
  });

  test('can be walked against', async () => {
    await start(HALL, belts(2));
    await climbOn();
    await run!.play(10, ['right']);
    expect(run!.body().vx).toBeCloseTo(RUN_SPEED - BELT_SPEED);
  });

  test('on its end takes Players up a wall, or pulls them down', async () => {
    // In front of the wall, one above the other.
    const upright = (rotation: 1 | 3) => [2, 5, 8].map((y) => ({ item: 'conveyorBelt', x: 7, y, rotation }) as const);
    await start(WALL, upright(3));
    while (run!.body().x < 6.5) await run!.play(2, ['right']);
    await run!.play(4, ['right', 'jump']);
    await run!.play(20, ['right']);
    expect(run!.body().vy).toBeCloseTo(-BELT_SPEED);
    // Over the top, where it lets go.
    for (let i = 0; i < 80 && run!.body().x < 7.2; i++) await run!.play(2, ['right']);
    expect(run!.body().x).toBeGreaterThan(7);

    await start(WALL, upright(1));
    while (run!.body().x < 6.5) await run!.play(2, ['right']);
    await run!.play(16, ['right', 'jump']);
    while (run!.body().vy < 5) await run!.play(2, ['right']);
    await run!.play(6, ['right']);
    expect(run!.body().vy).toBeGreaterThan(BELT_SPEED);
    expect(run!.body().slidingOn).toBe(1);
  });
});
