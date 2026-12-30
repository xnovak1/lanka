import type { PlayerId } from '../protocol.ts';
import type { Box } from '../simulation/collision.ts';
import type { Body } from '../simulation/movement.ts';
import type { ItemType } from './catalogue.ts';

/** Quarter turns clockwise. */
export type Rotation = 0 | 1 | 2 | 3;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** By its top left corner. */
export interface Cell {
  readonly x: number;
  readonly y: number;
}

/** An Item on the Map. */
export interface PlacedItem {
  /** Unique within a Match. */
  readonly id: string;
  readonly type: ItemType;
  /** The top left cell of the space it takes up, however it is turned. */
  readonly x: number;
  readonly y: number;
  readonly rotation: Rotation;
  /** Where the portal is that this one leads to. Missing while it waits for another. See `linkPortals`. */
  readonly exit?: Cell;
  readonly ownerId: PlayerId;
}

/** One step of a Run, as one Item sees it. */
export interface Moment<State = unknown> {
  /** Counts from the start of the Run, so that motion computed from it starts again with every Run. */
  readonly step: number;
  /** What the Item remembers. See `startState`. */
  readonly state: State;
}

/** What a Trap fires, again and again. Sizes are in cells. */
export interface ProjectileType {
  /** The first one comes after this time too. */
  readonly everySeconds: number;
  readonly speed: number;
  readonly length: number;
  readonly width: number;
}

/**
 * Everything there is to know about one type of Item, apart from what it looks like.
 *
 * All boxes are in cells from the top left corner of the unturned Item, and are turned with it. The
 * browser repeats every step the server takes, so all functions may depend only on their arguments.
 */
export interface ItemDefinition<State = unknown> {
  readonly name: string;
  /** A few words for the Offer. */
  readonly description: string;
  readonly category: 'trap' | 'helper' | 'platform' | 'bomb';
  /** The cells it takes up, unturned. Something firm leaves those free that its `solids` don't touch. */
  readonly size: Size;
  /** In how many directions it can be turned. A half turn of something with 2 looks the same again. */
  readonly rotations: 1 | 2 | 4;

  /**
   * Space beyond its own cells that it can affect. The preview shows it. That of a Trap or a Platform
   * has to stay out of the Safe Zones, so it must cover everywhere its `danger` or `solids` can be.
   */
  readonly reach?: readonly Box[];
  /** What Players can stand on and bump into. */
  solids?(moment: Moment<State>): readonly Box[];
  /** Whether its `solids` never move or vanish. Only then can ice lie on them, and a Path end at them. */
  readonly isFirm?: true;
  /** Whether it reflects Projectiles. It has to be one cell large, see `reflect`. */
  readonly isMirror?: true;
  /** Whether it takes up no cells, but lies on something firm. See `coatingPieces`. */
  readonly isCoating?: true;
  /** How many there can be on the Map at once. Nobody is offered another one then. */
  readonly maxOnMap?: number;
  /** What flies out of the side it faces. It kills until something solid stops it, see `projectiles.ts`. */
  readonly fires?: ProjectileType;
  /** Touching this kills. */
  danger?(moment: Moment<State>): readonly Box[];
  /** Changes how a running Player moves, just before they move. Returns the same body if it doesn't. */
  affect?(body: Body, item: PlacedItem, moment: Moment<State>): Body;

  /** What the Item remembers when a Run starts. It is sent as JSON. Leave it out if there is nothing. */
  readonly startState?: State;
  /**
   * What it remembers after a step, given everyone still running and where they are now. In a browser
   * that is only its own Player, until the server's state arrives.
   */
  nextState?(bodies: readonly Body[], item: PlacedItem, moment: Moment<State>): State;
}
