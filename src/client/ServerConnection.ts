import { WEBSOCKET_PATH, type ClientMessage, type ServerMessage } from '../shared/protocol.ts';
import { RoundTrips } from './netcode/RoundTrips.ts';

/** The server sends something at least every 5 seconds. After this long without anything, it is out of reach. */
const SILENCE_MS = 12_000;
/** How long to wait after an answer before measuring the delay again. */
const MEASURE_MS = 1000;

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
  readonly #trips = new RoundTrips();
  #measuring: ReturnType<typeof setTimeout> | undefined;
  #silence: ReturnType<typeof setTimeout> | undefined;

  constructor(listener: ConnectionListener) {
    this.#listener = listener;
    const url = new URL(WEBSOCKET_PATH, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    this.#socket = new WebSocket(url);
    const { signal } = this.#ended;
    const opened = () => {
      this.#measure();
      for (const message of this.#waiting.splice(0)) this.send(message);
    };
    const received = (event: MessageEvent) => {
      this.#heard();
      const message = JSON.parse(event.data as string) as ServerMessage;
      if (message.type === 'pong') this.#measured();
      else if (message.type !== 'alive') listener.message(message);
    };
    const lost = () => this.#lost();
    this.#socket.addEventListener('open', opened, { signal });
    this.#socket.addEventListener('message', received, { signal });
    this.#socket.addEventListener('close', lost, { signal });
    // Browsers can take minutes to notice that a WebSocket went with it.
    window.addEventListener('offline', lost, { signal });
    this.#heard();
  }

  /** How many milliseconds a message takes to the server and back, once that is known. */
  get roundTrip(): number | undefined {
    return this.#trips.slowest;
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
    clearTimeout(this.#measuring);
    this.#socket.close();
  }

  #measure(): void {
    this.#trips.asked(performance.now());
    this.send({ type: 'ping' });
  }

  #measured(): void {
    this.#trips.answered(performance.now());
    this.#measuring = setTimeout(() => this.#measure(), MEASURE_MS);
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
