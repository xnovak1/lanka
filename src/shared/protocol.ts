/** The WebSocket protocol: JSON messages, one per frame, tagged by `type`. */

import type { ItemType } from './items/catalogue.ts';
import type { PlacedItem, Rotation } from './items/Item.ts';
import type { MapId } from './maps/catalogue.ts';
import type { Button } from './simulation/buttons.ts';
import type { RunState } from './simulation/run.ts';

export const WEBSOCKET_PATH = '/ws';
export const MAX_PLAYERS = 10;
export const MAX_NAME_LENGTH = 16;

/** Letters that are hard to confuse when read aloud or written down (no I, L, O, Q or U). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPRSTVWXYZ';
export const CODE_LENGTH = 4;

/** How many Rounds a Match can have. */
export const ROUND_COUNTS = [5, 10, 15, 20] as const;
export type RoundCount = (typeof ROUND_COUNTS)[number];
export const DEFAULT_ROUNDS: RoundCount = 20;

/** What the Host can choose: a Map, or to leave it to chance when the Match starts. */
export type MapChoice = MapId | 'random';
export const DEFAULT_MAP: MapChoice = 'meadow';

/** What can be behind a Map under the open sky. Every Match has one of them, and it changes nothing about how the Match plays. */
export const SCENERIES = ['day', 'dusk', 'night'] as const;
export type Scenery = (typeof SCENERIES)[number];

export type PlayerId = string;

/** Sent by the browser. Every type needs a parser in `src/server/parseClientMessage.ts`. */
export type ClientMessage =
  /** A Session is private unless this asks for a public one. */
  | { type: 'create'; name: string; isPublic?: true }
  | { type: 'join'; code: string; name: string }
  /**
   * Returns to the place that belongs to this token. If the Player is still connected elsewhere, for example
   * in another tab, this connection takes over and the other one gets `replaced`.
   */
  | { type: 'rejoin'; code: string; token: string }
  /** Only from the Host, in the Lobby. */
  | { type: 'choose-rounds'; rounds: RoundCount }
  | { type: 'choose-map'; map: MapChoice }
  /** Whether anybody can find the Session in the list and join it. */
  | { type: 'choose-access'; isPublic: boolean }
  | { type: 'start' }
  /** Only from the Host, at any time. The Player loses their place, but may join again. */
  | { type: 'remove'; playerId: PlayerId }
  /** Gives up the place in the Session at once, unlike a lost connection. */
  | { type: 'leave' }
  /** Asks for the public Sessions, now and whenever they change, until this connection enters a Session. */
  | { type: 'list' }
  /** Places an Item from the Player's Offer. `x` and `y` are its top left cell, however it is turned. */
  | { type: 'place'; item: ItemType; x: number; y: number; rotation: Rotation }
  /** Where the Player holds an Item from their Offer now, or nothing if they don't hold one over the Map any more. */
  | { type: 'aim'; aim?: Aim }
  /**
   * From this step of the Run on, the Player holds exactly these buttons, until a later input says
   * otherwise. Browsers send one per step, slightly before the server gets there.
   */
  | { type: 'input'; step: number; held: Button[] }
  /** Asks for a `pong`, to measure how long messages take. Allowed at any time. */
  | { type: 'ping' };

/** The ways into a Session. */
export type EntryMessage = Extract<ClientMessage, { type: 'create' | 'join' | 'rejoin' }>;

