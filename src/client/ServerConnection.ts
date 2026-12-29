import { WEBSOCKET_PATH, type ClientMessage, type ServerMessage } from '../shared/protocol.ts';

/** The server sends something at least every 5 seconds. After this long without anything, it is out of reach. */
const SILENCE_MS = 12_000;

export interface ConnectionListener {
  message(message: ServerMessage): void;
  /** The connection failed to open, ended, or no longer reaches the server. Nothing follows after this. */
  closed(): void;
}

/** The WebSocket to the server this page came from. */
export class ServerConnection {
  readonly #socket: WebSocket;
  readonly #waiting: ClientMessage[] = [];
  readonly #listener: ConnectionListener;
  /** Removes every event listener at once. */
  readonly #ended = new AbortController();
  #silence: ReturnType<typeof setTimeout> | undefined;

  constructor(listener: ConnectionListener) {
    this.#listener = listener;
    const url = new URL(WEBSOCKET_PATH, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    this.#socket = new WebSocket(url);
    const { signal } = this.#ended;
    const opened = () => {
      for (const message of this.#waiting.splice(0)) this.send(message);
    };
    const received = (event: MessageEvent) => {
      this.#heard();
      const message = JSON.parse(event.data as string) as ServerMessage;
      if (message.type !== 'alive') listener.message(message);
    };
    const lost = () => this.#lost();
    this.#socket.addEventListener('open', opened, { signal });
    this.#socket.addEventListener('message', received, { signal });
    this.#socket.addEventListener('close', lost, { signal });
    // Browsers can take minutes to notice that a WebSocket went with it.
    window.addEventListener('offline', lost, { signal });
    this.#heard();
  }

  /** Sends now, or as soon as the connection opens. Once it is closing, nobody is listening any more. */
  send(message: ClientMessage): void {
    if (this.#socket.readyState === WebSocket.CONNECTING) this.#waiting.push(message);
    else if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }

  /** Ends the connection without telling the listener. */
  close(): void {
    this.#ended.abort();
    clearTimeout(this.#silence);
    this.#socket.close();
  }

  #heard(): void {
    clearTimeout(this.#silence);
    this.#silence = setTimeout(() => this.#lost(), SILENCE_MS);
  }

  #lost(): void {
    this.close();
    this.#listener.closed();
  }
}
