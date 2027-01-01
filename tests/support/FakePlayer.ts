import { WebSocket } from 'ws';
import type { ClientMessage, PublicSessionView, ServerMessage, SessionView } from '../../src/shared/protocol.ts';

type MessageOf<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

/** A Player that speaks the WebSocket protocol, without a browser. */
export class FakePlayer {
  /** Resolves with the close code once the connection has ended. */
  readonly closed: Promise<number>;
  /** Everything the server has ever sent, as text. */
  readonly received: string[] = [];
  readonly #socket: WebSocket;
  readonly #unread: ServerMessage[] = [];
  #wake: () => void = () => {};

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.on('message', (data) => {
      this.received.push(data.toString());
      this.#unread.push(JSON.parse(data.toString()) as ServerMessage);
      this.#wake();
    });
    socket.on('error', () => {});
    this.closed = new Promise((resolve) => socket.on('close', resolve));
    socket.on('close', () => this.#wake());
  }

  static async connect(url: string): Promise<FakePlayer> {
    const socket = new WebSocket(url);
    const player = new FakePlayer(socket);
    await new Promise((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    return player;
  }

  send(message: ClientMessage): void {
    this.sendRaw(JSON.stringify(message));
  }

  /** Sends anything, for testing what the server does with bad input. */
  sendRaw(data: string | Buffer): void {
    this.#socket.send(data);
  }

  /** Waits until the server has handled everything sent so far. */
  settled(): Promise<void> {
    return new Promise((resolve) => {
      this.#socket.once('pong', () => resolve());
      this.#socket.ping();
    });
  }

  /** Whether a message of this type has arrived that `next` hasn't come to yet. */
  hasUnread(type: ServerMessage['type']): boolean {
    return this.#unread.some((message) => message.type === type);
  }

  /** The next unread message of this type that matches. Earlier messages are skipped for good. */
  async next<T extends ServerMessage['type']>(
    type: T,
    matches: (message: MessageOf<T>) => boolean = () => true,
  ): Promise<MessageOf<T>> {
    for (;;) {
      while (this.#unread.length > 0) {
        const message = this.#unread.shift()!;
        if (message.type === type && matches(message as MessageOf<T>)) return message as MessageOf<T>;
      }
      if (this.#socket.readyState === WebSocket.CLOSED) {
        throw new Error(`Connection closed while waiting for "${type}"`);
      }
      await new Promise<void>((resolve) => (this.#wake = resolve));
    }
  }

  /** The next Session update that matches. */
  async session(matches: (session: SessionView) => boolean = () => true): Promise<SessionView> {
    return (await this.next('session', (message) => matches(message.session))).session;
  }

  async create(name: string, isPublic = false): Promise<MessageOf<'joined'>> {
    this.send({ type: 'create', name, ...(isPublic && { isPublic }) });
    return this.next('joined');
  }

  /** The next list of public Sessions that matches. Ask for it once with `list`. */
  async publicSessions(
    matches: (sessions: readonly PublicSessionView[]) => boolean = () => true,
  ): Promise<readonly PublicSessionView[]> {
    return (await this.next('public-sessions', ({ sessions }) => matches(sessions))).sessions;
  }

  async join(code: string, name: string): Promise<MessageOf<'joined'>> {
    this.send({ type: 'join', code, name });
    return this.next('joined');
  }

  async rejoin(code: string, token: string): Promise<MessageOf<'joined'>> {
    this.send({ type: 'rejoin', code, token });
    return this.next('joined');
  }

  disconnect(): void {
    this.#socket.close();
  }
}
