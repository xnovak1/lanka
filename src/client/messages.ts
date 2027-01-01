import { MAX_NAME_LENGTH, MAX_PLAYERS, type ErrorCode } from '../shared/protocol.ts';

/** What a Player reads for each error the server can send. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  'invalid-message': 'Something went wrong. Reload the page and try again.',
  'name-missing': 'Type your name first.',
  'name-too-long': `That name is too long. Use up to ${MAX_NAME_LENGTH} letters.`,
  'name-taken': 'Someone in this Session already has that name. Choose another one.',
  'session-not-found': 'There is no Session with that code. Check it and try again.',
  'session-full': `That Session is full. It already has ${MAX_PLAYERS} Players.`,
  'token-unknown': 'Your place in that Session is gone. Join again with your name.',
  'not-host': 'Only the Host can do that.',
  'cells-not-free': 'That space is not free. Try somewhere else.',
};

export const CONNECTION_FAILED = 'Could not reach the server. Try again in a moment.';
export const RECONNECTING = 'You lost the connection. Reconnecting…';
export const RETURNING = 'Returning to your Session…';
export const SESSION_GONE =
  'Your Session no longer exists. The server may have restarted, or everyone was gone for too long. Create a new one.';
export const REMOVED = 'The Host removed you from the Session.';
/** In place of `session-not-found`, for whoever chose a Session from the list. */
export const PUBLIC_SESSION_GONE = 'That Session has just ended. Choose another one.';
export const REPLACED = 'You opened this Session in another tab or window, so it goes on there.';
export const SERVER_CLOSING = 'The server is restarting, so your Session has ended. Create a new one in a minute.';
