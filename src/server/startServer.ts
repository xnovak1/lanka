import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import { WEBSOCKET_PATH, type ServerMessage } from '../shared/protocol.ts';
import { FIRST_MAP } from '../shared/simulation/firstMap.ts';
import { realClock } from './Clock.ts';
import { Connection } from './Connection.ts';
import type { GameOptions } from './GameOptions.ts';
import { Sessions } from './Sessions.ts';

const MAX_MESSAGE_BYTES = 4096;
/** Browsers give up on a connection that is silent for longer, see `SILENCE_MS` in `ServerConnection.ts`. */
const PING_INTERVAL_MS = 5_000;
const ALIVE = JSON.stringify({ type: 'alive' } satisfies ServerMessage);
const CLOSE_GRACE_MS = 2_000;

export type PageHandler = (request: IncomingMessage, response: ServerResponse) => void;

export interface ServerOptions extends GameOptions {
  /** 0 picks a free port. */
  port: number;
  host?: string;
  /** Serves the web page. Without it, only the WebSocket and the health check work. */
  servePage?: PageHandler;
}

export interface RunningServer {
  port: number;
  /** Tells connected Players, then stops. Every Session ends. */
  close(): Promise<void>;
}

/** Starts the one HTTP server that carries the page, the health check and the WebSocket. */
export async function startServer(options: Partial<ServerOptions> = {}): Promise<RunningServer> {
  const {
    port = 3000,
    host,
    servePage = notFound,
    clock = realClock,
    random = Math.random,
    map = FIRST_MAP,
    offerFor,
  } = options;
  const sessions = new Sessions({ clock, random, map, offerFor });
  const connections = new Set<Connection>();

  const http = createServer((request, response) => {
    if (request.url === '/health') response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    else servePage(request, response);
  });

  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  sockets.on('connection', (socket) => {
    const connection = new Connection(socket, sessions, clock);
    connections.add(connection);
    socket.on('close', () => connections.delete(connection));
  });
  http.on('upgrade', (request, socket, head) => {
    if (request.url !== WEBSOCKET_PATH) {
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(request, socket, head, (ws) => sockets.emit('connection', ws, request));
  });
  const stopPinging = dropDeadSockets(sockets);

  await listen(http, port, host);

  return {
    port: (http.address() as AddressInfo).port,
    async close() {
      stopPinging();
      const httpClosed = new Promise((resolve) => http.close(resolve));
      for (const connection of connections) connection.close();
      sessions.end();
      const grace = setTimeout(() => {
        for (const socket of sockets.clients) socket.terminate();
        http.closeAllConnections();
      }, CLOSE_GRACE_MS);
      await httpClosed;
      clearTimeout(grace);
    },
  };
}

const notFound: PageHandler = (_request, response) => {
  response.writeHead(404).end();
};

function listen(http: Server, port: number, host: string | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, host, () => {
      http.off('error', reject);
      resolve();
    });
  });
}

/**
 * Ends connections that have silently gone, so that their Players leave.
 * This is about the real network, so it uses real time rather than the game's clock.
 */
function dropDeadSockets(sockets: WebSocketServer): () => void {
  const alive = new WeakSet<WebSocket>();
  sockets.on('connection', (socket) => {
    alive.add(socket);
    socket.on('pong', () => alive.add(socket));
  });
  const timer = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!alive.delete(socket)) socket.terminate();
      else {
        socket.ping();
        // Browsers hide pings from the page.
        socket.send(ALIVE);
      }
    }
  }, PING_INTERVAL_MS);
  return () => clearInterval(timer);
}
