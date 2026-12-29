import type { GameMap } from '../../src/shared/simulation/GameMap.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import type { RunState } from '../../src/shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import type { FakePlayer } from './FakePlayer.ts';
import { TestServer } from './TestServer.ts';

/** The server broadcasts every second step, so tests move time in whole broadcasts. */
const STEPS_PER_BROADCAST = 2;

/** A server with a started Run, played step by step through the WebSocket. */
export class TestRun {
  readonly server: TestServer;
  readonly players: readonly FakePlayer[];
  readonly ids: readonly string[];
  state!: RunState;

  private constructor(server: TestServer, players: FakePlayer[], ids: string[]) {
    this.server = server;
    this.players = players;
    this.ids = ids;
  }

  /** Starts a Run on this Map, or on the first Map. */
  static async start({ map, players: count = 1 }: { map?: GameMap; players?: number } = {}): Promise<TestRun> {
    const server = await TestServer.start(map && { map });
    const host = await server.connect();
    const { playerId, session } = await host.create('Player 1');
    const [players, ids] = [[host], [playerId]];
    for (let number = 2; number <= count; number++) {
      const player = await server.connect();
      ids.push((await player.join(session.code, `Player ${number}`)).playerId);
      players.push(player);
    }
    host.send({ type: 'start' });
    for (const player of players) await player.session(({ phase }) => phase.name === 'run');
    const run = new TestRun(server, players, ids);
    await run.wait(STEPS_PER_BROADCAST);
    return run;
  }

  /** Everyone holds these buttons from the next step on, one list per Player, for this many steps. */
  async play(steps: number, ...held: Button[][]): Promise<Body> {
    this.players.forEach((player, index) => {
      player.send({ type: 'input', step: this.state.step + 1, held: held[index] ?? [] });
    });
    return this.wait(steps);
  }

  /** Lets time pass without sending inputs. Returns where the first Player is then. */
  async wait(steps: number): Promise<Body> {
    if (steps % STEPS_PER_BROADCAST !== 0) throw new Error('Use an even number of steps');
    const end = (this.state?.step ?? 0) + steps;
    for (const player of this.players) await player.settled();
    this.server.clock.advance((steps * 1000) / STEPS_PER_SECOND);
    for (const player of this.players) {
      this.state = (await player.next('run', ({ state }) => state.step === end)).state;
    }
    return this.body();
  }

  body(player = 0): Body {
    return this.state.runners[this.ids[player]!]!.body;
  }
}
