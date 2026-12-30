import { afterEach, expect, test } from 'vitest';
import type { RoundScore } from '../../src/shared/protocol.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { Outcome } from '../../src/shared/simulation/run.ts';
import { FIRE, SAW_SECONDS, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';

/** Items can be placed from x = 3 to 14. Everyone starts at x = 0.5 or slightly beside it. */
const THERE_AND_BACK = 2 * SAW_SECONDS;

const HALL = drawnMap([
  '..................',
  '..................',
  '..................',
  '..................',
  '..................',
  'S................F',
  '##################',
]);

let run: TestRun;
afterEach(() => run.server.stop());

/** Lets time pass until this many seconds after the start of the Run. */
async function waitUntil(seconds: number): Promise<void> {
  const steps = Math.round(seconds * STEPS_PER_SECOND) - run.state.step;
  if (steps <= 0) throw new Error(`Already at step ${run.state.step}`);
  await run.wait(steps + (steps % 2));
}

/** One Player walks to the right until here, and stops there. The others stand still. */
async function walkTo(x: number, player = 0, held: Button[] = []): Promise<void> {
  const only = (buttons: Button[]) => run.ids.map((_, index) => (index === player ? buttons : []));
  while (run.body(player).x < x) {
    if (run.outcome(player)) throw new Error(`Died at x = ${run.body(player).x}`);
    await run.play(2, ...only(['right', ...held]));
  }
  await run.play(2, ...only(held));
}

async function scores(): Promise<RoundScore[]> {
  const { phase } = await run.players[0]!.session(({ phase }) => phase.name === 'scores');
  if (phase.name !== 'scores') throw new Error('Unreachable');
  return run.ids.map((id) => phase.scores.find(({ player }) => player.id === id)!);
}

test('a saw leaves its end of the track and comes back to kill who stands there', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'saw', x: 5, y: 5 }] });
  await waitUntil(THERE_AND_BACK * 0.25);
  await walkTo(5);
  await waitUntil(THERE_AND_BACK * 0.6);
  expect(run.outcome()).toBeUndefined();
  await waitUntil(THERE_AND_BACK);
  expect(run.outcome()).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  expect(run.outcome()!.step).toBeGreaterThan(THERE_AND_BACK * 0.6 * STEPS_PER_SECOND);
});

test('a saw comes all the way to the other end of its track', async () => {
  run = await TestRun.start({ map: HALL, build: [{ item: 'saw', x: 3, y: 4 }] });
  // Crawls below it to the far end, and stands up there.
  await walkTo(6.4, 0, ['crouch']);
  await waitUntil(THERE_AND_BACK * 1.1);
  expect(run.outcome()).toBeUndefined();
  await run.play(2);
  expect(run.body().crouched).toBe(false);
  await waitUntil(THERE_AND_BACK * 1.25);
  expect(run.outcome()).toBeUndefined();
  await waitUntil(THERE_AND_BACK * 1.5);
  expect(run.outcome()).toMatchObject({ type: 'died' });
});

test('a turned saw moves up and down, and lets Players pass while it is up', async () => {
  run = await TestRun.start({ map: HALL, players: 2, build: [{ item: 'saw', x: 8, y: 2, rotation: 1 }] });
  await waitUntil(THERE_AND_BACK * 0.8);
  await run.play(THERE_AND_BACK * STEPS_PER_SECOND, ['right']);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  expect(run.outcome(1)).toBeUndefined();

  // It has come down by the time the second Player gets there.
  await waitUntil(THERE_AND_BACK * 2.2);
  await run.play(THERE_AND_BACK * STEPS_PER_SECOND, [], ['right']);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  expect(await scores()).toMatchObject([{ kills: 1, gained: 170 }, { gained: 0 }]);
});

test('a fireplace kills only while it burns', async () => {
  run = await TestRun.start({ map: HALL, players: 3, build: [{ item: 'fireplace', x: 6, y: 4 }] });
  const lit = FIRE.safeSeconds + FIRE.warningSeconds;
  const cycle = lit + FIRE.burningSeconds;

  // Safe at first: the first Player passes, and the second stays in it until the warning is over.
  await run.play(120, ['right'], []);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  await waitUntil(cycle);
  await walkTo(6.2, 1);
  await waitUntil(cycle + lit - 0.05);
  expect(run.outcome(1)).toBeUndefined();
  await waitUntil(cycle + lit + 0.05);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });

  // The third Player waits in front of the flames until they go out.
  await walkTo(5, 2);
  expect(run.state.step / STEPS_PER_SECOND).toBeLessThan(2 * cycle);
  await waitUntil(2 * cycle);
  await run.play(120, [], [], ['right']);
  expect(run.outcome(2)).toMatchObject({ type: 'finished' });
  expect(await scores()).toMatchObject([{ kills: 1, gained: 170 }, { gained: 0 }, { gained: 130 }]);
});

test('timed Traps start again with every Run', async () => {
  run = await TestRun.start({
    map: HALL,
    players: 2,
    build: [
      { item: 'saw', x: 5, y: 2, rotation: 1 },
      { item: 'fireplace', x: 10, y: 4 },
    ],
  });
  const deaths: (Outcome | undefined)[][] = [];
  for (let round = 1; round <= 2; round++) {
    // The first Player passes below the saw and dies in the fire. The second walks into the saw.
    await waitUntil(THERE_AND_BACK * 0.85);
    await run.play(90, ['right']);
    await waitUntil(THERE_AND_BACK * 2.2);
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
