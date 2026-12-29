import { MAX_NAME_LENGTH, MAX_PLAYERS, type ErrorCode } from '../shared/protocol.ts';

/** What a Player reads for each error the server can send. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  'invalid-message': 'Something went wrong. Reload the page and try again.',
  'name-missing': 'Type your name first.',
  'name-too-long': `That name is too long. Use up to ${MAX_NAME_LENGTH} letters.`,
  'name-taken': 'Someone in this Session already has that name. Choose another one.',
  'session-not-found': 'There is no Session with that code. Check it and try again.',
  'session-full': `That Session is full. It already has ${MAX_PLAYERS} Players.`,
  'not-host': 'Only the Host can do that.',
  'cells-not-free': 'That space is not free. Try somewhere else.',
};

export const CONNECTION_FAILED = 'Could not reach the server. Try again in a moment.';
export const CONNECTION_LOST = 'You lost the connection to the Session. You can join again with its code.';
export const SERVER_CLOSING = 'The server is restarting, so your Session has ended. Create a new one in a minute.';
