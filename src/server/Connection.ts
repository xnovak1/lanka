import type { WebSocket } from 'ws';
import type { ClientMessage, ErrorCode, ServerMessage } from '../shared/protocol.ts';
import type { Clock } from './Clock.ts';
import { parseClientMessage } from './parseClientMessage.ts';
import { cleanName, nameProblem } from './playerName.ts';
import type { Player } from './Player.ts';
import type { Session } from './Session.ts';
import { RateLimiter } from './RateLimiter.ts';
import type { Sessions } from './Sessions.ts';

/** One browser's WebSocket: checks what arrives, and links it to a Player once they enter a Session. */
export class Connection {
  readonly #socket: WebSocket;
  readonly #sessions: Sessions;
  readonly #rate: RateLimiter;
  #seat: { session: Session; player: Player } | undefined;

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
    this.#send({ type: 'closing' });
    this.#socket.close(1001);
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
    if (message.type === 'create' || message.type === 'join') {
      if (this.#seat) this.#fail('invalid-message');
      else this.#enterSession(message);
    } else if (this.#seat) {
      this.#seat.session.handle(this.#seat.player, message);
    } else {
      this.#fail('invalid-message');
    }
  }

  #enterSession(message: Extract<ClientMessage, { type: 'create' | 'join' }>): void {
    const name = cleanName(message.name);
    const problem = nameProblem(name);
    if (problem) return this.#fail(problem);

    const session = message.type === 'create' ? this.#sessions.create() : this.#sessions.find(message.code);
    if (!session) return this.#fail('session-not-found');

    const player = session.join(name, this.#send);
    if (typeof player === 'string') return this.#fail(player);
    this.#seat = { session, player };
  }

  #leave(): void {
    if (this.#seat) this.#sessions.leave(this.#seat.session, this.#seat.player);
    this.#seat = undefined;
  }

  #fail(code: ErrorCode): void {
    this.#send({ type: 'error', code });
  }

  #send = (message: ServerMessage): void => {
    if (this.#socket.readyState === this.#socket.OPEN) this.#socket.send(JSON.stringify(message));
  };
}
