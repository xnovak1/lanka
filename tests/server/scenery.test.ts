import { afterEach, beforeEach, expect, test } from 'vitest';
import { SCENERIES, type Scenery } from '../../src/shared/protocol.ts';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestServer } from '../support/TestServer.ts';

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.start();
});
afterEach(() => server.stop());

async function sceneryOf(player: FakePlayer): Promise<Scenery> {
  const { phase } = await player.session((session) => session.phase.name === 'building');
  if (phase.name !== 'building') throw new Error('The Match has not begun');
  return phase.scenery;
}

test('chance decides which Scenery a Match has, and everyone sees the same', async () => {
  const seen = new Set<Scenery>();
  for (let match = 0; match < 20; match++) {
    const [ana, ben] = [await server.connect(), await server.connect()];
    const { session } = await ana.create('Ana');
    await ben.join(session.code, 'Ben');
    ana.send({ type: 'start' });
    const scenery = await sceneryOf(ana);
    expect(await sceneryOf(ben)).toBe(scenery);
    seen.add(scenery);
  }
  expect([...seen].sort()).toEqual([...SCENERIES]);
});
