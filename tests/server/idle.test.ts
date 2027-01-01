import { afterEach, expect, test } from 'vitest';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { HALL } from '../support/maps.ts';
import { TestRun } from '../support/TestRun.ts';

let run: TestRun;
afterEach(() => run.server.stop());

/** What this Player is told about being idle, this many seconds after the start of the Run. */
async function warning(player: FakePlayer, seconds: number): Promise<number | undefined> {
  return (await player.next('run', ({ state }) => state.step >= seconds * 60)).idleSecondsLeft;
}

/** Lets time pass without `run.waitUntil`, which would read the messages this test is about. */
async function passUntil(seconds: number, from: number): Promise<void> {
  for (const player of run.players) await player.settled();
  run.server.clock.advance((seconds - from) * 1000);
}

test('whoever does nothing for 30 seconds dies, after a countdown of 10 that only they see', async () => {
  run = await TestRun.start({ map: HALL, players: 2 });
  const [ana, ben] = run.players as [FakePlayer, FakePlayer];
  // Ben crouches once in between, which is enough.
  await run.waitUntil(15);
  await run.playOnly(1, 30, ['crouch']);
  await run.playOnly(1, 30, []);
  const now = run.state.step / 60;
  expect(now).toBe(16);

  await passUntil(31, now);
  expect(await warning(ana, 19.9)).toBeUndefined();
  expect(await warning(ana, 20)).toBe(10);
  expect(await warning(ana, 25)).toBe(5);
  expect(await warning(ana, 29.9)).toBe(1);
  const { state, idleSecondsLeft } = await ana.next('run', ({ state }) => state.step >= 30 * 60);
  expect(state.runners[run.ids[0]!]!.outcome).toEqual({ type: 'died', step: 30 * 60 });
  expect(state.runners[run.ids[1]!]!.outcome).toBeUndefined();
  expect(idleSecondsLeft).toBeUndefined();
  expect(await warning(ben, 30)).toBeUndefined();
});

test('a Run ends by itself when everyone is idle, and holding one button counts as idle', async () => {
  run = await TestRun.start({ map: HALL, players: 2 });
  await run.play(2, [], ['crouch']);
  await run.waitUntil(31);
  expect(run.outcome(0)).toMatchObject({ type: 'died' });
  expect(run.outcome(1)).toMatchObject({ type: 'died' });
  const scores = await run.scores();
  expect(scores.map(({ points }) => points)).toEqual([0, 0]);
});

test('the time starts again with every press and release', async () => {
  run = await TestRun.start({ map: HALL });
  for (const held of ['crouch', undefined, 'crouch', undefined] as const) {
    await run.play(25 * 60, held ? [held] : []);
    expect(run.outcome()).toBeUndefined();
  }
});
