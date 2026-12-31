import { definitionOf, ITEM_TYPES, type ItemType } from '../shared/items/catalogue.ts';
import type { PlacedItem } from '../shared/items/Item.ts';

const OFFER_SIZE = 3;

/** The Platforms that help to get across a pit. A mirror is one too, but nobody would expect to build a way with it. */
export const STEPPING_STONES = ITEM_TYPES.filter((type) => {
  const { category, isMirror } = definitionOf({ type });
  return category === 'platform' && !isMirror;
});

/**
 * Three random Items out of these types, at least one of them out of `oneOf` if that is given. They are all
 * different if there are enough types.
 */
function drawOffer(random: () => number, types: readonly ItemType[], oneOf?: readonly ItemType[]): ItemType[] {
  const draw = (from: readonly ItemType[]) => Math.floor(random() * from.length);
  const offer: ItemType[] = [];
  let left: ItemType[] = [];
  while (offer.length < OFFER_SIZE) {
    if (left.length === 0) left = [...types];
    offer.push(...left.splice(draw(left), 1));
  }
  if (oneOf && !offer.some((type) => oneOf.includes(type))) offer[draw(offer)] = oneOf[draw(oneOf)]!;
  return offer;
}

export interface OfferOptions {
  random: () => number;
  /** What is on the Map already. */
  items: readonly PlacedItem[];
  /** Every Offer has to contain at least one of these. */
  oneOf?: readonly ItemType[] | undefined;
}

/**
 * One Offer after another. An Item with a `maxOnMap` is in no more of them than there is room for, so that
 * everyone can place whatever they pick.
 */
export function drawOffers(count: number, { random, items, oneOf }: OfferOptions): ItemType[][] {
  const offers: ItemType[][] = [];
  const isLeft = (type: ItemType) => {
    const { maxOnMap = Infinity } = definitionOf({ type });
    const placed = items.filter((item) => item.type === type).length;
    return placed + offers.filter((offer) => offer.includes(type)).length < maxOnMap;
  };
  while (offers.length < count) offers.push(drawOffer(random, ITEM_TYPES.filter(isLeft), oneOf));
  return offers;
}
