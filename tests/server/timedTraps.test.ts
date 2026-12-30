import { afterEach, expect, test } from 'vitest';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import type { Outcome } from '../../src/shared/simulation/run.ts';
import { AIR_ACCELERATION, FIRE, SAW_SECONDS, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';
import { HALL } from '../support/maps.ts';

/** Seconds until a saw is back where it started. */
const THERE_AND_BACK = 2 * SAW_SECONDS;

let run: TestRun;
afterEach(() => run.server.stop());

/** One Player walks to the right until here, and stops there. The others stand still. */
async function walkTo(x: number, player = 0, held: Button[] = []): Promise<void> {
  while (run.body(player).x < x) {
    if (run.outcome(player)) throw new Error(`Died at x = ${run.body(player).x}`);
    await run.playOnly(player, 2, ['right', ...held]);
  }
  await run.playOnly(player, 2, held);
}

test('a saw leaves its end of the track and comes back to kill who stands there', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'saw', x: 5, y: 5 }] });
  await run.waitUntil(THERE_AND_BACK * 0.25);
  await walkTo(5);
  await run.waitUntil(THERE_AND_BACK * 0.6);
  expect(run.outcome()).toBeUndefined();
  await run.waitUntil(THERE_AND_BACK);
  expect(run.outcome()).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  expect(run.outcome()!.step).toBeGreaterThan(THERE_AND_BACK * 0.6 * STEPS_PER_SECOND);
});

test('a saw comes all the way to the other end of its track', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'saw', x: 3, y: 4 }] });
  // Crawls below it to the far end, and stands up there.
  await walkTo(6.4, 0, ['crouch']);
  await run.waitUntil(THERE_AND_BACK * 1.1);
  expect(run.outcome()).toBeUndefined();
  await run.play(2);
  expect(run.body().crouched).toBe(false);
  await run.waitUntil(THERE_AND_BACK * 1.25);
  expect(run.outcome()).toBeUndefined();
  await run.waitUntil(THERE_AND_BACK * 1.5);
  expect(run.outcome()).toMatchObject({ type: 'died' });
});

test('a turned saw moves up and down, and lets Players pass while it is up', async () => {
  run = await TestRun.start({ map: HALL, players: 2, build: [{ item: 'saw', x: 8, y: 2, rotation: 1 }] });
  await run.waitUntil(THERE_AND_BACK * 0.8);
  await run.play(THERE_AND_BACK * STEPS_PER_SECOND, ['right']);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  expect(run.outcome(1)).toBeUndefined();

  // It has come down by the time the second Player gets there.
  await run.waitUntil(THERE_AND_BACK * 2.2);
  await run.play(THERE_AND_BACK * STEPS_PER_SECOND, [], ['right']);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  expect(await run.scores()).toMatchObject([{ kills: 1, gained: 170 }, { gained: 0 }]);
});

test('a flamethrower kills only while it burns', async () => {
  run = await TestRun.start({ map: HALL, players: 3, build: [{ item: 'flamethrower', x: 6, y: 4 }] });
  const lit = FIRE.offSeconds;
  const cycle = lit + FIRE.burningSeconds;

  // Safe at first: the first Player walks over it, and the second stands on it until it burns.
  await run.play(120, ['right'], []);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  await run.waitUntil(cycle);
  await walkTo(6.2, 1);
  await run.waitUntil(cycle + lit - 0.05);
  expect(run.outcome(1)).toBeUndefined();
  expect(run.body(1)).toMatchObject({ y: 5.5, grounded: true });
  await run.waitUntil(cycle + lit + 0.05);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });

  // The third Player waits in front of the flames until they go out.
  await walkTo(5, 2);
  expect(run.state.step / STEPS_PER_SECOND).toBeLessThan(2 * cycle);
  await run.waitUntil(2 * cycle);
  await run.play(120, [], [], ['right']);
  expect(run.outcome(2)).toMatchObject({ type: 'finished' });
  expect(await run.scores()).toMatchObject([{ kills: 1, gained: 170 }, { gained: 0 }, { gained: 130 }]);
});

