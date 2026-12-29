import { afterEach, describe, expect, test } from 'vitest';
import type { ServerOptions } from '../../src/server/startServer.ts';
import { ITEMS, type ItemType } from '../../src/shared/items/catalogue.ts';
import type { ItemDefinition } from '../../src/shared/items/Item.ts';
import type { PhaseView, SessionView } from '../../src/shared/protocol.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestServer } from '../support/TestServer.ts';

type BuildingView = Extract<PhaseView, { name: 'building' }>;

/** The Safe Zones reach from the left edge to x = 3, from x = 9 to the right edge, and up to y = 1. */
const MAP = drawnMap([
  '............',
  '............',
  '............',
  'S....#.....F',
  '############',
]);

let server: TestServer;
afterEach(() => server.stop());

interface Builder {
  player: FakePlayer;
  id: string;
  offer: readonly ItemType[];
}

/** Starts a Match and waits until everyone has their Offer. */
async function startBuilding(count: number, options: Partial<ServerOptions> = {}): Promise<Builder[]> {
  server = await TestServer.start({ map: MAP, ...options });
  const host = await server.connect();
  const { playerId, session } = await host.create('Player 1');
  const joined = [{ player: host, id: playerId }];
  for (let number = 2; number <= count; number++) {
    const player = await server.connect();
    joined.push({ player, id: (await player.join(session.code, `Player ${number}`)).playerId });
  }
  host.send({ type: 'start' });
  return Promise.all(joined.map(async (one) => ({ ...one, offer: (await one.player.next('offer')).items })));
}

const only = (...items: ItemType[]) => ({ offerFor: () => items });

async function building(player: FakePlayer): Promise<BuildingView> {
  const session = await player.session();
  expect(session.phase.name).toBe('building');
  return session.phase as BuildingView;
}

const isRun = ({ phase }: SessionView) => phase.name === 'run';

test('every Player gets a private Offer of three random Items', async () => {
  const [ana, ben] = await startBuilding(2);
  for (const { offer } of [ana!, ben!]) {
    expect(offer).toHaveLength(3);
    expect(new Set(offer).size).toBe(3);
  }
  for (const { player } of [ana!, ben!]) {
    await player.settled();
    // Nobody hears about any Offer but their own.
    expect(player.hasUnread('offer')).toBe(false);
  }
});

test('Offers differ between Players and Matches', async () => {
  const builders = await startBuilding(10);
  expect(new Set(builders.map(({ offer }) => offer.join())).size).toBeGreaterThan(1);
});

test('everyone sees a placed Item at once, with its owner', async () => {
  const [ana, ben] = await startBuilding(2, only('plank'));
  ana!.player.send({ type: 'place', item: 'plank', x: 4, y: 0, rotation: 1 });
  for (const { player } of [ana!, ben!]) {
    const { items, placed, round } = await building(player);
    expect(items).toEqual([
      { id: expect.any(String), type: 'plank', x: 4, y: 0, rotation: 1, ownerId: ana!.id },
    ]);
    expect(placed).toEqual([ana!.id]);
    expect(round).toBe(1);
  }
});

test('the first to claim a cell keeps it, and the other can try elsewhere', async () => {
  const [ana, ben] = await startBuilding(2, only('plank', 'block'));
  ana!.player.send({ type: 'place', item: 'plank', x: 4, y: 1, rotation: 0 });
  await building(ben!.player);

  // On its end, this plank would share one cell with the other.
  ben!.player.send({ type: 'place', item: 'plank', x: 6, y: 0, rotation: 1 });
  expect((await ben!.player.next('error')).code).toBe('cells-not-free');
  ben!.player.send({ type: 'place', item: 'plank', x: 7, y: 0, rotation: 1 });
  const { phase } = await ben!.player.session(isRun);
  expect(phase).toMatchObject({ items: [{ ownerId: ana!.id }, { ownerId: ben!.id, x: 7 }] });
});

test.each([
  ['next to the start', 2, 3],
  ['above the start', 0, 1],
  ['next to the finish', 9, 3],
  ['on terrain', 5, 3],
  ['left of the Map', -1, 0],
  ['above the Map', 5, -1],
  ['below the Map', 5, 5],
])('an Item cannot be placed %s', async (_, x, y) => {
  const [ana] = await startBuilding(1, only('block'));
  ana!.player.send({ type: 'place', item: 'block', x, y, rotation: 0 });
  expect((await ana!.player.next('error')).code).toBe('cells-not-free');
  // It isn't lost.
  ana!.player.send({ type: 'place', item: 'block', x: 5, y: 2, rotation: 0 });
  await ana!.player.session(isRun);
});

test('every cell of an Item has to be outside the Safe Zones, however it is turned', async () => {
  const [ana] = await startBuilding(1, only('plank'));
  ana!.player.send({ type: 'place', item: 'plank', x: 7, y: 1, rotation: 0 });
  expect((await ana!.player.next('error')).code).toBe('cells-not-free');
  ana!.player.send({ type: 'place', item: 'plank', x: 8, y: 1, rotation: 1 });
  await ana!.player.session(isRun);
});

