/** The WebSocket protocol: JSON messages, one per frame, tagged by `type`. */

import type { Button } from './simulation/buttons.ts';
import type { RunState } from './simulation/run.ts';

export const WEBSOCKET_PATH = '/ws';
export const MAX_PLAYERS = 10;
export const MAX_NAME_LENGTH = 16;

/** Letters that are hard to confuse when read aloud or written down (no I, L, O, Q or U). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPRSTVWXYZ';
export const CODE_LENGTH = 4;

export type PlayerId = string;

/** Sent by the browser. Every type needs a parser in `src/server/parseClientMessage.ts`. */
export type ClientMessage =
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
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
  | { name: 'lobby' }
  | { name: 'run' };
