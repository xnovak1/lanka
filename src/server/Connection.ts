import type { WebSocket } from 'ws';
import type { ClientMessage, EntryMessage, ErrorCode, ServerMessage } from '../shared/protocol.ts';
import type { Clock } from './Clock.ts';
import { parseClientMessage } from './parseClientMessage.ts';
import { cleanName, nameProblem } from '../shared/playerName.ts';
import type { Player, PlayerLink } from './Player.ts';
import type { Session } from './Session.ts';
import { RateLimiter } from './RateLimiter.ts';
import type { Sessions } from './Sessions.ts';

/** One browser's WebSocket: checks what arrives, and links it to a Player once they enter a Session. */
export class Connection implements PlayerLink {
  readonly #socket: WebSocket;
  readonly #sessions: Sessions;
  readonly #rate: RateLimiter;
  #seat: { session: Session; player: Player } | undefined;
  /** Set while this browser is shown the public Sessions. */
  #stopListing: (() => void) | undefined;

  constructor(socket: WebSocket, sessions: Sessions, clock: Clock) {
    this.#socket = socket;
    this.#sessions = sessions;
    this.#rate = new RateLimiter(clock);
    // A failing socket always closes too, so `close` does the clean-up.
    socket.on('error', () => {});
    socket.on('message', (data, isBinary) => this.#receive(isBinary ? '' : data.toString()));
    socket.on('close', () => this.#leave());
  }

  /** Says goodbye because the server is stopping. */
  close(): void {
    this.send({ type: 'closing' });
    this.#socket.close(1001);
  }

  /** The Player goes on over another connection, so this one ends without them leaving. */
  replaced(): void {
    this.#seat = undefined;
    this.send({ type: 'replaced' });
    this.#socket.close(1000);
  }

  /** The Host has taken the Player's place away. */
  removed(): void {
    this.#seat = undefined;
    this.send({ type: 'removed' });
    this.#socket.close(1000);
  }

  #receive(text: string): void {
    if (!this.#rate.allow()) {
      this.#socket.close(1008, 'Too many messages');
      return;
    }
    const message = parseClientMessage(text);
    if (message) this.#handle(message);
    else this.#fail('invalid-message');
  }

  #handle(message: ClientMessage): void {
    if (message.type === 'ping') {
      this.send({ type: 'pong' });
    } else if (message.type === 'create' || message.type === 'join' || message.type === 'rejoin') {
      if (this.#seat) this.#fail('invalid-message');
      else this.#enterSession(message);
    } else if (message.type === 'list') {
      if (this.#seat) this.#fail('invalid-message');
      else this.#stopListing ??= this.#sessions.public.watch((sessions) => this.send({ type: 'public-sessions', sessions }));
    } else if (this.#seat) {
      const { session, player } = this.#seat;
      if (message.type === 'leave') {
        this.#seat = undefined;
        session.giveUpPlace(player);
      } else if (message.type === 'remove') session.remove(message.playerId, player);
      else session.handle(player, message);
    } else {
      this.#fail('invalid-message');
    }
  }

  #enterSession(message: EntryMessage): void {
    if (message.type === 'rejoin') {
      const session = this.#sessions.find(message.code);
      if (session) this.#takeSeat(session, session.rejoin(message.token, this));
      else this.#fail('session-not-found');
      return;
    }
    const name = cleanName(message.name);
    const problem = nameProblem(name);
    if (problem) return this.#fail(problem);

    const session = message.type === 'create' ? this.#sessions.create(message.isPublic) : this.#sessions.find(message.code);
    if (!session) return this.#fail('session-not-found');
    this.#takeSeat(session, session.join(name, this));
  }

  #takeSeat(session: Session, player: Player | ErrorCode): void {
    if (typeof player === 'string') return this.#fail(player);
    this.#seat = { session, player };
    this.#endListing();
  }

  #leave(): void {
    if (this.#seat) this.#seat.session.leave(this.#seat.player);
    this.#seat = undefined;
    this.#endListing();
  }

  #endListing(): void {
    this.#stopListing?.();
    this.#stopListing = undefined;
  }

  #fail(code: ErrorCode): void {
    this.send({ type: 'error', code });
  }

  send(message: ServerMessage): void {
    if (this.#socket.readyState === this.#socket.OPEN) this.#socket.send(JSON.stringify(message));
  }
}
