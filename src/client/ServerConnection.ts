import { WEBSOCKET_PATH, type ClientMessage, type ServerMessage } from '../shared/protocol.ts';

export interface ConnectionListener {
  message(message: ServerMessage): void;
  /** The connection failed to open, or ended. */
  closed(): void;
}

/** The WebSocket to the server this page came from. */
export class ServerConnection {
  readonly #socket: WebSocket;
  readonly #waiting: ClientMessage[] = [];

  constructor(listener: ConnectionListener) {
    const url = new URL(WEBSOCKET_PATH, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    this.#socket = new WebSocket(url);
    this.#socket.addEventListener('open', () => {
      for (const message of this.#waiting.splice(0)) this.send(message);
    });
    this.#socket.addEventListener('message', (event) => {
      listener.message(JSON.parse(event.data as string) as ServerMessage);
    });
    this.#socket.addEventListener('close', () => listener.closed());
  }

  /** Sends now, or as soon as the connection opens. Once it is closing, nobody is listening any more. */
  send(message: ClientMessage): void {
    if (this.#socket.readyState === WebSocket.CONNECTING) this.#waiting.push(message);
    else if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }
}
