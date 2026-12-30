import { afterEach, describe, expect, test } from 'vitest';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { FIRE, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';
import { HALL } from '../support/maps.ts';

/** When the fire first burns, in seconds, and when it goes out. */
const BURNS = FIRE.offSeconds;
const GOES_OUT = BURNS + FIRE.burningSeconds;

/** Blows to the left along the floor, over x = 7 to 12. */
const FAN = { item: 'fan', x: 12, y: 5, rotation: 3 } as const;
/** On top of that fan, where it can't touch who is on the floor. */
const FLAMETHROWER = { item: 'flamethrower', x: 12, y: 3 } as const;

let run: TestRun;
afterEach(() => run.server.stop());

/** One Player stays near this place until then, also against the wind. */
async function stayAt(x: number, player: number, seconds: number, held: Button[] = []): Promise<void> {
  while (run.state.step < seconds * STEPS_PER_SECOND && !run.outcome(player)) {
    await run.playOnly(player, 2, run.body(player).x < x ? ['right', ...held] : held);
  }
}

/** Lets the Run end and returns [kills, gained] of every Player. */
async function scores(): Promise<[number, number][]> {
  await run.finish();
  return (await run.scores()).map(({ kills, gained }) => [kills, gained]);
}

describe('a fan and a flamethrower side by side', () => {
  test('kill where the fan blows while the fire burns, and their owners share the points', async () => {
    run = await TestRun.start({ map: HALL, players: 4, build: [FAN, FLAMETHROWER] });
    await stayAt(8.5, 2, BURNS - 0.05);
    expect(run.outcome(2)).toBeUndefined();
    await stayAt(8.5, 2, BURNS + 0.1);
    expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0], run.ids[1]] });

    // It is safe again as soon as the fire has gone out.
    await run.waitUntil(GOES_OUT);
    await stayAt(8.5, 3, GOES_OUT + BURNS - 0.5);
    expect(run.body(3).x).toBeGreaterThan(8);
    expect(run.outcome(3)).toBeUndefined();
    await run.playOnly(3, 60, ['left']);
    expect(await scores()).toEqual([
      [1, 10],
      [1, 10],
      [0, 0],
      [0, 0],
    ]);
  });

  test.each([
    ['right', { x: 5, y: 4, rotation: 1 }, { x: 5, y: 2 }, 8, ['crouch']],
    ['down', { x: 6, y: 1, rotation: 2 }, { x: 7, y: 0 }, 6.5, []],
    ['up', { x: 6, y: 5, rotation: 0 }, { x: 7, y: 5, rotation: 1 }, 6.3, ['jump']],
    ['through the flamethrower', { x: 11, y: 5, rotation: 3 }, { x: 9, y: 5, rotation: 1 }, 7.5, []],
  ] as const)('reach %s', async (_, fan, flamethrower, x, held) => {
    const build = [
      { item: 'fan', ...fan },
      { item: 'flamethrower', ...flamethrower },
    ] as const;
    run = await TestRun.start({ map: HALL, players: 3, build });
    await stayAt(x, 2, BURNS - 0.05, [...held]);
    expect(run.outcome(2)).toBeUndefined();
    await stayAt(x, 2, GOES_OUT);
    expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0], run.ids[1]] });
  });

  test('never kill inside a Safe Zone, even if the fan blows into it', async () => {
    const build = [
      { item: 'fan', x: 5, y: 5, rotation: 3 },
      { item: 'flamethrower', x: 5, y: 3 },
    ] as const;
    run = await TestRun.start({ map: HALL, players: 3, build });
    // The Safe Zone ends at x = 3, and a Player is 0.8 wide.
    await stayAt(2.4, 2, GOES_OUT);
    expect(run.body(2).x).toBeGreaterThan(2);
    expect(run.outcome(2)).toBeUndefined();
    await stayAt(3.6, 2, GOES_OUT + BURNS + 0.1);
    expect(run.outcome(2)).toMatchObject({ type: 'died' });
  });

  test('give all points to someone who owns both', async () => {
    run = await TestRun.start({ map: HALL, players: 2, build: [FAN] });
    await run.finish();
    await run.next([FLAMETHROWER]);
    await stayAt(8.5, 1, GOES_OUT);
    expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
    expect(await scores()).toEqual([
      [1, 20],
      [0, 0],
    ]);
  });

  test('give only their half to the other owner when one of them dies', async () => {
    run = await TestRun.start({ map: HALL, players: 2, build: [FAN, FLAMETHROWER] });
    await stayAt(8.5, 1, GOES_OUT);
    expect(run.outcome(1)).toMatchObject({ type: 'died' });
    expect(await scores()).toEqual([
      [1, 10],
      [0, 0],
    ]);
  });

  test('give nobody points when the owner of both dies', async () => {
    run = await TestRun.start({ map: HALL, players: 2, build: [FAN] });
    await run.finish();
    await run.next([FLAMETHROWER]);
    await stayAt(8.5, 0, GOES_OUT);
    expect(run.outcome(0)).toMatchObject({ type: 'died' });
    expect(await scores()).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });
});

test.each([
  ['only touch at a corner', { x: 13, y: 3 }],
  ['have a gap between them', { x: 12, y: 2 }],
])('a fan and a flamethrower that %s stay separate', async (_, position) => {
  run = await TestRun.start({ map: HALL, players: 3, build: [FAN, { item: 'flamethrower', ...position }] });
  await stayAt(8.5, 2, GOES_OUT);
  expect(run.body(2).x).toBeGreaterThan(8);
  expect(run.outcome(2)).toBeUndefined();
});

describe('a Combo that has killed ends when a Bomb removes', () => {
  /** The flamethrower lies on the floor behind the fan, and shoots to the left over x = 11 to 15. */
  const playWithBomb = async (x: number, y: number) => {
    const build = [FAN, { item: 'flamethrower', x: 13, y: 5, rotation: 3 }] as const;
    run = await TestRun.start({ map: HALL, players: 3, build });
    await stayAt(8.5, 2, GOES_OUT);
    expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0], run.ids[1]] });
    await run.finish();
    await run.next([{ item: 'bomb', x, y }]);
  };

  test('the flamethrower, and the fan only blows', async () => {
    await playWithBomb(14, 4);
    expect(run.phase.items.map(({ type }) => type)).toEqual(['fan']);
    await stayAt(8.5, 2, GOES_OUT);
    expect(run.outcome(2)).toBeUndefined();
    await run.play(60);
    expect(run.body(2).x).toBeLessThan(7);
  });

  test('the fan, and the flamethrower burns only as far as it reaches, for its owner alone', async () => {
    await playWithBomb(11, 5);
    expect(run.phase.items.map(({ type }) => type)).toEqual(['flamethrower']);
    await stayAt(8.5, 2, GOES_OUT);
    expect(run.outcome(2)).toBeUndefined();
    await stayAt(14, 2, GOES_OUT + BURNS + 0.1);
    expect(run.outcome(2)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[1]] });
    expect(await scores()).toEqual([
      [0, 0],
      [1, 20],
      [0, 0],
    ]);
  });
});
