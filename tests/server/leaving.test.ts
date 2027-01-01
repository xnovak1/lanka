import { afterEach, expect, test } from 'vitest';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { HALL } from '../support/maps.ts';
import { TestRun } from '../support/TestRun.ts';
import { TestServer } from '../support/TestServer.ts';

let server: TestServer;
let run: TestRun;
afterEach(() => server.stop());

async function gather(count: number) {
  server = await TestServer.start({ offerFor: () => ['block', 'plank', 'spikes'] });
  return server.gather(count);
}

async function startRun(players: number): Promise<TestRun> {
  run = await TestRun.start({ map: HALL, players, rounds: 5 });
  server = run.server;
  return run;
}

/** The token of somebody without a place leads nowhere. */
async function expectNoWayBack(code: string, token: string): Promise<void> {
  const again = await server.connect();
  again.send({ type: 'rejoin', code, token });
  expect((await again.next('error')).code).toBe('token-unknown');
}

test('Lobby: whoever leaves is gone for good, and the next Host takes over', async () => {
  const { code, players, ids, tokens } = await gather(2);
  const [ana, ben] = players as [FakePlayer, FakePlayer];
  ana.send({ type: 'leave' });
  const after = await ben.session(({ players }) => players.length === 1);
  expect(after.hostId).toBe(ids[1]);
  await expectNoWayBack(code, tokens[0]!);

  // The same connection can enter a Session again.
  const { playerId } = await ana.join(code, 'Player 1');
  expect(playerId).not.toBe(ids[0]);
});

test('Lobby: the Host removes a Player, who may join again', async () => {
  const { code, players, ids, tokens } = await gather(3);
  const [ana, ben, cai] = players as [FakePlayer, FakePlayer, FakePlayer];
  ben.send({ type: 'remove', playerId: ids[2]! });
  expect((await ben.next('error')).code).toBe('not-host');

  ana.send({ type: 'remove', playerId: ids[1]! });
  await ben.next('removed');
  await ben.closed;
  await cai.session((session) => session.players.length === 2);
  await expectNoWayBack(code, tokens[1]!);
  const again = await server.connect();
  expect((await again.join(code, 'Player 2')).session.players).toHaveLength(3);
});

test('the Host cannot remove themselves, nor anybody who is not there', async () => {
  const { players, ids } = await gather(2);
  const [ana, ben] = players as [FakePlayer, FakePlayer];
  await ana.session((session) => session.players.length === 2);
  for (const playerId of [ids[0]!, 'p99']) ana.send({ type: 'remove', playerId });
  await ana.settled();
  await ben.settled();
  expect(ana.hasUnread('session')).toBe(false);
  expect(ana.hasUnread('removed')).toBe(false);
});

test('Building Phase: nobody waits for a Player who has left, and their Item stays', async () => {
  const { players, ids } = await gather(3);
  const [ana, ben, cai] = players as [FakePlayer, FakePlayer, FakePlayer];
  ana.send({ type: 'start' });
  await ana.session(({ phase }) => phase.name === 'building');
  ben.send({ type: 'place', item: 'block', x: 20, y: 4, rotation: 0 });
  await ben.session(({ phase }) => phase.name === 'building' && phase.placed.length === 1);
  ana.send({ type: 'place', item: 'block', x: 26, y: 4, rotation: 0 });
  ben.send({ type: 'leave' });
  await ana.session((session) => session.players.length === 2);
  ana.send({ type: 'remove', playerId: ids[2]! });
  await cai.next('removed');

  const { phase, players: left } = await ana.session(({ phase }) => phase.name === 'run');
  expect(left.map(({ id }) => id)).toEqual([ids[0]]);
  expect(phase.name === 'run' && phase.items.map(({ ownerId }) => ownerId).sort()).toEqual([ids[0], ids[1]]);
});

test('Run: a Player who leaves is dead, missing from the scores, and makes room for somebody else', async () => {
  await startRun(3);
  const [ana, ben] = run.players as [FakePlayer, FakePlayer];
  ben.send({ type: 'leave' });
  await ana.session(({ players }) => players.length === 2);
  await run.players[2]!.settled();
  server.clock.advance(100);
  const { state } = await ana.next('run');
  expect(state.runners[run.ids[1]!]!.outcome).toMatchObject({ type: 'died' });
  expect(state.runners[run.ids[0]!]!.outcome).toBeUndefined();

  // Their colour and name are free again, but not their points.
  const { session } = await ben.join(run.code, 'Player 2');
  expect(session.players).toHaveLength(3);
  for (const player of [ana, run.players[2]!]) player.send({ type: 'leave' });
  for (const player of [ana, run.players[2]!]) await player.settled();
  server.clock.advance(100);
  const { phase } = await ben.session(({ phase }) => phase.name === 'scores');
  expect(phase.name === 'scores' && phase.scores.map(({ player, points }) => [player.name, points])).toEqual([['Player 2', 0]]);
});

test('the Host removes somebody who is disconnected, and with that frees their place', async () => {
  await startRun(2);
  const [ana, ben] = run.players as [FakePlayer, FakePlayer];
  ben.disconnect();
  await ana.session(({ players }) => players[1]?.away === true);
  ana.send({ type: 'remove', playerId: run.ids[1]! });
  const after = await ana.session(({ players }) => players.length === 1);
  expect(after.hostId).toBe(run.ids[0]);
});

test('a Match goes on with somebody new after everyone has left it', async () => {
  await startRun(1);
  const [ana] = run.players as [FakePlayer];
  ana.send({ type: 'leave' });
  await ana.settled();
  server.clock.advance(60_000);
  const { session, playerId } = await ana.join(run.code, 'Somebody');
  expect(session.hostId).toBe(playerId);
  await ana.session(({ phase }) => phase.name === 'scores');
  server.clock.advance(5_000);
  await ana.session(({ phase }) => phase.name === 'building');
});
