import { afterEach, expect, test } from 'vitest';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

/** A one-cell gap from x = 4 to x = 10, under a wall too high to jump over. */
const TUNNEL = drawnMap([
  '....######....',
  '....######....',
  '....######....',
  '....######....',
  '....######....',
  'S............F',
  '##############',
]);
const TUNNEL_START = 4;
const TUNNEL_END = 10;

/** Two high walls, four cells apart, with open floor to the left. */
const WALLS = drawnMap([
  '................',
  '................',
  '................',
  '................',
  '................',
  '......#....#....',
  '......#....#....',
  '......#....#....',
  '......#....#....',
  '......#....#....',
  '......#....#....',
  '......#....#....',
  'F.....#.SS.#....',
  '################',
]);
const WALLS_FLOOR = 13;

let run: TestRun;
afterEach(() => run.server.stop());

/** Plays until the first Player stands on something, and returns how many steps that took. */
async function stepsToLand(...held: Button[]): Promise<number> {
  for (let steps = 2; steps <= 200; steps += 2) {
    if ((await run.play(2, held)).grounded) return steps;
  }
  throw new Error('The Player never landed');
}

test('only a crouching Player fits through a one-cell gap', async () => {
  run = await TestRun.start({ map: TUNNEL });
  expect((await run.play(120, ['right'])).x).toBeLessThan(TUNNEL_START);
  await run.play(240, ['crouch', 'right']);
  expect(run.body().x).toBeGreaterThan(TUNNEL_END);
});

test('crouching is slow on the ground', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(60, ['left']);
  const start = run.body().x;
  const crawled = (await run.play(20, ['crouch', 'right'])).x - start;
  await run.play(120, ['left']);
  const walked = (await run.play(20, ['right'])).x - start;
  expect(crawled).toBeGreaterThan(0.3);
  expect(crawled).toBeLessThan(walked / 2);
});

test('a Player stays crouched until there is room to stand', async () => {
  run = await TestRun.start({ map: TUNNEL });
  await run.play(120, ['right']);
  while (run.body().x < TUNNEL_START + 2) await run.play(2, ['crouch', 'right']);
  expect((await run.play(20)).crouched).toBe(true);
  expect(run.body().y).toBe(6);

  // Without the key they still crawl out, and stand up there.
  const inside = run.body().x;
  expect((await run.play(20, ['right'])).x).toBeLessThan(inside + 2);
  while (run.body().x < TUNNEL_END + 1) await run.play(2, ['right']);
  expect(run.body().crouched).toBe(false);
  expect((await run.play(120, ['left'])).x).toBeGreaterThan(TUNNEL_END);
});

test('crouching in mid-air brings a Player down faster', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(4);
  await run.play(20, ['jump']);
  const normal = await stepsToLand();
  await run.play(4);
  await run.play(20, ['jump']);
  const crouched = await stepsToLand('crouch');
  expect(crouched).toBeLessThanOrEqual(normal * 0.75);
});

test('a Player slides slowly down a wall only while pressing against it', async () => {
  run = await TestRun.start({ map: WALLS });
  for (const side of ['left', 'right'] as const) {
    await run.play(60, [side]);
    await run.play(20, [side, 'jump']);
    const sliding = await stepsToLand(side);
    await run.play(20, [side, 'jump']);
    const falling = await stepsToLand();
    expect(sliding).toBeGreaterThan(falling * 2);

    await run.play(20, [side, 'jump']);
    await run.play(10, [side]);
    expect(run.body().slidingOn).toBe(side === 'left' ? -1 : 1);
    await stepsToLand(side);
    expect(run.body().slidingOn).toBe(0);
  }
});

test('crouching lets go of a wall', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(60, ['right']);
  await run.play(20, ['right', 'jump']);
  const sliding = await stepsToLand('right');
  await run.play(20, ['right', 'jump']);
  expect(await stepsToLand('right', 'crouch')).toBeLessThan(sliding / 2);
});

test('a Player jumps off a wall, upwards and away from it', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(60, ['right']);
  await run.play(20, ['right', 'jump']);
  const onWall = await run.play(16, ['right']);
  // Even while still pressing against the wall.
  const away = await run.play(8, ['right', 'jump']);
  expect(away.x).toBeLessThan(onWall.x - 0.4);
  expect(away.y).toBeLessThan(onWall.y - 1);
});

test('jumping from wall to wall climbs out between them', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(60, ['right']);
  await run.play(20, ['right', 'jump']);
  let side: Button = 'right';
  for (let jumps = 0; jumps < 8 && run.body().y > 5; jumps++) {
    await run.play(2, [side]);
    side = side === 'right' ? 'left' : 'right';
    await run.play(26, [side, 'jump']);
  }
  // The walls end at 5, and nothing else is that high.
  expect(run.body().y).toBeLessThanOrEqual(5);
});

test('a Player cannot jump in mid-air away from a wall', async () => {
  run = await TestRun.start({ map: WALLS });
  await run.play(4);
  await run.play(20, ['jump']);
  await run.play(4);
  const { y } = run.body();
  expect((await run.play(4, ['jump'])).y).toBeGreaterThan(y);
  await stepsToLand();
  expect(run.body().y).toBe(WALLS_FLOOR);
});
