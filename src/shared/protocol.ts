/** The WebSocket protocol: JSON messages, one per frame, tagged by `type`. */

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
  | { type: 'start' };

/** Sent by the server. */
export type ServerMessage =
  /** Answers a successful `create` or `join`. */
  | { type: 'joined'; playerId: PlayerId; session: SessionView }
  /** The Session changed: a Player joined or left, or the phase changed. */
  | { type: 'session'; session: SessionView }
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
