import { afterEach, beforeEach, expect, test } from 'vitest';
import { MAP_IDS } from '../../src/shared/maps/catalogue.ts';
import { TestServer } from '../support/TestServer.ts';

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.start();
});
afterEach(() => server.stop());

test('a Player creates a Session, gets a 4-letter code and becomes its Host', async () => {
  const ana = await server.connect();
  const { playerId, session } = await ana.create('Ana');

  expect(session.code).toMatch(/^[A-Z]{4}$/);
  expect(session.players).toEqual([
    { id: playerId, name: 'Ana', color: expect.stringMatching(/^#[0-9a-f]{6}$/) },
  ]);
  expect(session.hostId).toBe(playerId);
  expect(session.phase).toEqual({ name: 'lobby', rounds: 20, map: 'meadow' });
});

test('friends join with the code in any case, and everyone sees the Lobby update', async () => {
  const ana = await server.connect();
  const { session } = await ana.create('Ana');
  const ben = await server.connect();
  const joined = await ben.join(` ${session.code.toLowerCase()} `, 'Ben');

  expect(joined.session.code).toBe(session.code);
  expect(joined.session.players.map((player) => player.name)).toEqual(['Ana', 'Ben']);
  expect(await ana.session()).toEqual(joined.session);

  ben.disconnect();
  const after = await ana.session();
  expect(after.players.map((player) => player.name)).toEqual(['Ana']);
});

test('Sessions are separate and have different codes', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const first = await ana.create('Sam');
  const second = await ben.create('Sam');

  expect(second.session.code).not.toBe(first.session.code);
  expect(second.session.players).toHaveLength(1);
});

test('a wrong code is refused, and the Player can try again', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');

  ben.send({ type: 'join', code: 'IIII', name: 'Ben' });
  expect((await ben.next('error')).code).toBe('session-not-found');
  expect((await ben.join(session.code, 'Ben')).session.players).toHaveLength(2);
});

test('ten Players with ten different colours fill a Session, until one leaves', async () => {
  const ana = await server.connect();
  const { session } = await ana.create('Player 1');
  const others = [];
  for (let i = 2; i <= 10; i++) {
    const player = await server.connect();
    const joined = await player.join(session.code, `Player ${i}`);
    others.push(player);
    expect(new Set(joined.session.players.map(({ color }) => color)).size).toBe(i);
  }

  const late = await server.connect();
  late.send({ type: 'join', code: session.code, name: 'Late' });
  expect((await late.next('error')).code).toBe('session-full');

  await ana.session(({ players }) => players.length === 10);
  others[3]!.disconnect();
  await ana.session(({ players }) => players.length === 9);
  const joined = await late.join(session.code, 'Late');
  expect(new Set(joined.session.players.map(({ color }) => color)).size).toBe(10);
  expect(new Set(joined.session.players.map(({ id }) => id)).size).toBe(10);
});

test.each([
  ['', 'name-missing'],
  [' \u200b\t ', 'name-missing'],
  ['\u3164', 'name-missing'],
  ['seventeen letters', 'name-too-long'],
])('the name %j is refused with %s', async (name, code) => {
  const ana = await server.connect();
  ana.send({ type: 'create', name });
  expect((await ana.next('error')).code).toBe(code);
});

test('a name is taken if it looks the same as one in the Session', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana  Banana');
  for (const name of ['Ana Banana', ' ana banana ', 'Ana\u200b Banana', 'Ana \u200b Banana']) {
    ben.send({ type: 'join', code: session.code, name });
    expect((await ben.next('error')).code).toBe('name-taken');
  }
});

test('only the Host can start, and everyone sees it', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');

  ben.send({ type: 'start' });
  expect((await ben.next('error')).code).toBe('not-host');

  ana.send({ type: 'start' });
  for (const player of [ana, ben]) {
    await player.session(({ phase }) => phase.name !== 'lobby');
  }
});

test('the Host chooses 5, 10, 15 or 20 Rounds, and everyone sees it', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');

  for (const rounds of [5, 10, 15, 20] as const) {
    ana.send({ type: 'choose-rounds', rounds });
    expect((await ben.session()).phase).toEqual({ name: 'lobby', rounds, map: 'meadow' });
  }

  ben.send({ type: 'choose-rounds', rounds: 5 });
  expect((await ben.next('error')).code).toBe('not-host');
  const cai = await server.connect();
  expect((await cai.join(session.code, 'Cai')).session.phase).toEqual({ name: 'lobby', rounds: 20, map: 'meadow' });
});

test('the Host chooses a Map, and everyone sees it and plays on it', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');

  for (const map of [...MAP_IDS, 'random', 'volcano'] as const) {
    ana.send({ type: 'choose-map', map });
    expect((await ben.session()).phase).toEqual({ name: 'lobby', rounds: 20, map });
  }
  ben.send({ type: 'choose-map', map: 'sky' });
  expect((await ben.next('error')).code).toBe('not-host');
  ana.sendRaw(JSON.stringify({ type: 'choose-map', map: 'toString' }));
  expect((await ana.next('error')).code).toBe('invalid-message');

  ana.send({ type: 'start' });
  for (const player of [ana, ben]) {
    expect((await player.session(({ phase }) => phase.name === 'building')).phase).toMatchObject({ map: 'volcano' });
  }
});

test('chance can choose every Map', async () => {
  const seen = new Set<string>();
  for (let match = 0; match < 60; match++) {
    const ana = await server.connect();
    await ana.create('Ana');
    ana.send({ type: 'choose-map', map: 'random' });
    ana.send({ type: 'start' });
    const { phase } = await ana.session((session) => session.phase.name === 'building');
    if (phase.name === 'building') seen.add(phase.map);
  }
  expect([...seen].sort()).toEqual([...MAP_IDS].sort());
});

test('when the Host leaves the Lobby, the longest-present Player can start', async () => {
  const [ana, ben, cai] = [await server.connect(), await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  const { playerId } = await ben.join(session.code, 'Ben');
  await cai.join(session.code, 'Cai');

  ana.disconnect();
  const after = await cai.session(({ players }) => players.length === 2);
  expect(after.hostId).toBe(playerId);
});

test('a Session ends a few minutes after everyone has left', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  ana.disconnect();
  await ana.closed;
  await ben.settled();

  server.clock.advance(5 * 60_000);
  ben.send({ type: 'join', code: session.code, name: 'Ben' });
  expect((await ben.next('error')).code).toBe('session-not-found');
});
