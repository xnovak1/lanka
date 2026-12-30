import { afterEach, expect, test } from 'vitest';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { Runner } from '../../src/shared/simulation/run.ts';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestRun } from '../support/TestRun.ts';
import { TestServer } from '../support/TestServer.ts';
import { HALL } from '../support/maps.ts';

const FLOOR = 6;

/** Like the hall, but with a pit to the left of the start. */
const FINISH_OR_PIT = drawnMap([
  ...Array.from({ length: 5 }, () => '....................'),
  '..S................F',
  '..##################',
]);

let server: TestServer;
afterEach(() => server.stop());

async function startRun(options: Parameters<typeof TestRun.start>[0]): Promise<TestRun> {
  const run = await TestRun.start({ map: HALL, ...options });
  server = run.server;
  return run;
}

/** Where the Items are that everyone sees in this Run. */
const itemsIn = ({ phase }: TestRun) => phase.items.map(({ type, x, y }: PlacedItem) => `${type} ${x},${y}`);

test('a Bomb removes every Item that touches the 3×3 area around it, and disappears', async () => {
  const run = await startRun({
    players: 5,
    build: [
      { item: 'block', x: 8, y: 2 },
      // Only parts of them are in the area.
      { item: 'plank', x: 3, y: 1 },
      { item: 'plank', x: 7, y: 2, rotation: 1 },
      // Right beside it, and right below it.
      { item: 'block', x: 9, y: 2 },
      { item: 'plank', x: 8, y: 4 },
    ],
  });
  expect(run.phase.items).toHaveLength(5);
  await run.finish();

  await run.next([{ item: 'bomb', x: 7, y: 2 }]);
  expect(itemsIn(run)).toEqual(['block 9,2', 'plank 8,4']);
  await run.finish();

  // They don't come back.
  await run.next();
  expect(itemsIn(run)).toEqual(['block 9,2', 'plank 8,4']);
});

test('a Bomb can go over other Items, and explodes only when the Building Phase ends', async () => {
  server = await TestServer.start({ map: HALL, offerFor: () => ['block', 'bomb'] });
  const [ana, ben, cai] = await startMatch(3);
  ana!.send({ type: 'place', item: 'block', x: 7, y: 2, rotation: 0 });
  await ana!.settled();
  ben!.send({ type: 'place', item: 'bomb', x: 7, y: 2, rotation: 0 });
  const { phase } = await cai!.session(({ phase }) => phase.name === 'building' && phase.placed.length === 2);
  expect(phase).toMatchObject({ name: 'building', items: [{ type: 'block' }, { type: 'bomb' }] });

  // Bombs only make room once they have exploded.
  cai!.send({ type: 'place', item: 'block', x: 7, y: 2, rotation: 0 });
  expect((await cai!.next('error')).code).toBe('cells-not-free');
  server.clock.advance(20_000);
  const run = await cai!.session(({ phase }) => phase.name === 'run');
  expect(run.phase).toMatchObject({ items: [] });
});

test.each([
  ['in the Safe Zone of the start', 2, 5],
  ['in the Safe Zone of the finish', 15, 3],
  ['on terrain', 7, 6],
])('a Bomb cannot be placed %s', async (_, x, y) => {
  server = await TestServer.start({ map: HALL, offerFor: () => ['bomb'] });
  const [ana] = await startMatch(1);
  ana!.send({ type: 'place', item: 'bomb', x, y, rotation: 0 });
  expect((await ana!.next('error')).code).toBe('cells-not-free');
  // Its area may reach into a Safe Zone.
  ana!.send({ type: 'place', item: 'bomb', x: 3, y: 5, rotation: 0 });
  await ana!.session(({ phase }) => phase.name === 'run');
});

test('a Bomb leaves the Map as it was', async () => {
  const run = await startRun({ build: [{ item: 'bomb', x: 7, y: 5 }] });
  while (run.body().x < 10) {
    await run.play(2, ['right']);
    expect(run.body().y).toBe(FLOOR);
  }
});

test('two Bombs with overlapping areas both explode, even if one is in the area of the other', async () => {
  const run = await startRun({
    players: 4,
    build: [
      { item: 'block', x: 5, y: 2 },
      { item: 'block', x: 7, y: 2 },
      { item: 'block', x: 9, y: 2 },
      { item: 'block', x: 10, y: 2 },
    ],
  });
  await run.finish();
  await run.next([
    { item: 'bomb', x: 6, y: 1 },
    { item: 'bomb', x: 8, y: 2 },
  ]);
  expect(itemsIn(run)).toEqual(['block 10,2']);
  await run.finish();

  await run.next([
    { item: 'block', x: 6, y: 2 },
    { item: 'block', x: 9, y: 2 },
    { item: 'bomb', x: 7, y: 2 },
    { item: 'bomb', x: 8, y: 2 },
  ]);
  expect(itemsIn(run)).toEqual(['block 10,2']);
});

test('after a Run nobody finished, and only then, every Offer contains a Bomb', async () => {
  server = await TestServer.start({ map: FINISH_OR_PIT });
  const players = await startMatch(10);
  const offers = () => Promise.all(players.map(async (player) => (await player.next('offer')).items));
  const haveBomb = async () => (await offers()).map((offer) => offer.includes('bomb'));
  const run = async (finishes: boolean) => {
    server.clock.advance(20_000);
    await players[0]!.session(({ phase }) => phase.name === 'run');
    for (const [index, player] of players.entries()) await hold(player, finishes && index === 0 ? 'right' : 'left');
    server.clock.advance(10_000);
    await players[0]!.session(({ phase }) => phase.name === 'scores');
    server.clock.advance(5000);
  };

  expect(await haveBomb()).toContain(false);
  for (let round = 1; round <= 3; round++) {
    await run(false);
    const next = await offers();
    for (const offer of next) {
      expect(offer).toContain('bomb');
      expect(new Set(offer).size).toBe(3);
    }
  }
  await run(true);
  expect(await haveBomb()).toContain(false);
});

test('a Player who finishes and then leaves has still finished', async () => {
  server = await TestServer.start({ map: FINISH_OR_PIT });
  const [ana, ...others] = await startMatch(10);
  await ana!.next('offer');
  server.clock.advance(20_000);
  await ana!.session(({ phase }) => phase.name === 'run');
  await hold(ana!, 'right');
  server.clock.advance(10_000);
  const isFinished = ({ outcome }: Runner) => outcome?.type === 'finished';
  await ana!.next('run', ({ state }) => Object.values(state.runners).some(isFinished));
  ana!.disconnect();
  await others[0]!.session(({ players, phase }) => players[0]!.away === true && phase.name === 'run');

  for (const player of others) await hold(player, 'left');
  server.clock.advance(4000);
  for (const player of others) await player.session(({ phase }) => phase.name === 'scores');
  server.clock.advance(5000);
  const offers = await Promise.all(others.map(async (player) => (await player.next('offer')).items));
  expect(offers.every((offer) => offer.includes('bomb'))).toBe(false);
});

/** Holds one button for the rest of the Run. */
async function hold(player: FakePlayer, button: 'left' | 'right'): Promise<void> {
  player.send({ type: 'input', step: 1, held: [button] });
  await player.settled();
}

/** Players in a Match that has just started, on `server`. */
async function startMatch(count: number): Promise<FakePlayer[]> {
  const { players } = await server.gather(count);
  players[0]!.send({ type: 'start' });
  return players;
}
