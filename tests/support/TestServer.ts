import { startServer, type RunningServer, type ServerOptions } from '../../src/server/startServer.ts';
import { FakePlayer } from './FakePlayer.ts';
import { ManualClock } from './ManualClock.ts';
import { seededRandom } from './seededRandom.ts';

/** A real server in this process, on a free port, with time and randomness under the test's control. */
export class TestServer {
  readonly clock: ManualClock;
  readonly #server: RunningServer;

  private constructor(server: RunningServer, clock: ManualClock) {
    this.#server = server;
    this.clock = clock;
  }

  static async start(options: Partial<ServerOptions> = {}): Promise<TestServer> {
    const clock = new ManualClock();
    const server = await startServer({
      port: 0,
      host: '127.0.0.1',
      clock,
      random: seededRandom(1),
      ...options,
    });
    return new TestServer(server, clock);
  }

  get httpUrl(): string {
    return `http://127.0.0.1:${this.#server.port}`;
  }

  /** Lets this many Players meet in the Lobby of a new Session. The first is the Host. */
  async gather(count: number): Promise<{ code: string; players: FakePlayer[]; ids: string[]; tokens: string[] }> {
    const host = await this.connect();
    const { playerId, token, session } = await host.create('Player 1');
    const [players, ids, tokens] = [[host], [playerId], [token]];
    for (let number = 2; number <= count; number++) {
      const player = await this.connect();
      const joined = await player.join(session.code, `Player ${number}`);
      ids.push(joined.playerId);
      tokens.push(joined.token);
      players.push(player);
    }
    return { code: session.code, players, ids, tokens };
  }

  connect(): Promise<FakePlayer> {
    return FakePlayer.connect(`ws://127.0.0.1:${this.#server.port}/ws`);
  }

  stop(): Promise<void> {
    return this.#server.close();
  }
}
