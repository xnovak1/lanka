import { afterEach, expect, test } from 'vitest';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

const HALL = drawnMap([
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '..............####....',
  'S.............####...F',
  '######################',
]);
const FLOOR = 7;

const LOW_CEILING = drawnMap([
  '........',
  '########',
  '........',
  '........',
  'S......F',
  '########',
]);

let run: TestRun;
afterEach(() => run.server.stop());

test('a Player walks both ways, and stops when the keys are released', async () => {
  run = await TestRun.start({ map: HALL });
  const start = run.body().x;

  const right = await run.play(30, ['right']);
  expect(right.x).toBeGreaterThan(start + 2);
  expect(right.y).toBe(FLOOR);
  expect(right.grounded).toBe(true);

  await run.play(20);
  const stopped = run.body().x;
  expect((await run.wait(10)).x).toBe(stopped);

  expect((await run.play(20, ['left'])).x).toBeLessThan(stopped - 1);
  await run.play(20);
  const between = run.body().x;
  expect((await run.play(20, ['left', 'right'])).x).toBe(between);
});

test('terrain and the edge of the Map stop a Player', async () => {
  run = await TestRun.start({ map: HALL });
  const atWall = await run.play(240, ['right']);
  expect(atWall.x).toBeGreaterThan(13);
  expect(atWall.x).toBeLessThan(14);
  expect((await run.wait(20)).x).toBe(atWall.x);

  const atEdge = await run.play(240, ['left']);
  expect(atEdge.x).toBeGreaterThan(0);
  expect(atEdge.x).toBeLessThan(1);
});

/** How high the first Player gets when jump is held for this many steps. */
async function jumpHeight(heldSteps: number): Promise<number> {
  const floor = (await run.play(4)).y;
  let highest = floor;
  for (let step = 0; step < 90; step += 2) {
    const { y } = await run.play(2, step < heldSteps ? ['jump'] : []);
    highest = Math.min(highest, y);
  }
  expect(run.body()).toMatchObject({ y: floor, grounded: true });
  return floor - highest;
}

test('holding jump longer jumps higher', async () => {
  run = await TestRun.start({ map: HALL });
  const tap = await jumpHeight(2);
  const short = await jumpHeight(6);
  const long = await jumpHeight(40);

  expect(tap).toBeGreaterThan(0.3);
  expect(short).toBeGreaterThan(tap + 0.5);
  expect(long).toBeGreaterThan(short + 0.5);
});

test('holding jump jumps once per press', async () => {
  run = await TestRun.start({ map: HALL });
  await run.play(90, ['jump']);
  expect(await run.wait(20)).toMatchObject({ y: FLOOR, grounded: true });
});

test('a jump lands on top of terrain', async () => {
  run = await TestRun.start({ map: HALL });
  await run.play(240, ['right']);
  await run.play(24, ['right', 'jump']);
  await run.play(90);
  expect(run.body()).toMatchObject({ y: 5, grounded: true });
});

test('a ceiling stops a jump', async () => {
  run = await TestRun.start({ map: LOW_CEILING });
  // Three cells of room, of which standing takes at least one.
  const height = await jumpHeight(40);
  expect(height).toBeGreaterThan(0);
  expect(height).toBeLessThan(2);
});

test('a Player who falls into the pit starts again', async () => {
  run = await TestRun.start({ map: drawnMap(['.....', 'S...F', '##..#']) });
  const start = run.body().x;
  while (run.body().y <= 3) await run.play(2, ['right']);
  await run.play(60);
  expect(run.body()).toMatchObject({ x: start, y: 2, grounded: true });
});

test('Players pass through each other, and everyone sees the same Run', async () => {
  run = await TestRun.start({ map: HALL, players: 3 });
  await run.play(120, ['right'], [], ['left']);
  expect(run.body(0).x).toBeGreaterThan(run.body(1).x + 5);
  expect(run.body(1).y).toBe(FLOOR);

  await run.play(120, ['left'], ['right']);
  expect(run.body(1).x).toBeGreaterThan(run.body(0).x + 5);
  await run.server.clock.advance(1000);
  const states = await Promise.all(
    run.players.map((player) => player.next('run', ({ state }) => state.step === run.state.step + 60)),
  );
  expect(states[1]!.state).toEqual(states[0]!.state);
  expect(states[2]!.state).toEqual(states[0]!.state);
});

test('the same inputs give exactly the same Run again', async () => {
  const play = async () => {
    const moves: Button[][] = [['right'], ['right', 'jump'], ['left'], ['jump', 'left'], []];
    for (const move of moves) await run.play(14, move);
    return run.state;
  };
  run = await TestRun.start();
  const first = await play();
  await run.server.stop();
  run = await TestRun.start();
  expect(await play()).toEqual(first);
});

test('an input takes effect at its step, even if it arrives early', async () => {
  run = await TestRun.start({ map: HALL });
  const start = await run.play(2);
  const [player] = run.players;
  player!.send({ type: 'input', step: run.state.step + 11, held: ['right'] });
  expect((await run.wait(10)).x).toBe(start.x);
  expect((await run.wait(2)).x).toBeGreaterThan(start.x);
});

test('a late input counts from now on, unless a newer one has been used', async () => {
  run = await TestRun.start({ map: HALL });
  const start = await run.play(20);
  const [player] = run.players;
  const used = run.state.step - 19;

  player!.send({ type: 'input', step: used - 1, held: ['right'] });
  expect((await run.wait(10)).x).toBe(start.x);
  player!.send({ type: 'input', step: used + 1, held: ['right'] });
  expect((await run.wait(2)).x).toBeGreaterThan(start.x);
});

test('the server ignores inputs for the distant future, and positions', async () => {
  run = await TestRun.start({ map: HALL });
  const start = await run.play(2);
  const [player] = run.players;
  player!.send({ type: 'input', step: run.state.step + 600, held: ['right'] });
  player!.sendRaw(JSON.stringify({ type: 'input', step: run.state.step + 1, held: [], x: 9, body: { x: 9 } }));
  expect((await run.wait(610)).x).toBe(start.x);
});

test('the server tells each Player how far their inputs have arrived', async () => {
  run = await TestRun.start({ map: HALL, players: 2 });
  const [ana, ben] = run.players;
  const { step } = run.state;
  ana!.send({ type: 'input', step: step + 9, held: [] });
  await ana!.settled();
  run.server.clock.advance(100);
  expect((await ana!.next('run')).newestInput).toBe(step + 9);
  expect((await ben!.next('run')).newestInput).toBe(0);
});

test('a Player who leaves disappears from the Run, and the others play on', async () => {
  run = await TestRun.start({ map: HALL, players: 2 });
  const [ana, ben] = run.players;
  ben!.disconnect();
  await ana!.session(({ players }) => players.length === 1);
  run.server.clock.advance(100);
  const { state } = await ana!.next('run');
  expect(Object.keys(state.runners)).toEqual([run.ids[0]]);
});
