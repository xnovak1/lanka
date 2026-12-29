import { afterEach, describe, expect, test } from 'vitest';
import type { RoundScore } from '../../src/shared/protocol.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

/** Items can be placed from x = 3 to 14. Alone, a Player starts at x = 0.5. */
const HALL = drawnMap([
  ...Array.from({ length: 11 }, () => '..................'),
  'S................F',
  '##################',
]);
/** With a hole in the floor, as deep as one Item and nine cells wide. */
const TRENCH = drawnMap([
  ...Array.from({ length: 11 }, () => '..........................'),
  'S........................F',
  '#######.........##########',
  '##########################',
]);
const FLOOR = 12;

let run: TestRun;
afterEach(() => run.server.stop());

/** Lets the Run end and returns [kills, gained] of every Player. */
async function scores(): Promise<[number, number][]> {
  await run.wait(3600);
  const { phase } = await run.players[0]!.session(({ phase }) => phase.name === 'scores');
  if (phase.name !== 'scores') throw new Error('Unreachable');
  const byId = new Map(phase.scores.map((score: RoundScore) => [score.player.id, score]));
  return run.ids.map((id) => [byId.get(id)!.kills, byId.get(id)!.gained]);
}

/** The highest the first Player gets while time passes, in cells above the floor. */
async function highest(steps: number): Promise<number> {
  let top = 0;
  for (let i = 0; i < steps; i += 2) top = Math.max(top, FLOOR - (await run.wait(2)).y);
  return top;
}

describe('a fan', () => {
  test('blows Players away to the left, as far as its stream reaches', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'fan', x: 12, y: 11, rotation: 3 }] });
    // Its stream begins 5 cells away from it. Up to there, nothing happens.
    while (run.body().x < 5.5) await run.play(2, ['right']);
    await run.play(30);
    const before = run.body().x;
    await run.wait(60);
    expect(run.body().x).toBe(before);

    while (run.body().x < 9) await run.play(2, ['right']);
    await run.play(90);
    expect(run.body().x).toBeLessThan(7);
    expect(run.body().x).toBeGreaterThan(5);
  });

  test('can be walked against, but slowly', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'fan', x: 12, y: 11, rotation: 3 }] });
    while (run.body().x < 8) await run.play(2, ['right']);
    const before = run.body().x;
    await run.play(30, ['right']);
    expect(run.body().x).toBeGreaterThan(before + 0.2);
    expect(run.body().x).toBeLessThan(before + 2.5);
  });

  test('blows Players away to the right', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'fan', x: 4, y: 10, rotation: 1 }] });
    while (run.body().x < 5.6) await run.play(2, ['right', 'crouch']);
    await run.play(90);
    expect(run.body().x).toBeGreaterThan(9.5);
    expect(run.body().x).toBeLessThan(12);
  });

  test('lifts Players when it faces up', async () => {
    run = await TestRun.start({ map: TRENCH, build: [{ item: 'fan', x: 7, y: 12 }] });
    while (run.body().x < 7.4) await run.play(2, ['right']);
    await run.play(2);
    expect(await highest(120)).toBeGreaterThan(3);
  });

  test('presses Players down when it faces down', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'fan', x: 6, y: 7, rotation: 2 }] });
    await run.play(2, ['jump']);
    const usual = await highest(60);
    while (run.body().x < 6.2) await run.play(2, ['right']);
    await run.play(20);
    expect(run.body().grounded).toBe(true);
    await run.play(2, ['jump']);
    const below = await highest(60);
    expect(below).toBeLessThan(usual / 2);
    expect(below).toBeGreaterThan(0.5);
  });

  test('is cancelled out by one that blows the other way', async () => {
    const build = [
      { item: 'fan', x: 5, y: 10, rotation: 1 },
      { item: 'fan', x: 11, y: 10, rotation: 3 },
    ] as const;
    run = await TestRun.start({ map: HALL, players: 2, build });
    while (run.body().x < 8.4) await run.play(2, ['right', 'crouch']);
    await run.play(20);
    const before = run.body().x;
    await run.wait(60);
    expect(run.body().x).toBe(before);
  });
});

