/** The WebSocket protocol: JSON messages, one per frame, tagged by `type`. */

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

export type PlayerId = string;

/** Sent by the browser. Every type needs a parser in `src/server/parseClientMessage.ts`. */
export type ClientMessage =
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
  /** Only from the Host, in the Lobby. */
  | { type: 'choose-rounds'; rounds: RoundCount }
  | { type: 'start' }
  /**
   * From this step of the Run on, the Player holds exactly these buttons, until a later input says
   * otherwise. Browsers send one per step, slightly before the server gets there.
   */
  | { type: 'input'; step: number; held: Button[] };

/** Sent by the server. */
export type ServerMessage =
  /** Answers a successful `create` or `join`. */
  | { type: 'joined'; playerId: PlayerId; session: SessionView }
  /** The Session changed: a Player joined or left, or the phase changed. */
  | { type: 'session'; session: SessionView }
  /**
   * The Run as the server has simulated it so far, many times a second. `newestInput` is the highest
   * step for which this Player's input has arrived, so that their browser can send neither too late
   * nor needlessly early.
   */
  | { type: 'run'; state: RunState; newestInput: number }
  | { type: 'error'; code: ErrorCode }
  /** The server is about to stop, which ends every Session. */
  | { type: 'closing' };

export type ErrorCode =
  | 'invalid-message'
  | 'name-missing'
  | 'name-too-long'
  | 'name-taken'
  | 'session-not-found'
  | 'session-full'
  | 'not-host';

export interface SessionView {
  code: string;
  hostId: PlayerId;
  players: PlayerView[];
  phase: PhaseView;
}

export interface PlayerView {
  id: PlayerId;
  name: string;
  /** CSS hex colour, unique within the Session. */
  color: string;
}

/** What everyone may know about the current phase of a Session, tagged by `name`. */
export type PhaseView =
  | { name: 'lobby'; rounds: RoundCount }
  /** `round` counts from 1 to `rounds`. Sudden Death comes after the last Round. */
  | { name: 'run'; round: number; rounds: number; suddenDeath?: true }
  | { name: 'scores'; round: number; rounds: number; scores: RoundScore[] }
  /** The end of a Match, and whether Sudden Death was played. Everyone with rank 1 has won. */
  | { name: 'final'; standings: Standing[]; suddenDeath?: true };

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
  /** Counts from 1. Missing if the Player didn't finish the Run. */
  place?: number;
}
