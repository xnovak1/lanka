import type { ClientMessage } from '../shared/protocol.ts';

type Fields = Record<string, unknown>;
type Parsers = {
  [T in ClientMessage['type']]: (fields: Fields) => Extract<ClientMessage, { type: T }> | undefined;
};

/** One parser per message type. Each checks every field and copies only the known ones. */
const parsers: Parsers = {
  create: ({ name }) => (typeof name === 'string' ? { type: 'create', name } : undefined),
  join: ({ code, name }) =>
    typeof code === 'string' && typeof name === 'string' ? { type: 'join', code, name } : undefined,
  start: () => ({ type: 'start' }),
};

/** Turns untrusted text into a message, or `undefined` if it isn't exactly right. */
export function parseClientMessage(text: string): ClientMessage | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const fields = value as Fields;
  if (typeof fields.type !== 'string' || !Object.hasOwn(parsers, fields.type)) return undefined;
  return parsers[fields.type as ClientMessage['type']](fields);
}
