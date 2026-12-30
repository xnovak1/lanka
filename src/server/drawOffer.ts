import { definitionOf, ITEM_TYPES, type ItemType } from '../shared/items/catalogue.ts';
import type { PlacedItem } from '../shared/items/Item.ts';

const OFFER_SIZE = 3;

/**
 * Three random Items out of these types, one of them a Bomb if asked for. They are all different if there are
 * enough types.
 */
export function drawOffer(random: () => number, withBomb = false, types: readonly ItemType[] = ITEM_TYPES): ItemType[] {
  const offer: ItemType[] = [];
  let left: ItemType[] = [];
  while (offer.length < OFFER_SIZE) {
    if (left.length === 0) left = [...types];
    offer.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  if (withBomb && !offer.includes('bomb')) offer[Math.floor(random() * OFFER_SIZE)] = 'bomb';
  return offer;
}

/**
 * One Offer after another. An Item with a `maxOnMap` is in no more of them than there is room for, so that
 * everyone can place whatever they pick.
 */
export function drawOffers(count: number, random: () => number, withBomb: boolean, items: readonly PlacedItem[]): ItemType[][] {
  const offers: ItemType[][] = [];
  const isLeft = (type: ItemType) => {
    const { maxOnMap = Infinity } = definitionOf({ type });
    const placed = items.filter((item) => item.type === type).length;
    return placed + offers.filter((offer) => offer.includes(type)).length < maxOnMap;
  };
  while (offers.length < count) offers.push(drawOffer(random, withBomb, ITEM_TYPES.filter(isLeft)));
  return offers;
}
