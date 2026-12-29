import type { ClientMessage, PhaseView, PlayerId, ServerMessage, SessionView } from '../shared/protocol.ts';
import { CONNECTION_FAILED, CONNECTION_LOST, ERROR_MESSAGES, SERVER_CLOSING } from './messages.ts';
import { gameScreen } from './screens/gameScreen.ts';
import { homeScreen, type HomeScreen } from './screens/homeScreen.ts';
import { lobbyScreen } from './screens/lobbyScreen.ts';
import type { Screen, ScreenFactory } from './screens/Screen.ts';
import { ServerConnection } from './ServerConnection.ts';
import { linkedCode, sessionLink } from './sessionLink.ts';

/** Which screen shows each phase. Phases that share a screen keep it as the Session moves on. */
const screenFor: Record<PhaseView['name'], ScreenFactory> = {
  lobby: lobbyScreen,
  building: gameScreen,
  run: gameScreen,
  scores: gameScreen,
  final: gameScreen,
};

const app = document.querySelector<HTMLElement>('#app')!;
let connection: ServerConnection | undefined;
let home: HomeScreen | undefined;
let current: { factory: ScreenFactory; screen: Screen } | undefined;
let playerId: PlayerId = '';
let serverIsClosing = false;

function showHome(message = ''): void {
  current?.screen.destroy?.();
  current = undefined;
  home = homeScreen({ code: linkedCode(), message, enter: send });
  app.replaceChildren(home.root);
}

function showSession(session: SessionView): void {
  const factory = screenFor[session.phase.name];
  if (current?.factory === factory) {
    current.screen.update(session);
    return;
  }
  current?.screen.destroy?.();
  home = undefined;
  const screen = factory({ playerId, session, send });
  current = { factory, screen };
  app.replaceChildren(screen.root);
}

function send(message: ClientMessage): void {
  connection ??= new ServerConnection({ message: receive, closed: connectionClosed });
  connection.send(message);
}

function receive(message: ServerMessage): void {
  switch (message.type) {
    case 'joined':
      playerId = message.playerId;
      // Reloading the page then offers to join the same Session again.
      history.replaceState(null, '', sessionLink(message.session.code));
      showSession(message.session);
      break;
    case 'session':
      showSession(message.session);
      break;
    case 'error':
      if (home) home.fail(ERROR_MESSAGES[message.code]);
      else current?.screen.message?.(message);
      break;
    case 'closing':
      serverIsClosing = true;
      break;
    default:
      current?.screen.message?.(message);
  }
}

function connectionClosed(): void {
  connection = undefined;
  if (serverIsClosing) {
    // The code in the address no longer leads anywhere.
    history.replaceState(null, '', location.pathname);
    showHome(SERVER_CLOSING);
  } else if (home) {
    home.fail(CONNECTION_FAILED);
  } else {
    showHome(CONNECTION_LOST);
  }
  serverIsClosing = false;
}

showHome();
