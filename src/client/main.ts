import type { ClientMessage, EntryMessage, ErrorCode, PhaseView, PlayerId, ServerMessage, SessionView } from '../shared/protocol.ts';
import { cleanName, isSameName } from '../shared/playerName.ts';
import { cleanCode } from '../shared/sessionCode.ts';
import { paintBackdrop } from './backdrop.ts';
import {
  CONNECTION_FAILED,
  ERROR_MESSAGES,
  PUBLIC_SESSION_GONE,
  RECONNECTING,
  REMOVED,
  REPLACED,
  RETURNING,
  SERVER_CLOSING,
  SESSION_GONE,
} from './messages.ts';
import { forgetPlace, savedPlace, savePlace, type Place } from './savedPlace.ts';
import type { EntryScreen } from './screens/EntryScreen.ts';
import { homeScreen } from './screens/homeScreen.ts';
import { lobbyScreen } from './screens/lobbyScreen.ts';
import { matchScreen } from './screens/matchScreen.ts';
import { muteButton } from './screens/muteButton.ts';
import { publicSessionsScreen } from './screens/publicSessionsScreen.ts';
import { reconnecting } from './screens/reconnecting.ts';
import type { Screen, ScreenFactory } from './screens/Screen.ts';
import { ServerConnection } from './ServerConnection.ts';
import { linkedCode, sessionLink } from './sessionLink.ts';

/** Which screen shows each phase. Phases that share a screen keep it as the Session moves on. */
const screenFor: Record<PhaseView['name'], ScreenFactory> = {
  lobby: lobbyScreen,
  building: matchScreen,
  run: matchScreen,
  scores: matchScreen,
  final: matchScreen,
};

/** How long to wait before each attempt to reconnect. The last one repeats. */
const RETRY_MS = [500, 1000, 2000, 4000];
/** How long to wait before asking again for the public Sessions, after losing the connection. */
const RETRY_LIST_MS = 2000;

const app = document.querySelector<HTMLElement>('#app')!;
let connection: ServerConnection | undefined;
/** Shown while the Player is in no Session, and not on the way back to one. */
let entry: EntryScreen | undefined;
let current: { factory: ScreenFactory; screen: Screen } | undefined;
let playerId: PlayerId = '';
/** The way back to the Session this page is in, or is trying to return to. */
let place: Place | undefined;
/** Set while there is no connection to the Session, or no answer from it yet. */
let returning: { overlay: HTMLElement; attempts: number; timer?: ReturnType<typeof setTimeout> } | undefined;

function showHome(message = '', name = ''): void {
  stopReturning();
  closeScreen();
  connection?.close();
  connection = undefined;
  entry = homeScreen({ name, code: linkedCode(), message, enter, savedPlace, returnTo, findPublic });
  app.replaceChildren(entry.root);
}

/** Shows the public Sessions. The server keeps the list up to date for as long as the connection lasts. */
function findPublic(name: string): void {
  entry = publicSessionsScreen({ name, enter, goBack: (name) => showHome('', name) });
  app.replaceChildren(entry.root);
  connect().send({ type: 'list' });
}

function closeScreen(): void {
  current?.screen.destroy?.();
  current = undefined;
}

/** For a Session that is gone for good: neither the link nor the token leads anywhere any more. */
function leaveForGood(message: string): void {
  if (place) forgetPlace(place);
  history.replaceState(null, '', location.pathname);
  showHome(message, place?.name);
}

/** Gives up the place, so that somebody else can have it. */
function leave(): void {
  connection?.send({ type: 'leave' });
  leaveForGood('');
}

/** Whoever types the name and code of a place that this browser has gets it back. */
function enter(message: EntryMessage): void {
  const saved = savedPlace();
  const isReturn =
    message.type === 'join' &&
    saved !== undefined &&
    cleanCode(message.code) === saved.code &&
    isSameName(cleanName(message.name), saved.name);
  if (isReturn) return returnTo(saved);
  place = undefined;
  connect().send(message);
}

function returnTo(saved: Place): void {
  place = saved;
  connect().send({ type: 'rejoin', code: saved.code, token: saved.token });
}

function showSession(session: SessionView): void {
  const factory = screenFor[session.phase.name];
  if (current?.factory === factory) {
    current.screen.update(session);
    return;
  }
  closeScreen();
  entry = undefined;
  // The screen may outlive the connection. What the Player does meanwhile is lost.
  const send = (message: ClientMessage) => connection?.send(message);
  const roundTrip = () => connection?.roundTrip;
  const screen = factory({ playerId, session, send, leave, roundTrip });
  current = { factory, screen };
  app.replaceChildren(screen.root);
}

function connect(): ServerConnection {
  return (connection ??= new ServerConnection({ message: receive, closed: connectionClosed }));
}

function receive(message: ServerMessage): void {
  switch (message.type) {
    case 'joined':
      entered(message);
      break;
    case 'session':
      showSession(message.session);
      break;
    case 'error':
      refused(message.code);
      break;
    case 'public-sessions':
      entry?.list?.(message.sessions);
      break;
    case 'closing':
      // The list has no Session to lose, and comes back with the server.
      if (!entry?.list) leaveForGood(SERVER_CLOSING);
      break;
    case 'removed':
      leaveForGood(REMOVED);
      break;
    case 'replaced':
      showHome(REPLACED);
      break;
    default:
      current?.screen.message?.(message);
  }
}

function entered({ session, token, playerId: id }: Extract<ServerMessage, { type: 'joined' }>): void {
  playerId = id;
  place = { code: session.code, token, name: session.players.find((player) => player.id === id)!.name };
  savePlace(place);
  // Reloading the page then leads back to the same Session.
  history.replaceState(null, '', sessionLink(session.code));
  stopReturning();
  // Much may have happened while the connection was lost, so nothing on the old screen can be trusted.
  closeScreen();
  showSession(session);
}

function refused(code: ErrorCode): void {
  if (!entry && !returning) current?.screen.message?.({ type: 'error', code });
  else if (entry?.list && code === 'session-not-found') entry.fail(PUBLIC_SESSION_GONE);
  // Without a place, the Player typed a wrong code.
  else if (place && code === 'session-not-found') leaveForGood(SESSION_GONE);
  else {
    if (place && code === 'token-unknown') forgetPlace(place);
    if (entry) entry.fail(ERROR_MESSAGES[code]);
    else showHome(ERROR_MESSAGES[code]);
  }
}

function connectionClosed(): void {
  connection = undefined;
  if (entry) {
    const shown = entry;
    shown.fail(CONNECTION_FAILED);
    if (shown.list) setTimeout(() => entry === shown && connect().send({ type: 'list' }), RETRY_LIST_MS);
    return;
  }
  if (!returning) startReturning(RECONNECTING);
  const { attempts } = returning!;
  const wait = navigator.onLine ? RETRY_MS[attempts] : undefined;
  returning!.timer = setTimeout(tryToReturn, wait ?? RETRY_MS.at(-1));
}

function startReturning(message: string): void {
  returning = { overlay: reconnecting(message, () => showHome()), attempts: 0 };
  document.body.append(returning.overlay);
}

function tryToReturn(): void {
  if (!returning || !place || connection) return;
  clearTimeout(returning.timer);
  returning.attempts++;
  returnTo(place);
}

function stopReturning(): void {
  clearTimeout(returning?.timer);
  returning?.overlay.remove();
  returning = undefined;
}

window.addEventListener('online', tryToReturn);

paintBackdrop();
document.body.append(muteButton());
place = savedPlace();
if (place && place.code === cleanCode(linkedCode())) {
  startReturning(RETURNING);
  tryToReturn();
} else {
  showHome();
}
