import { ITEMS, type ItemType } from '../shared/items/catalogue.ts';
import type { Rotation } from '../shared/items/Item.ts';
import { MAPS, type MapId } from '../shared/maps/catalogue.ts';
import { ROUND_COUNTS, type Aim, type ClientMessage } from '../shared/protocol.ts';
import { BUTTONS, type Button } from '../shared/simulation/buttons.ts';

type Fields = Record<string, unknown>;
type Parsers = {
  [T in ClientMessage['type']]: (fields: Fields) => Extract<ClientMessage, { type: T }> | undefined;
};

/** One parser per message type. Each checks every field and copies only the known ones. */
const parsers: Parsers = {
  create: ({ name, isPublic }) => {
    if (typeof name !== 'string' || (isPublic !== undefined && isPublic !== true)) return undefined;
    return { type: 'create', name, ...(isPublic && { isPublic }) };
  },
  join: ({ code, name }) =>
    typeof code === 'string' && typeof name === 'string' ? { type: 'join', code, name } : undefined,
  rejoin: ({ code, token }) =>
    typeof code === 'string' && typeof token === 'string' ? { type: 'rejoin', code, token } : undefined,
  'choose-rounds': (fields) => {
    const rounds = ROUND_COUNTS.find((count) => count === fields.rounds);
    return rounds && { type: 'choose-rounds', rounds };
  },
  'choose-map': ({ map }) => (map === 'random' || isMapId(map) ? { type: 'choose-map', map } : undefined),
  'choose-access': ({ isPublic }) =>
    typeof isPublic === 'boolean' ? { type: 'choose-access', isPublic } : undefined,
  start: () => ({ type: 'start' }),
  remove: ({ playerId }) => (typeof playerId === 'string' ? { type: 'remove', playerId } : undefined),
  leave: () => ({ type: 'leave' }),
  list: () => ({ type: 'list' }),
  place: ({ item, x, y, rotation }) => {
    const aim = parseAim({ type: item, x, y, rotation });
    return aim && { type: 'place', item: aim.type, x: aim.x, y: aim.y, rotation: aim.rotation };
  },
  aim: ({ aim: value }) => {
    if (value === undefined) return { type: 'aim' };
    const aim = typeof value === 'object' && value !== null ? parseAim(value as Fields) : undefined;
    return aim && { type: 'aim', aim };
  },
  input: ({ step, held }) =>
    Number.isSafeInteger(step) && (step as number) > 0 && isButtons(held)
      ? { type: 'input', step: step as number, held }
      : undefined,
  ping: () => ({ type: 'ping' }),
};

function parseAim({ type, x, y, rotation }: Fields): Aim | undefined {
  return isItemType(type) && Number.isSafeInteger(x) && Number.isSafeInteger(y) && isRotation(rotation)
    ? { type, x: x as number, y: y as number, rotation }
    : undefined;
}

function isItemType(value: unknown): value is ItemType {
  return typeof value === 'string' && Object.hasOwn(ITEMS, value);
}

function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && Object.hasOwn(MAPS, value);
}

function isRotation(value: unknown): value is Rotation {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function isButtons(value: unknown): value is Button[] {
  return (
    Array.isArray(value) &&
    value.length <= BUTTONS.length &&
    value.every((button) => (BUTTONS as readonly unknown[]).includes(button))
  );
}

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
