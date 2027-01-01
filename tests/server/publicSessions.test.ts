import { afterEach, beforeEach, expect, test } from 'vitest';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestServer } from '../support/TestServer.ts';

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.start();
});
afterEach(() => server.stop());

/** Somebody who looks at the list. */
async function visitor(): Promise<FakePlayer> {
  const player = await server.connect();
  player.send({ type: 'list' });
  return player;
}

test('a Session is private until the Host opens it to everyone, and can be closed again', async () => {
  const [ana, ben, eve] = [await server.connect(), await server.connect(), await visitor()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');
  expect(session.isPublic).toBe(false);
  expect(await eve.publicSessions()).toEqual([]);

  ben.send({ type: 'choose-access', isPublic: true });
  expect((await ben.next('error')).code).toBe('not-host');

  ana.send({ type: 'choose-access', isPublic: true });
  expect((await ben.session()).isPublic).toBe(true);
  expect(await eve.publicSessions()).toEqual([{ code: session.code, hostName: 'Ana', players: 2, map: 'meadow' }]);

  ana.send({ type: 'choose-access', isPublic: false });
  const closed = await ben.session();
  expect(closed).toMatchObject({ isPublic: false, code: session.code });
  expect(await eve.publicSessions()).toEqual([]);
});

test('a Session can be public from the start, and anyone joins it from the list or with its code', async () => {
  const [ana, ben, eve] = [await server.connect(), await server.connect(), await visitor()];
  const { session } = await ana.create('Ana', true);
  expect(session.isPublic).toBe(true);

  const [listed] = await eve.publicSessions((sessions) => sessions.length === 1);
  await eve.join(listed!.code, 'Eve');
  const { session: joined } = await ben.join(session.code, 'Ben');
  expect(joined.players.map(({ name }) => name)).toEqual(['Ana', 'Eve', 'Ben']);
});

test('the list follows the Map, the Players, the Host and the Rounds, with waiting Sessions first', async () => {
  const [ana, ben, cai, eve] = [await server.connect(), await server.connect(), await server.connect(), await visitor()];
  const { code } = (await ana.create('Ana', true)).session;
  const { code: other } = (await cai.create('Cai', true)).session;
  await eve.publicSessions((sessions) => sessions.length === 2);

  ana.send({ type: 'choose-map', map: 'random' });
  expect((await eve.publicSessions())[0]).toEqual({ code, hostName: 'Ana', players: 1, map: 'random' });
  await ben.join(code, 'Ben');
  expect((await eve.publicSessions())[0]).toMatchObject({ code, players: 2 });

  ana.send({ type: 'choose-rounds', rounds: 5 });
  ana.send({ type: 'start' });
  const [first, second] = await eve.publicSessions();
  expect(first).toMatchObject({ code: other });
  expect(second).toMatchObject({ code, playing: { round: 1, rounds: 5 } });
  expect(second!.map).not.toBe('random');

  // During a Match a place is kept, and the other Player becomes Host.
  ana.disconnect();
  expect((await eve.publicSessions())[1]).toMatchObject({ code, hostName: 'Ben', players: 2 });
});

test('full Sessions, and those without anyone connected, are not listed', async () => {
  const [host, eve] = [await server.connect(), await visitor()];
  const { code } = (await host.create('Player 1', true)).session;
  const others: FakePlayer[] = [];
  for (let number = 2; number <= 10; number++) {
    others.push(await server.connect());
    await others.at(-1)!.join(code, `Player ${number}`);
  }
  await eve.publicSessions(([session]) => session?.players === 9);
  expect(await eve.publicSessions()).toEqual([]);

  others[0]!.disconnect();
  expect(await eve.publicSessions()).toMatchObject([{ code, players: 9 }]);

  for (const player of [host, ...others]) player.disconnect();
  await eve.publicSessions((sessions) => sessions.length === 0);
  // Whoever still has the code finds it, and brings it back.
  const back = await server.connect();
  await back.join(code, 'Back');
  expect(await eve.publicSessions()).toMatchObject([{ code, hostName: 'Back', players: 1 }]);
});

test('only changes that show in the list are sent, and none after entering a Session', async () => {
  const [ana, ben, eve] = [await server.connect(), await server.connect(), await visitor()];
  const { code } = (await ana.create('Ana', true)).session;
  await eve.publicSessions(([session]) => session?.players === 1);
  ana.send({ type: 'choose-rounds', rounds: 5 });
  await ana.settled();
  await eve.settled();
  expect(eve.hasUnread('public-sessions')).toBe(false);

  // Being refused leaves the list as it is.
  eve.send({ type: 'join', code, name: 'Ana' });
  expect((await eve.next('error')).code).toBe('name-taken');
  await ben.join(code, 'Ben');
  await eve.publicSessions(([session]) => session?.players === 2);

  await eve.join(code, 'Eve');
  ana.send({ type: 'choose-map', map: 'volcano' });
  await eve.session(({ phase }) => 'map' in phase && phase.map === 'volcano');
  await eve.settled();
  expect(eve.hasUnread('public-sessions')).toBe(false);
  eve.send({ type: 'list' });
  expect((await eve.next('error')).code).toBe('invalid-message');
});
