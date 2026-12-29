import { afterEach, expect, test } from 'vitest';
import type { RoundScore } from '../../src/shared/protocol.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

/** Items can be placed from x = 3 to 14. Everyone starts at x = 0.5 or slightly beside it. */
const HALL = drawnMap([
  '..................',
  '..................',
  '..................',
  '..................',
  '..................',
  'S................F',
  '##################',
]);
const FLOOR = 6;

let run: TestRun;
afterEach(() => run.server.stop());

async function scores(): Promise<RoundScore[]> {
  const { phase } = await run.players[0]!.session(({ phase }) => phase.name === 'scores');
  if (phase.name !== 'scores') throw new Error('Unreachable');
  return phase.scores.toSorted((a, b) => a.player.id.localeCompare(b.player.id));
}

test('spikes kill whoever touches them', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'spikes', x: 6, y: 5 }] });
  await run.play(30, ['right']);
  expect(run.outcome()).toBeUndefined();
  await run.play(60, ['right']);
  expect(run.outcome()).toMatchObject({ type: 'died' });
  expect(run.body().x).toBeGreaterThan(5);
  expect(run.body().x).toBeLessThan(7);
});

test('spikes can be jumped over', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'spikes', x: 6, y: 5 }] });
  while (run.body().x < 4.5) await run.play(2, ['right']);
  await run.play(120, ['right', 'jump']);
  expect(run.outcome()).toMatchObject({ type: 'finished' });
});

test('spikes that hang down leave room to crawl below them', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'spikes', x: 6, y: 4, rotation: 2 }] });
  while (run.body().x < 4.5) await run.play(2, ['right']);
  while (run.body().x < 8) await run.play(2, ['right', 'crouch']);
  expect(run.outcome()).toBeUndefined();
  await run.play(120, ['left']);
  expect(run.outcome()).toMatchObject({ type: 'died' });
});

test('a block stops a Player, who can stand on it', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'block', x: 6, y: 5 }] });
  await run.play(60, ['right']);
  expect(run.body().x).toBeCloseTo(5.6);
  await run.play(16, ['right', 'jump']);
  // Turns back in mid-air to stay on it.
  while (!run.body().grounded) await run.play(2, [run.body().x < 6.4 ? 'right' : 'left']);
  expect(run.body().y).toBe(FLOOR - 1);
});

test('a plank in mid-air can be stood on along all three cells', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'plank', x: 5, y: 4 }] });
  await run.play(4, ['right']);
  while (run.body().x < 3.2) await run.play(2, ['right']);
  await run.play(20, ['right', 'jump']);
  while (!run.body().grounded) await run.play(2, ['right']);
  const landed = run.body();
  expect(landed.y).toBe(4);
  while (run.body().x < 7.8) {
    await run.play(2, ['right']);
    expect(run.body().y).toBe(4);
  }
  await run.play(30, ['right']);
  expect(run.body().y).toBe(FLOOR);
});

test('a plank on its end is a wall', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'plank', x: 6, y: 3, rotation: 1 }] });
  await run.play(60, ['right']);
  expect(run.body().x).toBeCloseTo(5.6);
  await run.play(8, ['right', 'jump']);
  expect(run.body().y).toBeLessThan(FLOOR - 1);
  expect(run.body().x).toBeCloseTo(5.6);
});

test('Items stay for the whole Match, and the next Match begins without them', async () => {
  run = await TestRun.start({ map: HALL, players: 2, rounds: 5, build: [{ item: 'spikes', x: 6, y: 5 }] });
  for (let round = 1; round <= 5; round++) {
    await run.play(120, ['right'], ['right']);
    expect(run.outcome(0)).toMatchObject({ type: 'died' });
    expect(run.outcome(1)).toMatchObject({ type: 'died' });
    if (round < 5) await run.next([undefined, { item: 'block', x: 6 + round, y: 0 }]);
  }
  run.server.clock.advance(15_000);
  await run.players[0]!.session(({ phase }) => phase.name === 'lobby');
  await run.playAgain();
  await run.play(180, ['right'], ['right']);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
});

test('an Item Owner gets 20 points for every Trap Kill, on top of finishing', async () => {
  run = await TestRun.start({ map: HALL, players: 7, build: [{ item: 'spikes', x: 6, y: 5 }] });
  while (run.body().x < 4.5) await run.play(2, ['right']);
  const right = Array.from({ length: 6 }, () => ['right' as const]);
  await run.play(120, ['right', 'jump'], ...right);

  const [ana, ...others] = await scores();
  expect(ana).toMatchObject({ kills: 6, gained: 150 + 6 * 20, points: 270, place: 1 });
  for (const other of others) expect(other).toMatchObject({ kills: 0, gained: 0 });
});

test('dying to your own Trap gives nobody points', async () => {
  run = await TestRun.start({ map: HALL, players: 2, build: [{ item: 'spikes', x: 6, y: 5 }] });
  await run.play(120, ['right']);
  await run.play(120, [], ['right']);
  expect((await scores()).map(({ kills, gained }) => [kills, gained])).toEqual([
    [1, 20],
    [0, 0],
  ]);
});
