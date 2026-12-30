import { expect, test } from 'vitest';
import { drawOffers } from '../../src/server/drawOffer.ts';
import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { seededRandom } from '../support/seededRandom.ts';

const portal = (x: number): PlacedItem => ({ id: `${x}`, type: 'portal', x, y: 0, rotation: 0, ownerId: 'ana' });

test.each([
  [0, 2],
  [1, 1],
  [2, 0],
])('with %i portals on the Map, at most %i Players are offered one', (placed, most) => {
  const items = [portal(1), portal(2)].slice(0, placed);
  const random = seededRandom(1);
  const counts = Array.from({ length: 200 }, () => {
    const offers = drawOffers(10, random, true, items);
    for (const offer of offers) expect(new Set(offer).size).toBe(3);
    return offers.filter((offer) => offer.includes('portal')).length;
  });
  expect(Math.max(...counts)).toBe(most);
});
