import { afterEach, expect, test } from 'vitest';
import { canPlace } from '../../src/shared/items/placing.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { liftAt, pressAt, pressHead } from '../../src/shared/simulation/machines.ts';
import { PRESS, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';

let run: TestRun;
afterEach(() => run?.server.stop());

const SKY = Array.from({ length: 8 }, () => '.'.repeat(24));
const START = `S${'.'.repeat(22)}F`;
const FLOOR = '#'.repeat(24);

test('a lift takes along whoever stands on it', async () => {
  const lift = { from: { x: 0, y: 9, width: 3, height: 1 }, dx: 0, dy: -5, secondsOneWay: 2 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, '...#####################', '.'.repeat(24)], { lifts: [lift] }) });
  await run.waitUntil(1);
  expect(run.body()).toMatchObject({ grounded: true });
  expect(run.body().y).toBeCloseTo(liftAt(lift, run.state.step).y, 1);
  await run.waitUntil(2);
  expect(run.body().y).toBeCloseTo(4, 1);
  await run.waitUntil(4);
  expect(run.body().y).toBeCloseTo(9, 1);
});

test('a press warns, then kills whoever is below it, and nobody gets points for that', async () => {
  const press = { x: 0, y: 4, width: 3, reach: 4.5, delaySeconds: 0 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, FLOOR], { presses: [press] }), players: 2 });
  const drops = PRESS.waitSeconds + PRESS.warningSeconds;
  expect(pressAt(press, (drops - 0.1) * STEPS_PER_SECOND).motion).toBe('warning');
  await run.waitUntil(drops - 0.1);
  expect(run.outcome()).toBeUndefined();
  await run.waitUntil(drops + PRESS.dropSeconds);
  expect(run.outcome()).toMatchObject({ type: 'died', trapOwnerIds: [] });
  expect((await run.scores()).map(({ gained, kills }) => [gained, kills])).toEqual([[0, 0], [0, 0]]);
});

test('Players can stand on the ledge of a press, and ride it down and up', async () => {
  // They fall onto the part that is wider than the rod, and stay there.
  // Without a ceiling, nothing can crush them on the way up.
  const press = { x: 1.5, y: 5, width: 3, reach: 3.5, delaySeconds: 0 };
  const map = drawnMap([...SKY.slice(4), '.S'.padEnd(23, '.') + 'F', ...SKY.slice(4), FLOOR], { presses: [press] });
  run = await TestRun.start({ map });
  await run.waitUntil(0.5);
  let lowest = 0;
  for (let i = 0; i < 200; i++) {
    const { x, y, grounded } = await run.wait(2);
    expect({ grounded, x }).toEqual({ grounded: true, x: 1.5 });
    expect(y).toBeCloseTo(pressHead(press, run.state.step).y, 3);
    lowest = Math.max(lowest, y);
  }
  expect(run.outcome()).toBeUndefined();
  expect(lowest).toBeCloseTo(press.y + press.reach - PRESS.headHeight, 3);
});

test.each([
  ['is crushed at the ceiling', 'stay', true],
  ['can jump off before', 'jump', false],
])('whoever rides a press up %s', async (_what, choice, isDeadly) => {
  // It is down at the start, and Players fall onto its ledge.
  const press = { x: 2.5, y: 4, width: 3, reach: 4.5, delaySeconds: PRESS.downSeconds + PRESS.riseSeconds };
  const rows = [...SKY.slice(5), FLOOR, '', '', '..S', '', ''].map((row) => row.padEnd(24, '.'));
  rows[6] = `..S${'.'.repeat(20)}F`;
  run = await TestRun.start({ map: drawnMap([...rows, FLOOR], { presses: [press] }) });
  await run.waitUntil(PRESS.downSeconds + 0.3);
  // They have gone up with it.
  expect(run.body()).toMatchObject({ grounded: true });
  expect(run.body().y).toBeLessThan(press.y + press.reach - PRESS.headHeight - 0.5);
  if (choice === 'jump') await run.play(20, ['left', 'jump']);
  await run.waitUntil(PRESS.downSeconds + PRESS.riseSeconds + 0.1);
  if (isDeadly) expect(run.outcome()).toMatchObject({ type: 'died', trapOwnerIds: [] });
  else expect(run.outcome()).toBeUndefined();
});

