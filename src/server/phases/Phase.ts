import type { ClientMessage, EntryMessage, PhaseView } from '../../shared/protocol.ts';
import type { Player } from '../Player.ts';

/** Messages that are about the current phase rather than about the connection, or about entering or leaving a Session. */
export type PhaseMessage = Exclude<ClientMessage, EntryMessage | { type: 'ping' | 'list' | 'leave' | 'remove' }>;

/**
 * One state of a Session. Each phase lives in its own file, holds its own state and timers,
 * and moves the Session on with `session.enter(nextPhase)`.
 */
export interface Phase {
  /** What every Player may know about this phase. */
  view(): PhaseView;
  /** Called once everyone knows that this phase has begun. Send what only some may know here. */
  begun?(): void;
  /** Handles a message, ignoring any that don't suit this phase. */
  handle(player: Player, message: PhaseMessage): void;
  /** A Player has disconnected, or has left for good and has no place any more. Never wait for them. */
  playerLeft?(player: Player): void;
  /** A Player who kept their place is back, and knows the Session. Send again what only they may know. */
  playerReturned?(player: Player): void;
  /** Called when the Session moves on or ends. Cancel timers here. */
  stop?(): void;
}
