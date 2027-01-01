import type { ClientMessage, PlayerId, ServerMessage, SessionView } from '../../shared/protocol.ts';

/** What a screen inside a Session gets to work with. */
export interface SessionContext {
  playerId: PlayerId;
  session: SessionView;
  send(message: ClientMessage): void;
  /** Gives up the own place, and goes to the home page. */
  leave(): void;
  /** How many milliseconds a message takes to the server and back, once that is known. */
  roundTrip(): number | undefined;
}

/** Fills the page while a Session is in the phases it handles. See `screenFor` in `main.ts`. */
export interface Screen {
  readonly root: HTMLElement;
  /** The Session changed, but still belongs on this screen. */
  update(session: SessionView): void;
  /** Any other message from the server. */
  message?(message: ServerMessage): void;
  destroy?(): void;
}

export type ScreenFactory = (context: SessionContext) => Screen;
