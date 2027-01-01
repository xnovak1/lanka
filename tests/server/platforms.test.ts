import { afterEach, expect, test } from 'vitest';
import { bodyBox, type Body } from '../../src/shared/simulation/movement.ts';
import { createWorld, followSolids } from '../../src/shared/simulation/run.ts';
import { boxesOverlap } from '../../src/shared/simulation/collision.ts';
import { drawnMap, type GameMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

let run: TestRun;
afterEach(() => run.server.stop());

/** The start is on a ledge, and only a Platform leads across the pit. Items can be placed from x = 4 to 17. */
const PIT = drawnMap([
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '.S..................F.',
  '####................##',
  '......................',
  '......................',
  '......................',
]);
const LEDGE = 6;

/** Plays without buttons, and returns where a Player was after every broadcast. */
async function watch(steps: number, player = 0): Promise<Body[]> {
  const seen: Body[] = [];
  for (let i = 0; i < steps; i += 2) {
    await run.wait(2);
    seen.push(run.body(player));
  }
  return seen;
}

test('a moving Platform carries a Player across the pit and back', async () => {
  run = await TestRun.start({ map: PIT, build: [{ item: 'movingPlatform', x: 4, y: LEDGE }] });
  while (run.body().x < 4.8) await run.play(2, ['right']);
  await run.play(10, []);
  const boarded = run.body();
  const ride = await watch(240);
  expect(ride.every(({ y, grounded, vx }) => y === LEDGE && grounded && vx === 0)).toBe(true);
  expect(Math.max(...ride.map(({ x }) => x))).toBeGreaterThan(boarded.x + 2);
  expect(Math.min(...ride.map(({ x }) => x))).toBeLessThan(boarded.x);
});

/** The start is on a ledge, with a deep floor beside it. */
const TRENCH = drawnMap([
  '......................',
  '......................',
  '......................',
  '.S..................F.',
  '####................##',
  '####................##',
  '####................##',
  '######################',
]);
const FLOOR = 7;

/** Whether any Player is inside something solid now. */
function isInsideSomething(map: GameMap, player = 0): boolean {
  const { step, items } = run.state;
  const box = bodyBox(run.body(player));
  return followSolids(createWorld(map, run.phase.items), items, step, step).some(({ to }) => boxesOverlap(box, to));
}

test('a Player squeezed between a moving Platform and a wall ends up on the Platform', async () => {
  run = await TestRun.start({ map: TRENCH, build: [{ item: 'movingPlatform', x: 8, y: FLOOR - 1, rotation: 2 }] });
  while (run.body().x < 4.5) await run.play(2, ['right']);
  let highest = FLOOR;
  for (let i = 0; i < 100; i++) {
    // Keeps pressing against the wall.
    await run.play(2, ['left']);
    expect(isInsideSomething(TRENCH)).toBe(false);
    highest = Math.min(highest, run.body().y);
  }
  expect(highest).toBeLessThanOrEqual(FLOOR - 1);
  await run.play(120, ['right']);
  expect(run.body().x).toBeGreaterThan(8);
});

test('a Player squeezed between a moving Platform and the floor ends up beside it', async () => {
  run = await TestRun.start({ map: TRENCH, build: [{ item: 'movingPlatform', x: 9, y: 1, rotation: 1 }] });
  while (run.body().x < 9.3) await run.play(2, ['right']);
  let crouched = false;
  for (let i = 0; i < 100; i++) {
    await run.play(2, []);
    expect(isInsideSomething(TRENCH)).toBe(false);
    crouched ||= run.body().crouched;
  }
  expect(crouched).toBe(true);
  expect(run.body()).toMatchObject({ y: FLOOR, crouched: false });
  const { x } = run.body();
  await run.play(30, ['right']);
  expect(run.body().x).toBeGreaterThan(x + 2);
});

test('a Player whom a moving Platform lifts against a ceiling ends up beside it', async () => {
  const map = drawnMap([
    '......................',
    '......................',
    '.....#########........',
    '......................',
    '......................',
    '.S..................F.',
    '######################',
    '######################',
  ]);
  run = await TestRun.start({ map, build: [{ item: 'movingPlatform', x: 7, y: 4, rotation: 3 }] });
  await run.play(8, ['right']);
  while (run.body().x < 7.5) {
    await run.play(2, ['right', ...(run.body().x > 4.5 ? ['jump' as const] : [])]);
    if (run.state.step > 300) throw new Error('Never got onto the Platform');
  }
  for (let i = 0; i < 100; i++) {
    await run.play(2, []);
    expect(isInsideSomething(map)).toBe(false);
  }
  const { x } = run.body();
  await run.play(40, ['left']);
  expect(run.body().x).toBeLessThan(x - 2);
});

test('a Player with nowhere to go is let out once the moving Platform is gone', async () => {
  const map = drawnMap([
    '......................',
    '......................',
    '......................',
    '......................',
    '.S..................F.',
    '#######.##############',
    '#######.##############',
    '######################',
  ]);
  run = await TestRun.start({ map, build: [{ item: 'movingPlatform', x: 7, y: 1, rotation: 1 }] });
  while (run.body().x < 7.4) await run.play(2, [run.body().x < 6.9 ? 'right' : 'left']);
  await watch(200);
  expect(run.outcome()).toBeUndefined();
  for (let i = 0; i < 100 && run.body().y > 5; i++) await run.play(2, i % 20 < 10 ? ['jump'] : []);
  expect(run.body().y).toBeLessThanOrEqual(5);
});

test('a moving Platform starts where it was placed in every Run', async () => {
  run = await TestRun.start({ map: TRENCH, build: [{ item: 'movingPlatform', x: 5, y: FLOOR - 1 }] });
  const rides: Body[][] = [];
  for (let round = 0; round < 2; round++) {
    if (round > 0) await run.next();
    // It pushes the Player, who stands on the floor beside it.
    while (run.body().x < 4.3) await run.play(2, ['right']);
    await run.play(2, []);
    rides.push(await watch(80));
    // The Run lasts a minute, which is not a whole number of ways back and forth.
    while (run.state.step < 3600) {
      // Whoever does nothing at all for too long dies.
      await run.play(2, ['crouch']);
      await run.play(2, []);
      await run.wait(Math.min(1200, 3600 - run.state.step));
    }
    await run.finish();
  }
  expect(rides[1]).toEqual(rides[0]);
});

test('a crumbling Platform breaks shortly after somebody steps on it, for everyone', async () => {
  run = await TestRun.start({ map: PIT, players: 2, build: [{ item: 'crumblingPlatform', x: 4, y: LEDGE }] });
  // Until then it holds.
  await run.wait(120);
  while (run.body(0).x < 4.8) await run.play(2, ['right'], []);
  await run.play(16, [], []);
  expect(run.body(0)).toMatchObject({ y: LEDGE, grounded: true });
  await run.play(60, [], []);
  expect(run.body(0).y).toBeGreaterThan(LEDGE);
  // The next one finds nothing to stand on.
  await run.play(80, [], ['right']);
  expect(run.outcome(1)).toMatchObject({ type: 'died' });
  expect(run.body(1).x).toBeLessThan(9);
});

test('a crumbling Platform is whole again in the next Run', async () => {
  run = await TestRun.start({ map: PIT, build: [{ item: 'crumblingPlatform', x: 4, y: LEDGE }] });
  for (let round = 0; round < 2; round++) {
    if (round > 0) await run.next();
    while (run.body().x < 4.8) await run.play(2, ['right']);
    await run.play(16, []);
    expect(run.body()).toMatchObject({ y: LEDGE, grounded: true });
    await run.play(120, []);
    expect(run.outcome()).toMatchObject({ type: 'died' });
  }
});

test('a moving Platform carries a Player into the stream of a fan, which blows them off', async () => {
  run = await TestRun.start({
    map: PIT,
    players: 2,
    build: [
      { item: 'movingPlatform', x: 4, y: LEDGE },
      { item: 'fan', x: 13, y: LEDGE - 1, rotation: 3 },
    ],
  });
  while (run.body().x < 4.8) await run.play(2, ['right']);
  await run.play(2, []);
  const ride = await watch(140);
  // The stream begins at x = 8, and the Platform goes on to 10.
  expect(Math.max(...ride.map(({ x }) => x))).toBeGreaterThan(7);
  expect(Math.max(...ride.map(({ x }) => x))).toBeLessThan(8.5);
  expect(run.outcome()).toMatchObject({ type: 'died' });
});

test('a moving Platform carries a Player onto a spring, which launches them', async () => {
  run = await TestRun.start({
    map: PIT,
    players: 2,
    build: [
      { item: 'movingPlatform', x: 4, y: LEDGE },
      { item: 'spring', x: 8, y: LEDGE - 1 },
    ],
  });
  while (run.body().x < 4.8) await run.play(2, ['right']);
  await run.play(2, []);
  const ride = await watch(100);
  const launch = ride.findIndex(({ vy }) => vy < 0);
  expect(ride[launch]!.x).toBeGreaterThan(7);
  expect(Math.min(...ride.map(({ y }) => y))).toBeLessThan(LEDGE - 3);
});

test('a Player pushed by a moving Platform still slides on ice', async () => {
  run = await TestRun.start({
    map: TRENCH,
    players: 3,
    build: [
      { item: 'plank', x: 8, y: FLOOR - 1 },
      { item: 'ice', x: 9, y: FLOOR - 1 },
      { item: 'movingPlatform', x: 4, y: FLOOR - 2 },
    ],
  });
  // Off the Platform and onto the ice, which is one cell above the floor.
  while (run.body().y !== FLOOR - 1) {
    await run.play(2, ['right']);
    if (run.state.step > 200) throw new Error('Never got onto the ice');
  }
  await run.play(10, []);
  expect(run.body().vx).toBeGreaterThan(3);
});