/** Sent by the server. */
export type ServerMessage =
  /**
   * Answers a successful `create`, `join` or `rejoin`. The token is a secret between the server and this
   * browser: whoever has it can take over the Player.
   */
  | { type: 'joined'; playerId: PlayerId; token: string; session: SessionView }
  /** The Session changed: a Player joined, left or returned, or the phase changed. */
  | { type: 'session'; session: SessionView }
  /** What this Player can choose from in the Building Phase. Nobody else gets to see it. */
  | { type: 'offer'; items: readonly ItemType[] }
  /** A Player's Aim changed while building. Without one, they hold nothing over the Map any more. */
  | { type: 'aim'; playerId: PlayerId; aim?: Aim }
  /**
   * The Run as the server has simulated it so far, many times a second. `newestInput` is the highest
   * step for which this Player's input has arrived, so that their browser can send neither too late
   * nor needlessly early.
   */
  | {
      type: 'run';
      state: RunState;
      newestInput: number;
      /** Only for an idle Player who is about to die for it: in how many seconds, rounded up. */
      idleSecondsLeft?: number;
    }
  /** Answers `list`: every public Session that has a free place, those without a Match first. */
  | { type: 'public-sessions'; sessions: readonly PublicSessionView[] }
  | { type: 'error'; code: ErrorCode }
  /** Another connection has taken over this Player. The server closes this one. */
  | { type: 'replaced' }
  /** The Host has removed this Player. The server closes the connection. */
  | { type: 'removed' }
  /** Sent every few seconds, so that a browser can tell a quiet connection from a broken one. */
  | { type: 'alive' }
  /** Answers a `ping` at once. */
  | { type: 'pong' }
  /** The server is about to stop, which ends every Session. */
  | { type: 'closing' };

export type ErrorCode =
  | 'invalid-message'
  | 'name-missing'
  | 'name-too-long'
  | 'name-taken'
  | 'session-not-found'
  | 'session-full'
  /** The Session exists, but nobody in it has this token. */
  | 'token-unknown'
  | 'not-host'
  /** The Item stays with the Player, who can try again. */
  | 'cells-not-free';

/** What anybody may know about a public Session before joining it. */
export interface PublicSessionView {
  code: string;
  hostName: string;
  /** How many places are taken. */
  players: number;
  map: MapChoice;
  /** Missing while no Round is being played. */
  playing?: Pick<RoundView, 'round' | 'rounds'>;
}

export interface SessionView {
  code: string;
  isPublic: boolean;
  hostId: PlayerId;
  players: PlayerView[];
  phase: PhaseView;
}

export interface PlayerView {
  id: PlayerId;
  name: string;
  /** CSS hex colour, unique within the Session. */
  color: string;
  /** Disconnected, with their place kept until the Match ends. */
  away?: true;
}

/** An Item that a Player holds over the Map but hasn't placed yet, which may be where it can't go. */
export type Aim = Pick<PlacedItem, 'type' | 'x' | 'y' | 'rotation'>;

/** What everyone may know about the current phase of a Session, tagged by `name`. */
export type PhaseView =
  | { name: 'lobby'; rounds: RoundCount; map: MapChoice }
  /**
   * `msLeft` counts from when the message was sent, and `placed` lists who has placed their Item. Changes
   * to `aims` come as `aim` messages in between.
   */
  | ({ name: 'building'; msLeft: number; placed: PlayerId[]; aims: Readonly<Record<PlayerId, Aim>> } & RoundView)
  /** Sudden Death comes after the last Round, and has its number. */
  | ({ name: 'run'; suddenDeath?: true } & RoundView)
  | ({ name: 'scores'; scores: RoundScore[] } & RoundView)
  /** The end of a Match, and whether Sudden Death was played. Everyone with rank 1 has won. */
  | { name: 'final'; standings: Standing[]; suddenDeath?: true; map: MapId; scenery: Scenery };

/** What every phase of a Round has in common. */
export interface RoundView {
  /** Counts from 1 to `rounds`. */
  round: number;
  rounds: number;
  /** Everything placed in this Match that is still on the Map, oldest first. */
  items: readonly PlacedItem[];
  /** These are the same for the whole Match. */
  map: MapId;
  scenery: Scenery;
}

/** Where a Player stands in the Match. Lists of these are sorted, best first. */
export interface Standing {
  /** As they were then, because they may have left since. */
  player: PlayerView;
  points: number;
  /** Counts from 1. Players with equally many points share the better rank, unless Sudden Death parted them. */
  rank: number;
}

/** A Standing after a Round, with what that Round added to it. */
export interface RoundScore extends Standing {
  gained: number;
  /** How many other Players died to this Player's Traps, or to Combos that this Player owns a part of. */
  kills: number;
  /** Counts from 1. Missing if the Player didn't finish the Run. */
  place?: number;
}
