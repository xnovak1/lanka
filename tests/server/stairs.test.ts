import { afterEach, expect, test } from 'vitest';
import { TestRun } from '../support/TestRun.ts';
import { HALL } from '../support/maps.ts';

const FLOOR = 6;

let run: TestRun;
afterEach(() => run.server.stop());

test.each([
  ['stairs', 2],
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
  while (run.body().x < 12) {
    const { x } = run.body();
    const body = await run.play(2, ['right']);
    expect(body.grounded).toBe(true);
    if (body.x < 12) expect(body.x - x).toBeGreaterThan(0.25);
    top = Math.min(top, body.y);
  }
  expect(top).toBe(FLOOR - height);
  expect(run.body().y).toBe(FLOOR);
});

test('stairs are a wall from behind', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'stairs', x: 6, y: FLOOR - 2, rotation: 1 }] });
  await run.play(80, ['right']);
  expect(run.body().x).toBeCloseTo(5.6);
});

test('nobody walks up stairs through a low ceiling', async () => {
  run = await TestRun.start({
    map: HALL,
    players: 2,
    build: [
      { item: 'stairs', x: 6, y: FLOOR - 2 },
      { item: 'plank', x: 6, y: FLOOR - 3 },
    ],
  });
  await run.play(80, ['right']);
  expect(run.body().x).toBeLessThan(7.2);
  expect(run.body().y).toBeGreaterThan(FLOOR - 1.5);
});
