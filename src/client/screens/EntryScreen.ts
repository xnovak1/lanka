import type { PublicSessionView } from '../../shared/protocol.ts';

/** Fills the page while the Player is in no Session, and leads into one. */
export interface EntryScreen {
  readonly root: HTMLElement;
  /** Shows why entering a Session failed, and lets the Player try again. */
  fail(message: string): void;
  /** Takes the public Sessions. Only a screen that lists them has this, and keeps the connection for it. */
  list?(sessions: readonly PublicSessionView[]): void;
}
