import type { Rotation } from './Item.ts';

/** One cell in a direction. */
export interface Direction {
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

const DIRECTIONS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
] as const satisfies Record<Rotation, Direction>;

/** Where an Item points on the Map, if it points up while unturned. */
export function facing({ rotation }: { readonly rotation: Rotation }): Direction {
  return DIRECTIONS[rotation];
}
