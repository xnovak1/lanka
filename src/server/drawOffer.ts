import { ITEM_TYPES, type ItemType } from '../shared/items/catalogue.ts';

const OFFER_SIZE = 3;

/** Three random Items. They are all different if there are enough types. */
export function drawOffer(random: () => number): ItemType[] {
  const offer: ItemType[] = [];
  let left: ItemType[] = [];
  while (offer.length < OFFER_SIZE) {
    if (left.length === 0) left = [...ITEM_TYPES];
    offer.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return offer;
}