describe('an Item that reaches one cell beyond both its sides', () => {
  const { category } = ITEMS.spikes;
  const reachAs = (category: ItemDefinition['category']) =>
    Object.assign(ITEMS.spikes, { category, reach: [{ x: -1, y: 0, width: 3, height: 1 }] });
  afterEach(() => {
    Object.assign(ITEMS.spikes, { category, reach: undefined });
  });

  test.each(['trap', 'platform'] as const)('cannot reach into a Safe Zone as a %s', async (kind) => {
    reachAs(kind);
    const [ana] = await startBuilding(1, only('spikes'));
    for (const x of [3, 8]) {
      ana!.player.send({ type: 'place', item: 'spikes', x, y: 2, rotation: 0 });
      expect((await ana!.player.next('error')).code).toBe('cells-not-free');
    }
    // Right beside the Safe Zone, once it reaches up and down instead.
    ana!.player.send({ type: 'place', item: 'spikes', x: 3, y: 2, rotation: 1 });
    await ana!.player.session(isRun);
  });

  test('can reach into a Safe Zone as a Helper', async () => {
    reachAs('helper');
    const [ana] = await startBuilding(1, only('spikes'));
    ana!.player.send({ type: 'place', item: 'spikes', x: 3, y: 2, rotation: 0 });
    await ana!.player.session(isRun);
  });
});

test('the track of a saw cannot enter a Safe Zone, whichever way it leads', async () => {
  const [ana] = await startBuilding(1, only('saw'));
  // To the right, to the left, and down. The saw itself is on a free cell each time.
  for (const [x, y, rotation] of [[6, 1, 0], [5, 1, 2], [10, 0, 1]] as const) {
    ana!.player.send({ type: 'place', item: 'saw', x, y, rotation });
    expect((await ana!.player.next('error')).code).toBe('cells-not-free');
  }
  // One cell further away, the track ends right beside the Safe Zone.
  ana!.player.send({ type: 'place', item: 'saw', x: 5, y: 1, rotation: 0 });
  await ana!.player.session(isRun);
});

test('Items that were not offered, or cannot be turned that way, are refused', async () => {
  const [ana] = await startBuilding(1, only('block', 'plank'));
  ana!.player.send({ type: 'place', item: 'spikes', x: 5, y: 2, rotation: 0 });
  expect((await ana!.player.next('error')).code).toBe('invalid-message');
  ana!.player.send({ type: 'place', item: 'plank', x: 4, y: 1, rotation: 2 });
  expect((await ana!.player.next('error')).code).toBe('invalid-message');
});

test('nobody can place a second Item', async () => {
  const [ana, ben] = await startBuilding(2, only('block'));
  for (const x of [4, 5, 6]) ana!.player.send({ type: 'place', item: 'block', x, y: 2, rotation: 0 });
  await ana!.player.settled();
  ben!.player.send({ type: 'place', item: 'block', x: 7, y: 2, rotation: 0 });
  const { phase } = await ben!.player.session(isRun);
  expect(phase).toMatchObject({ items: [{ x: 4 }, { x: 7 }] });
});

test('the phase lasts 20 seconds, and Items not placed by then are lost', async () => {
  const [ana, ben] = await startBuilding(2, only('block'));
  server.clock.advance(5000);
  ana!.player.send({ type: 'place', item: 'block', x: 5, y: 2, rotation: 0 });
  expect((await building(ben!.player)).msLeft).toBe(15_000);

  server.clock.advance(14_999);
  await ben!.player.settled();
  expect(ben!.player.hasUnread('session')).toBe(false);
  server.clock.advance(1);
  const { phase } = await ben!.player.session();
  expect(phase).toMatchObject({ name: 'run', round: 1, items: [{ ownerId: ana!.id }] });

  // Too late.
  ben!.player.send({ type: 'place', item: 'block', x: 6, y: 2, rotation: 0 });
  await ben!.player.settled();
  expect(ben!.player.hasUnread('session')).toBe(false);
});

test('the phase does not wait for a Player who leaves, and keeps what they placed', async () => {
  const [ana, ben, cai] = await startBuilding(3, only('block'));
  ana!.player.send({ type: 'place', item: 'block', x: 5, y: 2, rotation: 0 });
  await building(ben!.player);
  ana!.player.disconnect();
  await ben!.player.session(({ players }) => players[0]!.away === true);
  ben!.player.send({ type: 'place', item: 'block', x: 6, y: 2, rotation: 0 });
  await building(cai!.player);
  cai!.player.disconnect();
  const { phase } = await ben!.player.session(isRun);
  expect(phase).toMatchObject({ items: [{ x: 5 }, { x: 6 }] });
});
