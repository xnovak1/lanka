import { expect, onTestFinished, test } from 'vitest';
import { drawOffers, STEPPING_STONES } from '../../src/server/drawOffer.ts';
import { ITEM_TYPES, type ItemType } from '../../src/shared/items/catalogue.ts';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { BUILDING_SECONDS, SCORES_SECONDS } from '../../src/shared/simulation/tuning.ts';
import { seededRandom } from '../support/seededRandom.ts';
import { TestServer } from '../support/TestServer.ts';

const portal = (x: number): PlacedItem => ({ id: `${x}`, type: 'portal', x, y: 0, rotation: 0, ownerId: 'ana' });

test.each([
  [0, 2],
  [1, 1],
  [2, 0],
])('with %i portals on the Map, at most %i Players are offered one', (placed, most) => {
  const items = [portal(1), portal(2)].slice(0, placed);
  const random = seededRandom(1);
  const counts = Array.from({ length: 200 }, () => {
    const offers = drawOffers(10, { random, items, oneOf: ['bomb'] });
    for (const offer of offers) expect(new Set(offer).size).toBe(3);
    return offers.filter((offer) => offer.includes('portal')).length;
  });
  expect(Math.max(...counts)).toBe(most);
});

const canBuild = (offer: readonly ItemType[]) => offer.some((type) => STEPPING_STONES.includes(type));

test('an Offer that has to contain one of several Items does, and is still random', () => {
  const offers = drawOffers(500, { random: seededRandom(1), items: [], oneOf: STEPPING_STONES });
  for (const offer of offers) {
    expect(canBuild(offer)).toBe(true);
    expect(new Set(offer).size).toBe(3);
  }
  expect(new Set(offers.flat())).toEqual(new Set(ITEM_TYPES));
});

test('where nobody gets across without building, everyone can build until somebody finishes', async () => {
  // The way to the right is a walk, and the pit is to the left.
  const map = drawnMap(['..........', '...SSS...F', '..########'], { needsPlatforms: true });
  const server = await TestServer.start({ map });
  onTestFinished(() => server.stop());
  const { players } = await server.gather(10);
  const canAllBuild = async () => {
    const offers = await Promise.all(players.map((player) => player.next('offer')));
    return offers.every(({ items }) => canBuild(items));
  };
  const run = async (held: Button) => {
    server.clock.advance(BUILDING_SECONDS * 1000);
    await players[0]!.session(({ phase }) => phase.name === 'run');
    for (const player of players) {
      player.send({ type: 'input', step: 1, held: [held] });
      await player.settled();
    }
    server.clock.advance(10_000);
    await players[0]!.session(({ phase }) => phase.name === 'scores');
    server.clock.advance(SCORES_SECONDS * 1000);
  };

  players[0]!.send({ type: 'start' });
  expect(await canAllBuild()).toBe(true);
  for (let round = 1; round <= 3; round++) {
    await run('left');
    expect(await canAllBuild()).toBe(true);
  }
  await run('right');
  expect(await canAllBuild()).toBe(false);
});

test('on a Map that can be crossed without building, chance alone decides about the first Offers', async () => {
  const server = await TestServer.start();
  onTestFinished(() => server.stop());
  const { players } = await server.gather(10);
  players[0]!.send({ type: 'start' });
  const offers = await Promise.all(players.map((player) => player.next('offer')));
  expect(offers.every(({ items }) => canBuild(items))).toBe(false);
});