describe('a spring', () => {
  test('launches Players higher than they can jump, without them holding a button', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'spring', x: 6, y: 11 }] });
    await run.play(2, ['jump']);
    const jump = await highest(60);
    while (run.body().vy >= 0) await run.play(2, ['right']);
    await run.play(2);
    expect(await highest(60)).toBeGreaterThan(jump + 2);
  });

  test('launches again whoever lands on it', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'spring', x: 6, y: 11 }] });
    while (run.body().vy >= 0) await run.play(2, ['right']);
    // Stops above it.
    while (run.body().vx > 0) await run.play(2, run.body().x < 6.2 ? ['right'] : []);
    for (let bounce = 0; bounce < 3; bounce++) expect(await highest(90)).toBeGreaterThan(4);
  });

  test('launches Players to the left', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'spring', x: 10, y: 11, rotation: 3 }] });
    while (run.body().vx >= 0) await run.play(2, ['right']);
    await run.play(60);
    expect(run.body().x).toBeLessThan(8);
    expect(run.body().y).toBe(FLOOR);
  });

  test('launches Players to the right', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'spring', x: 5, y: 11, rotation: 1 }] });
    while (run.body().x < 5) await run.play(2, ['right']);
    await run.play(60);
    expect(run.body().x).toBeGreaterThan(8);
    expect(run.body().y).toBe(FLOOR);
  });

  test('launches Players down', async () => {
    run = await TestRun.start({ map: HALL, build: [{ item: 'spring', x: 6, y: 9, rotation: 2 }] });
    while (run.body().x < 6.4) await run.play(2, ['right']);
    await run.play(20);
    await run.play(2, ['jump']);
    expect(await highest(30)).toBeLessThan(1);
    expect(run.body().grounded).toBe(true);
  });
});

describe('ice', () => {
  const ICE = [7, 10, 13].map((x) => ({ item: 'ice', x, y: 12 }) as const);

  /** How far a running Player still gets after x when they do this instead. */
  async function distanceFrom(x: number, held: 'left'[]): Promise<number> {
    while (run.body().x < x) await run.play(2, ['right']);
    const from = run.body().x;
    let furthest = from;
    while (run.body().vx > 0) furthest = Math.max(furthest, (await run.play(2, held)).x);
    return furthest - from;
  }

  test.each([
    ['stopping', []],
    ['turning', ['left' as const]],
  ])('makes %s take longer', async (_, held) => {
    run = await TestRun.start({ map: TRENCH, players: 3, build: ICE });
    const onGround = await distanceFrom(3, held);
    const onIce = await distanceFrom(8, held);
    expect(run.body().y).toBe(FLOOR);
    expect(onIce).toBeGreaterThan(onGround * 3);
    expect(onIce).toBeLessThan(8);
  });

  test('is only slippery on its surface', async () => {
    run = await TestRun.start({ map: TRENCH, players: 3, build: ICE });
    while (run.body().x < 17) await run.play(2, ['right']);
    expect(await distanceFrom(17, [])).toBeLessThan(1);
  });
});

test('pushing someone into a Trap earns points only for the owner of the Trap', async () => {
  run = await TestRun.start({
    map: HALL,
    players: 3,
    build: [
      { item: 'fan', x: 12, y: 11, rotation: 3 },
      { item: 'spikes', x: 6, y: 11 },
    ],
  });
  while (run.body(2).x < 4.5) await run.play(2, [], [], ['right']);
  while (run.body(2).x < 9) await run.play(2, [], [], ['right', 'jump']);
  await run.play(120);
  expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[1]] });
  expect(await scores()).toEqual([
    [0, 0],
    [1, 20],
    [0, 0],
  ]);
});

test('launching someone into the pit earns nothing', async () => {
  const map = drawnMap([
    ...Array.from({ length: 5 }, () => '..................'),
    'S................F',
    '#####..###########',
  ]);
  run = await TestRun.start({ map, players: 2, build: [{ item: 'spring', x: 9, y: 5, rotation: 3 }] });
  while (run.body(1).x < 3.8) await run.play(2, [], ['right']);
  while (run.body(1).vx >= 0) await run.play(2, [], ['right', 'jump']);
  await run.play(120);
  expect(run.outcome(1)).toMatchObject({ type: 'died' });
  expect(run.outcome(1)).not.toHaveProperty('trapOwnerIds');
  expect(await scores()).toEqual([
    [0, 0],
    [0, 0],
  ]);
});