test('the side of a press is a wall that harms nobody', async () => {
  const press = { x: 3, y: 4, width: 3, reach: 4.5, delaySeconds: 0 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, FLOOR], { presses: [press] }) });
  await run.waitUntil(PRESS.waitSeconds + PRESS.warningSeconds + PRESS.dropSeconds + 0.02);
  // It is down for a moment, and they run into it.
  const { x } = await run.play(20, ['right']);
  expect(x).toBeCloseTo(press.x - 0.4, 2);
  expect(run.outcome()).toBeUndefined();
});

test.each([
  ['pushes aside whoever is only just under it', 0.75, false],
  ['crushes whoever is further under it', 0.5, true],
])('a press %s', async (_what, x, isDeadly) => {
  const press = { x, y: 4, width: 3, reach: 4.5, delaySeconds: 0 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, FLOOR], { presses: [press] }) });
  await run.waitUntil(PRESS.waitSeconds + PRESS.warningSeconds + PRESS.dropSeconds + 0.1);
  if (isDeadly) expect(run.outcome()).toMatchObject({ type: 'died', trapOwnerIds: [] });
  else expect(run.outcome()).toBeUndefined();
});

test('an updraft carries Players up to its top, and crouching gets them down', async () => {
  const updraft = { x: 0, y: 3, width: 3, height: 6 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, FLOOR], { updrafts: [updraft] }) });
  const { y } = await run.play(120, ['jump']);
  expect(y).toBeGreaterThan(2);
  expect(y).toBeLessThan(4);
  expect((await run.play(40, ['crouch'])).y).toBeCloseTo(9, 1);
});

test('lava rises after a while, and kills those it reaches', async () => {
  const risingLava = { afterSeconds: 1, cellsPerSecond: 2, top: 8 };
  run = await TestRun.start({ map: drawnMap([...SKY, START, FLOOR, FLOOR, FLOOR], { risingLava }) });
  // It is three cells from the bottom of the Map to the feet of the Player.
  await run.waitUntil(2.4);
  expect(run.outcome()).toBeUndefined();
  await run.waitUntil(2.7);
  expect(run.outcome()).toMatchObject({ type: 'died' });
  expect(run.outcome()!.trapOwnerIds).toBeUndefined();
});

test('letters in a Map become Items that nobody owns', () => {
  const { fixtures, terrain } = drawnMap(['S.....................F', 'IIII>>><<<CCCC^########']);
  expect(fixtures.map(({ type, x, rotation }) => [type, x, rotation])).toEqual([
    ['crumblingPlatform', 10, 0],
    ['crumblingPlatform', 12, 0],
    ['conveyorBelt', 4, 0],
    ['conveyorBelt', 7, 2],
    ['spring', 14, 0],
    ['ice', 0, 0],
    ['ice', 1, 0],
  ]);
  expect(new Set(fixtures.map(({ id }) => id)).size).toBe(fixtures.length);
  expect(fixtures.every(({ ownerId }) => ownerId === '')).toBe(true);
  expect(terrain).toEqual([{ x: 0, y: 1, width: 4, height: 1 }, { x: 15, y: 1, width: 8, height: 1 }]);
});

test('a belt of the Map carries Players, and a Bomb beside it leaves it there', async () => {
  const map = drawnMap([...SKY, START, `${'>'.repeat(9)}${'#'.repeat(15)}`]);
  run = await TestRun.start({ map, build: [{ item: 'bomb', x: 5, y: 8 }] });
  expect(run.phase.items).toEqual([]);
  expect((await run.play(60, [])).x).toBeGreaterThan(4);
});

test('nothing can be placed where parts of the Map are or move, but in the wind it can', () => {
  const map = drawnMap([...SKY, START, `${'#'.repeat(10)}CC${'#'.repeat(12)}`], {
    lifts: [{ from: { x: 5, y: 7, width: 2, height: 1 }, dx: 0, dy: -5, secondsOneWay: 1 }],
    presses: [{ x: 8, y: 0, width: 2, reach: 4.5, delaySeconds: 0 }],
    updrafts: [{ x: 12, y: 0, width: 2, height: 8 }],
  });
  const canPlaceAt = (x: number, y: number) => canPlace(map, [], { type: 'block', x, y, rotation: 0 });
  expect(canPlaceAt(10, 9)).toBe(false);
  expect(canPlaceAt(5, 3)).toBe(false);
  // Passengers need room above it.
  expect(canPlaceAt(5, 1)).toBe(false);
  expect(canPlaceAt(7, 3)).toBe(true);
  expect(canPlaceAt(8, 4)).toBe(false);
  expect(canPlaceAt(8, 5)).toBe(true);
  expect(canPlaceAt(12, 3)).toBe(true);
});
