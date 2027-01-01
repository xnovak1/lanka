import { afterEach, beforeEach, expect, test } from 'vitest';
import { TestServer } from '../support/TestServer.ts';

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.start();
});
afterEach(() => server.stop());

test.each([
  'not json',
  'null',
  '[]',
  '{}',
  '{"type":"nonsense"}',
  '{"type":"toString"}',
  '{"type":"create"}',
  '{"type":"create","name":{"length":3}}',
  '{"type":"join","name":"Ana"}',
  '{"type":"join","name":"Ana","code":1234}',
  '{"type":"rejoin","code":"ABCD"}',
  '{"type":"rejoin","code":"ABCD","token":["x"]}',
  '{"type":"create","name":"Ana","isPublic":"yes"}',
  '{"type":"start"}',
  '{"type":"choose-access","isPublic":true}',
  '{"type":"choose-access","isPublic":"true"}',
  '{"type":"leave"}',
  '{"type":"remove","playerId":"p1"}',
  '{"type":"remove"}',
  '{"type":"choose-rounds"}',
  '{"type":"choose-rounds","rounds":7}',
  '{"type":"choose-rounds","rounds":"5"}',
  '{"type":"place","item":"block","x":3,"y":3,"rotation":0}',
  '{"type":"place","item":"toString","x":3,"y":3,"rotation":0}',
  '{"type":"place","item":"block","x":3.5,"y":3,"rotation":0}',
  '{"type":"place","item":"block","x":3,"rotation":0}',
  '{"type":"place","item":"block","x":3,"y":3,"rotation":4}',
  '{"type":"place","item":"block","x":3,"y":3,"rotation":"0"}',
  '{"type":"aim"}',
  '{"type":"aim","aim":null}',
  '{"type":"aim","aim":{"type":"block","x":3.5,"y":3,"rotation":0}}',
  '{"type":"aim","aim":{"type":"toString","x":3,"y":3,"rotation":0}}',
  '{"type":"input","step":1,"held":[]}',
  '{"type":"input","step":0,"held":[]}',
  '{"type":"input","step":1.5,"held":[]}',
  '{"type":"input","step":"1","held":[]}',
  '{"type":"input","step":1}',
  '{"type":"input","step":1,"held":"left"}',
  '{"type":"input","step":1,"held":["fly"]}',
  '{"type":"input","step":1,"held":["left","left","left","left","left","left","left","left","left"]}',
])('refuses %s and stays usable', async (data) => {
  const ana = await server.connect();
  ana.sendRaw(data);
  expect((await ana.next('error')).code).toBe('invalid-message');
  await ana.create('Ana');
});

test('answers a ping at any time, in a Session or not', async () => {
  const ana = await server.connect();
  ana.send({ type: 'ping' });
  await ana.next('pong');
  await ana.create('Ana');
  ana.send({ type: 'ping' });
  await ana.next('pong');
  expect(ana.hasUnread('error')).toBe(false);
});

test('refuses binary messages', async () => {
  const ana = await server.connect();
  ana.sendRaw(Buffer.from('{"type":"create","name":"Ana"}'));
  expect((await ana.next('error')).code).toBe('invalid-message');
});

test('a Player cannot be in two Sessions at once', async () => {
  const ana = await server.connect();
  await ana.create('Ana');
  ana.send({ type: 'create', name: 'Ana' });
  expect((await ana.next('error')).code).toBe('invalid-message');
});

test('disconnects a sender of oversized messages, without disturbing others', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');

  ben.sendRaw(JSON.stringify({ type: 'create', name: 'x'.repeat(100_000) }));
  expect(await ben.closed).toBe(1009);
  await ana.session(({ players }) => players.length === 1);
});

test('disconnects a sender of too many messages', async () => {
  const ana = await server.connect();
  for (let i = 0; i < 2000; i++) ana.sendRaw('{"type":"start"}');
  expect(await ana.closed).toBe(1008);
});

test('allows a steady 60 messages a second', async () => {
  const ana = await server.connect();
  await ana.create('Ana');
  for (let second = 0; second < 20; second++) {
    for (let i = 0; i < 60; i++) ana.send({ type: 'create', name: 'again' });
    for (let i = 0; i < 60; i++) await ana.next('error');
    server.clock.advance(1000);
  }
});

test('answers the health check', async () => {
  const response = await fetch(`${server.httpUrl}/health`);
  expect(response.status).toBe(200);
  expect((await fetch(`${server.httpUrl}/nothing-here`)).status).toBe(404);
});

test('tells connected Players before the server stops', async () => {
  const [ana, ben] = [await server.connect(), await server.connect()];
  const { session } = await ana.create('Ana');
  await ben.join(session.code, 'Ben');

  const stopped = server.stop();
  for (const player of [ana, ben]) {
    await player.next('closing');
    expect(await player.closed).toBe(1001);
  }
  await stopped;
});