test.each([
  ['kill two cells beyond it', 8.6, true],
  ['go no further than that', 9.1, false],
])('the flames of a flamethrower %s', async (_, x, isDeadly) => {
  // It lies on the floor over x = 5 to 7, and shoots to the right, up to x = 9.
  run = await TestRun.start({ map: HALL, build: [{ item: 'flamethrower', x: 5, y: 5, rotation: 1 }] });
  // Jumps over its body.
  await walkTo(x, 0, ['jump']);
  await run.waitUntil(FIRE.offSeconds - 0.05);
  // Players slide on a little, and are 0.8 wide.
  const left = run.body().x - 0.4;
  expect(left).toBeGreaterThan(isDeadly ? 8.5 : 9);
  expect(left).toBeLessThan(isDeadly ? 9 : 9.5);
  expect(run.outcome()).toBeUndefined();
  await run.waitUntil(FIRE.offSeconds + FIRE.burningSeconds);
  expect(run.outcome()?.type).toBe(isDeadly ? 'died' : undefined);
});

test.each([
  ['right', 1, 6, 6.25],
  ['left', 3, 6, 7.75],
  ['down', 2, 6, 6.5],
] as const)('a Player is safe on a flamethrower that is turned %s, also while it burns', async (_, rotation, x, middle) => {
  // Turned to a side it lies on the floor. Turned down it hangs in mid-air, with its body at the top.
  const y = rotation === 2 ? 3 : 5;
  run = await TestRun.start({ map: HALL, build: [{ item: 'flamethrower', x, y, rotation }] });
  await run.waitUntil(FIRE.offSeconds + FIRE.burningSeconds);
  // From the left, or for the one that shoots there, over it while it is off.
  await walkTo(middle - 2.4);
  while (!(run.body().grounded && run.body().y === y)) {
    if (run.outcome() || run.state.step > 320) throw new Error('Never got onto it');
    // Brakes early enough to land in the middle.
    const { x, vx } = run.body();
    const rest = x + (vx * Math.abs(vx)) / (2 * AIR_ACCELERATION);
    await run.play(2, ['jump', rest < middle ? 'right' : 'left']);
  }
  await run.play(2, []);
  await run.waitUntil(2 * (FIRE.offSeconds + FIRE.burningSeconds));
  expect(run.outcome()).toBeUndefined();
  expect(run.body()).toMatchObject({ y, grounded: true });
});

test('a flamethrower may not shoot into a Safe Zone', async () => {
  // The Safe Zone of the finish begins at x = 15.
  const build = (x: number) => [{ item: 'flamethrower', x, y: 5, rotation: 1 }] as const;
  run = await TestRun.start({ map: HALL, build: build(11) });
  await run.finish();
  await expect(run.next(build(12))).rejects.toThrow('could not place');
});

test('timed Traps start again with every Run', async () => {
  run = await TestRun.start({
    map: HALL,
    players: 2,
    build: [
      { item: 'saw', x: 5, y: 2, rotation: 1 },
      { item: 'flamethrower', x: 10, y: 4 },
    ],
  });
  const deaths: (Outcome | undefined)[][] = [];
  for (let round = 1; round <= 2; round++) {
    // The first Player passes below the saw and dies in the fire. The second walks into the saw.
    await run.waitUntil(THERE_AND_BACK * 0.85);
    await run.play(90, ['right']);
    await run.waitUntil(THERE_AND_BACK * 2.2);
    await run.play(90, [], ['right']);
    deaths.push([run.outcome(0), run.outcome(1)]);
    if (round === 1) await run.next();
  }
  const [sawOwner, fireOwner] = run.ids;
  expect(deaths[0]).toMatchObject([
    { type: 'died', trapOwnerIds: [fireOwner] },
    { type: 'died', trapOwnerIds: [sawOwner] },
  ]);
  expect(deaths[1]).toEqual(deaths[0]);
});
